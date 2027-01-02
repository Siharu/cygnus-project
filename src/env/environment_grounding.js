// World-owned environment grounding. Inputs describe physical art anchors, not
// camera-facing quads. One immutable field per active exterior; never mutate
// collision, pathfinding, roof coverage, saves, or original art.
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
export function groundKind(key=''){
  if(/grass|flower|fallen|creep|cattail|reed|cable|leafy_branch|rug/i.test(key))return null;
  if(/tree|pine|banyan|sapling/i.test(key))return 'tree';
  if(/^(rok_|rock_|boulder|drift_(arch|needle|tilt|cairn|rib|bell|wreck|spindle|husk|turq|violet|shard))/.test(key))return 'rock';
  if(/bush|fern|thicket/i.test(key))return 'plant';
  if(/^(bld_|chk_booth|crate|barrel|truck|car_|street_lamp|transmitter_|generator|bench|wood_|metal_|drift_(pier|vent|reel))/.test(key))return 'prop';
  return null;
}
// An anchor retains its original world x/z; only naturally embedded art may
// sink, by a bounded percentage of height. Raised/deck/water art opts out.
export function groundedPlacement({x,z,height,key,terrainY=0,offsetY=0,fixed=false}){
  const kind=groundKind(key);
  const burial=!fixed&&kind==='rock'&&!/^drift_(arch|wreck|bell)/.test(key)&&offsetY===0?Math.min(.14,Math.max(0,height)*.017):0;
  return {x,z,baseY:terrainY,y:terrainY+offsetY-burial,burial};
}
export function groundingFootprint(key,x,z,w,h){
  const kind=groundKind(key);
  if(!kind||![x,z,w,h].every(Number.isFinite)||w<=0||h<.25)return null;
  const rx=kind==='tree'?Math.max(.20,Math.min(.76,w*.13)):
    kind==='rock'?Math.max(.19,Math.min(5,w*.28)):
    kind==='plant'?Math.max(.16,Math.min(1.15,w*.30)):Math.max(.19,Math.min(4,w*.32));
  return {x,z,rx,rz:rx*(kind==='rock'?.76:.73),kind};
}
export function createGroundingField(T,bounds,elev,footprints,grid=null){
  const {x0,x1,z0,z1}=bounds;
  // Retain more resolution in small rooms/areas and cap cost on large maps.
  const w=grid?.w??Math.max(32,Math.min(384,Math.ceil((x1-x0)*4)));
  const h=grid?.h??Math.max(32,Math.min(384,Math.ceil((z1-z0)*4)));
  const dx=(x1-x0)/w,dz=(z1-z0)/h;
  // Red contact occlusion, green physical support Y, blue weathering apron.
  // Keep height independent from roofs, collision and standing water.
  const data=new Float32Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const y=grid?.terrain?.[j*w+i]??elev(x0+(i+.5)*dx,z0+(j+.5)*dz);
    data[(j*w+i)*4+1]=Number.isFinite(y)?y:0;
  }
  let count=0;
  const seen=new Set();
  for(const b of footprints){
    const {x,z,rx,rz,kind='prop'}=b||{};
    if(![x,z,rx,rz].every(Number.isFinite)||rx<=0||rz<=0)continue;
    // Ignore duplicate legacy registrations, never sum overlapping darkness.
    const key=[x,z,rx,rz].map(v=>Math.round(v*16)).join('/');
    if(seen.has(key))continue;seen.add(key);
    const spread=kind==='tree'?.75:kind==='plant'?.55:1.1;
    const sx=rx+spread+dx*.5,sz=rz+spread+dz*.5;
    if(x+sx<x0||x-sx>x1||z+sz<z0||z-sz>z1)continue;
    count++;
    const rectangular=kind==='foundation'||b.rect===true;
    const strength=kind==='plant'?.43:kind==='tree'?.70:kind==='foundation'?.88:.82;
    for(let j=Math.max(0,Math.floor((z-sz-z0)/dz));j<h&&z0+(j+.5)*dz<=z+sz;j++)
    for(let i=Math.max(0,Math.floor((x-sx-x0)/dx));i<w&&x0+(i+.5)*dx<=x+sx;i++){
      const u=Math.abs(x0+(i+.5)*dx-x),v=Math.abs(z0+(j+.5)*dz-z);
      const ax=rx+dx*.5,az=rz+dz*.5;
      const q=rectangular?Math.max(u/ax,v/az):Math.hypot(u/ax,v/az);
      const contact=(1-smooth(.64,1+spread/Math.max(.2,Math.min(ax,az)),q))*strength;
      const apron=(1-smooth(.95,1+spread*1.7/Math.max(.2,Math.min(ax,az)),q))*smooth(.48,1,q);
      const n=4*(j*w+i);data[n]=Math.max(data[n],contact);data[n+2]=Math.max(data[n+2],apron*(kind==='plant'?.32:.65));
    }
  }
  const texture=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
  texture.magFilter=texture.minFilter=T.NearestFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
  return {texture,count,w,h,region:[x0,z0,1/(x1-x0),1/(z1-z0)]};
}
// Shared physical receiver, all camera modes. Reconstruct true scene depth;
// legacy flat isometric floor lacks depth, reconstruct its world plane only.
// No screen-side gradient, sky mask, fake object shadows or map-ID exceptions.
export const ENV_GROUNDING_GLSL=`
uniform sampler2D uGroundingField;
uniform vec4 uGroundingRegion;
uniform vec2 uGroundingSize;
uniform vec2 uGroundingStrength; // contact, terrain apron
vec3 groundedEnvironment(vec3 c,vec2 screen){
  if(uAir.x!=2.||uGroundingStrength.x<=0.||!uHasDepth)return c;
  float d=texture2D(uReceiverDepth,screen).r;
  vec3 world;
  if(d<.999999){
    vec4 p=uIV*vec4(screen*2.-1.,d*2.-1.,1.);world=p.xyz/p.w;
  }else{
    if(uPer>.5)return c;
    vec4 p=uIV*vec4(screen*2.-1.,-1.,1.),f=uIV*vec4(screen*2.-1.,1.,1.);
    vec3 a=p.xyz/p.w,dir=normalize(f.xyz/f.w-a);
    if(abs(dir.y)<.001)return c;
    world=a+dir*((uGndY-a.y)/dir.y);
  }
  vec2 ij=(world.xz-uGroundingRegion.xy)*uGroundingRegion.zw;
  if(any(lessThan(ij,vec2(0.)))||any(greaterThanEqual(ij,vec2(1.))))return c;
  // Manual bilinear interpolation works for nearest-filtered float textures
  // on WebGL2 devices without OES_texture_float_linear.
  vec2 q=ij*uGroundingSize-.5,f=fract(q),base=(floor(q)+.5)/uGroundingSize,stepUV=1./uGroundingSize;
  vec3 g=mix(mix(texture2D(uGroundingField,base).rgb,texture2D(uGroundingField,base+vec2(stepUV.x,0.)).rgb,f.x),
    mix(texture2D(uGroundingField,base+vec2(0.,stepUV.y)).rgb,texture2D(uGroundingField,base+stepUV).rgb,f.x),f.y);
  float level=world.y-g.g;
  float atGround=(1.-smoothstep(.12,.95,abs(level)));
  // Do not tint elevated decks, upper walls, faces, sky, or bright practical
  // emitters. Stronger contact at roots, gradual soil-toned apron outside.
  float light=dot(c,vec3(.24,.67,.09)),hot=smoothstep(.72,.98,light);
  float ao=g.r*atGround*uGroundingStrength.x*(1.-.8*hot);
  float apron=g.b*atGround*uGroundingStrength.y*(1.-hot);
  c*=1.-ao*vec3(1.,.87,.71);
  c=mix(c,c*vec3(.91,.98,.83),apron);
  return c;
}
`;

// Art-aware surface response, deliberately conservative: existing time/weather
// lights own exposure, while this factor describes how a wet material absorbs
// the local incident light. No map switches and no texture repaint.
const SURFACE_DARKEN={stone:.16,wood:.19,metal:.07,cloth:.14,vegetation:.065};
export function surfaceMaterial(key=''){
  if(/^(rok_|rock_|boulder|drift_(arch|needle|tilt|cairn|rib|turq|violet|shard))/.test(key))return 'stone';
  if(/^(wood_|crate|bench|drift_(pier|wreck))/.test(key))return 'wood';
  if(/^(metal_|street_lamp|barrel|truck|car_|transmitter_|generator|drift_(bell|vent|reel))/.test(key))return 'metal';
  if(/^fol_/.test(key))return 'vegetation';
  return null;
}
export function surfaceWetFactor(material,wet,shelter=0){
  return 1-(SURFACE_DARKEN[material]??0)*sat(Number.isFinite(wet)?wet:0)*(1-sat(shelter));
}
