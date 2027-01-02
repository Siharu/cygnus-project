import {baseGlassRunoff,glassGrid,GLASS_RIVULET_COUNT,GLASS_RUNOFF_GLSL} from './base_glass_rain.js';
// Pixel bounds in unflipped wall art: width, height, left, right,
// top-left, top-right, clear height. The wall material owns the glass.
const apertures = {
  // Native city and base windows have four genuine alpha holes, not blue-painted glass.
  // Source spans x30..55 with a 7-pixel middle mullion. The four panes slope
  // by .58px/px: top 48..63, bottom 70..85. Alpha retains frame and rails.
  school_window: [86,148,30,56,47.5,62.5,23],
  hospital_window: [86,148,30,56,47.5,62.5,23],
  army_window: [86,148,30,56,47.5,62.5,23],
  camp_window: [86,148,30,56,47.5,62.5,23],
  window_back: [233,395,72,156,104,150,47],
  window_left: [233,397,77,161,150,104,47],
  wtch_s_right_wall_window: [239,357,79,194,86,134,78],
  wtch_s_left_wall_slit: [239,356,71,138,111,139,18],
  booth_s_left_wall_service: [304,424,68,232,187,119,78],
};

const glass = `
uniform sampler2D exterior;
uniform vec4 weather;
uniform vec4 aperture;
uniform vec3 edges;
uniform float uSceneReady;
uniform float uWindowSunGlare;
uniform vec3 uSkyView;
${GLASS_RUNOFF_GLSL}
vec3 throughGlass(vec2 uv) {
  vec2 wet=uRain>.02?glassWater(uv):vec2(0.);
  // Refraction stays local to the drop; the scene itself remains visible
  // and weather/darkness, not a blue emissive fill, supplies the light.
  vec2 offset=vec2(wet.y-wet.x*.42,-wet.x*.38)*.018;
  vec3 scene=texture2D(exterior,clamp(uv+offset,0.,1.)).rgb;
  // Weather-only fallback when no scene-backed view is available: dark,
  // dusty semi-opaque glass gathers real horizon light, not a fabricated view.
  float diffuse=clamp(.44+.26*uv.y+.15*weather.w+.27*weather.z,0.,1.);
  vec3 obscured=uSkyView*diffuse*.56+vec3(.031,.038,.041);
  scene=mix(obscured,scene,uSceneReady);
  // Ageing is on the glass itself, not baked into a blue window image.
  // Broad mineral haze and sparse streaks preserve the real outside view.
  vec2 cell=floor(uv*vec2(9.,7.));float dusty=glassHash(cell+vec2(13.,9.));
  float stain=.5+.5*sin(uv.x*24.+sin(uv.y*8.+uSeed)*1.8);
  float deposit=(.025+.055*dusty+.035*stain)*(1.-wet.x*.6);
  scene=mix(scene,vec3(.22,.23,.22)*(.40+.60*weather.w),deposit);
  float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  scene*=mix(.69,1.,smoothstep(0.,.08,edge));
  vec3 captured=vec3(.48,.57,.64)*(.20+.46*weather.w+.34*weather.z);
  scene=scene*(1.-wet.x*.44)+captured*wet.y*.45;
  // Directional sunlight on the actual glass apertures, not the painted frame.
  scene=mix(scene,vec3(1.,.88,.68),clamp(uWindowSunGlare*.55,0.,.62));
  return clamp(scene,0.,1.);
}
`;

function glaze(material, view, bounds, flip, split, native=false) {
  const [w,h,x0,x1,y0,y1,height] = bounds;
  material.customProgramCacheKey = () => 'station-glass-v3-'+flip+'-'+split+'-'+native;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      exterior:{value:view.map}, weather:{value:view.weather},
      aperture:{value:[w,h,x0,x1]}, edges:{value:[y0,y1,height]},
      ...view.water,
      uWindowSunGlare:view.sunGlare??{value:0},uSceneReady:view.sceneReady??{value:1},uSkyView:view.skyView??{value:[.35,.4,.46]},
    });
    const uvCode=`
      vec2 pixel=vec2(vMapUv.x,1.-vMapUv.y)*aperture.xy;
      float u=(pixel.x-aperture.z)/(aperture.w-aperture.z);
      float v=1.-(pixel.y-mix(edges.x,edges.y,u))/edges.z;`;
    if(native){
      // Alpha holes are truly open in the native kit. Fill ONLY those
      // pixels before alpha test, never repaint or hide the window frame.
      shader.fragmentShader=glass+shader.fragmentShader.replace('#include <alphatest_fragment>',uvCode+`
        if(u>=0. && u<=1. && v>=0. && v<=1. && diffuseColor.a<.50){
          diffuseColor.rgb=throughGlass(vec2(${flip?'1.-u':'u'},v));
          diffuseColor.a=1.;
        }
        #include <alphatest_fragment>`);
    }else shader.fragmentShader=glass+shader.fragmentShader.replace('#include <fog_fragment>',uvCode+`
      if(u>=0. && u<=1. && v>=0. && v<=1. ${split==='wood' ? '&& abs(u-.5)>.035 && abs(v-.5)>.056' : split==='metal' ? '&& abs(u-.338)>.027 && abs(u-.672)>.027' : split ? '&& abs(u-.5)>.046' : ''})
        gl_FragColor.rgb=throughGlass(vec2(${flip?'1.-u':'u'},v));
      #include <fog_fragment>`);
  };
}

export function fitGlass(group, win, view, pane, cardMesh) {
  if (!win.hasGlass) return false;
  if (win.card) {
    if(cardMesh){
      // Replace only actual glass pixels in the framed card, preserving
      // the timber/metal frame, sill and painted mullions.
      glaze(cardMesh.material,view,[128,96,16,112,16,16,58],false,win.cardStyle==='wood'?'wood':'metal');
      pane.visible=false;
    }else glaze(pane.material,view,[1,1,0,1,0,0,1],false,false);
    return true;
  }
  const [x,,z]=win.pos;
  const wall=group.children.find(s=>apertures[s.name] && Math.hypot(s.position.x-x,s.position.z-z)<1);
  if(!wall)return false;
  pane.visible=false;
  const native=apertures[wall.name][0]===86;
  glaze(wall.material,view,apertures[wall.name],wall.material.map.repeat.x<0,wall.name.startsWith('booth'),native);
  return true;
}

// Indoor scene culling does not affect these private copies. Native rooms can
// supply actual outdoor geometry from their map; the older station keeps its
// inexpensive original prop/ground capture. Unknown sites show weather-only
// frosted glass, never a painted outdoor scene or a fictitious room.
export function windowView(T, yard, id, win) {
  const relay=id.startsWith('relay');
  const site=yard?.windowSite?.(id);
  const b=site?.building??yard?.buildings?.[relay?'station':id];
  const [lnx,,lnz]=win.facing, [dx,dy,dz]=win.pos;
  const yaw=site?.rotation??0,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const nx=lnx*cs+lnz*sn,nz=lnz*cs-lnx*sn;
  const extent=b?Math.abs(nx)*b.rx+Math.abs(nz)*b.rz:0;
  const tx=lnz?dx*.49:0,tz=lnx?dz*.49:0;
  const x=(b?.x??0)+nx*(extent+.17)+tx*cs+tz*sn;
  const z=(b?.z??0)+nz*(extent+.17)+tz*cs-tx*sn;
  const eye=site?dy/1.4+(site.eyeBase??0):dy+(relay?5*Number(id.slice(-1)):id==='wtch'?8:id==='wtower'?10:0);
  const canCapture=!!(b&&yard?.ren&&yard?.player&&(site?.groups?.length||yard.ground));
  const weather=new T.Vector4(),sceneReady={value:0},sunGlare={value:0},skyView={value:new T.Color(.35,.4,.46)};
  const grid=glassGrid(win,!!win.nativeGlazing);
  const seed=dx*.31+dz*.19+dy*.17+id.length*.71;
  const water={
    uDrops:{value:new Float32Array(GLASS_RIVULET_COUNT*4)},
    uGrid:{value:new T.Vector2(...grid)},
    uSeed:{value:seed},uRain:{value:0},
  };
  const cloudy=new T.DataTexture(new Uint8Array([60,65,70,255]),1,1,T.RGBAFormat);
  cloudy.needsUpdate=true;
  const updateWeather=(env,t,rainEffects,rainStrength)=>{
    const rain=env.wx.rain||0;
    const day=Math.max(0,Math.min(1,(env.sun.dir.y+.12)*3));
    const exteriorFlash=env.wx.flashExterior ?? env.wx.flash ?? 0;
    weather.set(t,rain,exteriorFlash,day);
    skyView.value.fromArray(env.sky.horizon).multiplyScalar(.48+.44*day+.55*exteriorFlash);
    const wet=rainEffects && env.quality.tier>0 && win.hasGlass!==false ? rainStrength : 0;
    water.uRain.value=wet;
    if(wet>.02)baseGlassRunoff(t,wet,seed,water.uDrops.value,grid);
  };
  if(!canCapture&&win.hasGlass===false)return null;
  if(!canCapture)return {map:cloudy,weather,water,sceneReady,sunGlare,skyView,paint(env,t,rainEffects=true,rainStrength=env.wx.rain||0){updateWeather(env,t,rainEffects,rainStrength);}};
  const aspect=win.size[0]/win.size[1];
  const height = 2 ** Math.round(Math.log2(128 / aspect));
  const target = new T.WebGLRenderTarget(128, height, {
    generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter,
  });
  const cam=new T.PerspectiveCamera(114.59*Math.atan(.84/aspect),aspect,.15,95);
  const scene=new T.Scene();
  scene.background=new T.Color();
  scene.fog=new T.FogExp2(0,.02);
  const props=[],meshes=[],tint=new T.Color();
  const wp=new T.Vector3(),ws=new T.Vector3(),sphere=new T.Sphere(),localBounds=new T.Box3();
  // A fixed small budget: reject off-axis and distant geometry before making
  // a material or a duplicate mesh. Always include the actual nearby terrain.
  function inSight(px,pz,r=0){
    const depth=(px-x)*nx+(pz-z)*nz,side=(pz-z)*nx-(px-x)*nz;
    return depth+r>.12&&depth-r<95&&Math.abs(side)<Math.max(1,depth)*1.3+r;
  }
  function copyMesh(source){
    const copyMat=m=>{
      const map=m.map??m.uniforms?.grassMap?.value??m.uniforms?.soilMap?.value??null;
      const mat=new T.MeshBasicMaterial({map,color:m.color??0x92938b,side:m.side??T.FrontSide,alphaTest:m.alphaTest||0,depthTest:true,depthWrite:true});
      meshes.push({mat,base:mat.color.clone()});return mat;
    };
    const mat=Array.isArray(source.material)?source.material.map(copyMat):copyMat(source.material);
    const clone=new T.Mesh(source.geometry,mat);
    source.updateWorldMatrix(true,false);
    clone.matrix.copy(source.matrixWorld);clone.matrixAutoUpdate=false;
    scene.add(clone);
  }
  if(site?.groups?.length){
    const candidates=[],seen=new Set();
    for(const group of site.groups){
      group?.traverse?.(source=>{
        if(seen.has(source)||!source.isMesh||!source.geometry||!source.material)return;
        seen.add(source);
        const material=Array.isArray(source.material)?source.material[0]:source.material;
        // Do not capture weather cards, glow/puddle overlays or virtual
        // reflection-only entities. Keep the solid material and painted tiles.
        if(material?.transparent||material?.blending===T.AdditiveBlending||material?.opacity===0)return;
        if(!material?.map&&!material?.color&&!material?.uniforms?.grassMap&&!material?.uniforms?.soilMap)return;
        source.updateWorldMatrix(true,false);
        if(source.geometry.boundingSphere)sphere.copy(source.geometry.boundingSphere);
        else if(source.geometry.boundingBox)source.geometry.boundingBox.getBoundingSphere(sphere);
        else if(source.geometry.attributes?.position)localBounds.setFromBufferAttribute(source.geometry.attributes.position).getBoundingSphere(sphere);
        else return;
        sphere.applyMatrix4(source.matrixWorld);
        const p=sphere.center,r=sphere.radius;
        if(!inSight(p.x,p.z,r))return;
        const ground=source.renderOrder<=-90;
        candidates.push({source,rank:ground?-1000+Math.hypot(p.x-x,p.z-z)-r:Math.hypot(p.x-x,p.z-z)-r});
      });
    }
    candidates.sort((a,b)=>a.rank-b.rank);
    for(const {source} of candidates.slice(0,100))copyMesh(source);
  }else{
    const land=new T.Mesh(yard.ground.geometry,new T.MeshBasicMaterial({map:yard.ground.material.map}));
    land.position.copy(yard.ground.position);
    land.quaternion.copy(yard.ground.quaternion);
    meshes.push({mat:land.material,base:new T.Color(1,1,1)});scene.add(land);
  }
  const candidates=[];
  for(const source of site?.sprites??yard.sprites??[]){
    if(!source.isSprite || source===b.s || !source.material?.map)continue;
    const u=source.userData??{};
    if(site){source.getWorldPosition(wp);source.getWorldScale(ws);}
    else{if(!u.key||!u.w)continue;wp.set(u.x,0,u.z);ws.copy(source.scale);}
    // Filters by world location first; station and other map sprites cannot
    // bleed into a city/base capture despite sharing the global registry.
    const depth=(wp.x-x)*nx+(wp.z-z)*nz;
    if(depth<.3||!inSight(wp.x,wp.z,Math.max(ws.x,1)))continue;
    candidates.push({source,rank:Math.hypot(wp.x-x,wp.z-z)});
  }
  candidates.sort((a,b)=>a.rank-b.rank);
  for(const {source} of candidates.slice(0,85)){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:source.material.map,alphaTest:.42,transparent:false}));
    sprite.center.copy(source.center);sprite.material.color=tint;
    scene.add(sprite);props.push({sprite,source});
  }
  let next=-1;
  function paint(env,t,rainEffects=true,rainStrength=env.wx.rain||0) {
    updateWeather(env,t,rainEffects,rainStrength);
    const rain=weather.y,day=weather.w,exteriorFlash=weather.z;
    if(t<next && next-t<.5)return;
    next=t+(env.quality.tier===0?.32:site?.groups?.length ? .20 : .10);
    const p=yard.player;
    const offset=Math.tanh(((p.x-yard.ix-dx)*(-lnz)+(p.z-yard.iz-dz)*lnx)*.18);
    cam.position.set(x-nz*offset*.25,eye,z+nx*offset*.25);
    cam.lookAt(x+nx*10+nz*offset*2,eye-1.3-eye*.14,z+nz*10-nx*offset*2);
    scene.background.copy(skyView.value);
    scene.fog.color.copy(scene.background);scene.fog.density=.016+rain*.019;
    const light=(.19+.72*day)*(1-rain*.38)+exteriorFlash*.5;
    tint.setRGB(light*.96,light,light+.06);
    for(const {mat,base} of meshes)mat.color.copy(base).multiply(tint);
    for(const {source,sprite} of props){
      sprite.visible=!source.userData?.hide;
      if(site){source.getWorldPosition(sprite.position);source.getWorldScale(sprite.scale);}
      else{sprite.position.copy(source.position);sprite.scale.copy(source.scale);}
      sprite.material.map=source.material.map;
      if(source.userData?.key?.startsWith('fol_'))sprite.material.rotation=.006*(env.wind?.speed??0)*Math.sin(t+sprite.position.x);
    }
    const ren=yard.ren, previous=ren.getRenderTarget(),face=ren.getActiveCubeFace?.(),mip=ren.getActiveMipmapLevel?.();
    try { ren.setRenderTarget(target); ren.render(scene,cam);sceneReady.value=1; }
    catch(e){sceneReady.value=0;throw e;}
    finally { ren.setRenderTarget(previous,face,mip); }
  }
  return {map:target.texture,weather,water,sceneReady,sunGlare,skyView,paint};
}
