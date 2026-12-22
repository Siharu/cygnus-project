import {baseGlassRunoff,glassGrid,GLASS_RIVULET_COUNT,GLASS_RUNOFF_GLSL} from './base_glass_rain.js';
// Pixel bounds in unflipped wall art: width, height, left, right,
// top-left, top-right, clear height. The wall material owns the glass.
const apertures = {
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
${GLASS_RUNOFF_GLSL}
vec3 throughGlass(vec2 uv) {
  vec2 wet=uRain>.02?glassWater(uv):vec2(0.);
  // Refraction stays local to the drop; the scene itself remains visible
  // and weather/darkness, not a blue emissive fill, supplies the light.
  vec2 offset=vec2(wet.y-wet.x*.42,-wet.x*.38)*.018;
  vec3 scene=texture2D(exterior,clamp(uv+offset,0.,1.)).rgb;
  float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  scene*=mix(.69,1.,smoothstep(0.,.08,edge));
  vec3 captured=vec3(.48,.57,.64)*(.20+.46*weather.w+.34*weather.z);
  return clamp(scene*(1.-wet.x*.32)+captured*wet.y*.32,0.,1.);
}
`;

function glaze(material, view, bounds, flip, split) {
  const [w,h,x0,x1,y0,y1,height] = bounds;
  material.customProgramCacheKey = () => 'station-glass-v2-'+flip+'-'+split;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, {
      exterior:{value:view.map}, weather:{value:view.weather},
      aperture:{value:[w,h,x0,x1]}, edges:{value:[y0,y1,height]},
      ...view.water,
    });
    shader.fragmentShader = glass + shader.fragmentShader.replace('#include <fog_fragment>', `
      vec2 pixel=vec2(vMapUv.x,1.-vMapUv.y)*aperture.xy;
      float u=(pixel.x-aperture.z)/(aperture.w-aperture.z);
      float v=1.-(pixel.y-mix(edges.x,edges.y,u))/edges.z;
      if(u>=0. && u<=1. && v>=0. && v<=1. ${split==='wood' ? '&& abs(u-.5)>.035 && abs(v-.5)>.056' : split==='metal' ? '&& abs(u-.338)>.027 && abs(u-.672)>.027' : split ? '&& abs(u-.5)>.046' : ''})
        gl_FragColor.rgb=throughGlass(vec2(${flip?'1.-u':'u'},v));
      #include <fog_fragment>`);
  };
}

export function fitGlass(group, win, view, pane, cardMesh) {
  if (!win.hasGlass) return;
  if (win.card) {
    if(cardMesh){
      // Replace only actual glass pixels in the framed card, preserving
      // the timber/metal frame, sill and painted mullions.
      glaze(cardMesh.material,view,[128,96,16,112,16,16,58],false,win.cardStyle==='wood'?'wood':'metal');
      pane.visible=false;
    }else glaze(pane.material,view,[1,1,0,1,0,0,1],false,false);
    return;
  }
  const [x,,z]=win.pos;
  const wall=group.children.find(s=>apertures[s.name] && Math.hypot(s.position.x-x,s.position.z-z)<1);
  pane.visible=false;
  if (wall) glaze(wall.material,view,apertures[wall.name],wall.material.map.repeat.x<0,wall.name.startsWith('booth'));
}

// Interior culling hides the yard. Share its ground geometry, textures and
// sprite transforms in a separate camera pass, without changing world visibility.
export function windowView(T, yard, id, win) {
  const relay=id.startsWith('relay');
  const b=yard.buildings[relay?'station':id];
  if (!b) return null;
  const [nx,,nz]=win.facing, [dx,dy,dz]=win.pos;
  const x=b.x+nx*b.rx+(nz?dx*.49:0), z=b.z+nz*b.rz+(nx?dz*.49:0);
  const eye=dy+(relay?5*Number(id.slice(-1)):id==='wtch'?8:id==='wtower'?10:0);
  const aspect=win.size[0]/win.size[1];
  const height = 2 ** Math.round(Math.log2(128 / aspect));
  const target = new T.WebGLRenderTarget(128, height, {
    generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter,
  });
  const cam=new T.PerspectiveCamera(114.59*Math.atan(.84/aspect),aspect,.15,95);
  const scene=new T.Scene();
  scene.background=new T.Color();
  scene.fog=new T.FogExp2(0,.02);
  const land=new T.Mesh(yard.ground.geometry,new T.MeshBasicMaterial({map:yard.ground.material.map}));
  land.position.copy(yard.ground.position);
  land.quaternion.copy(yard.ground.quaternion);
  scene.add(land);
  const props=[];
  const tint=new T.Color();
  for(const source of yard.sprites){
    const u=source.userData;
    const depth=(u.x-x)*nx+(u.z-z)*nz, side=(u.z-z)*nx-(u.x-x)*nz;
    if(!source.isSprite || !u.key || !u.w || source===b.s || depth<.3 || depth>95 || Math.abs(side)>depth*1.3+u.w) continue;
    const sprite=new T.Sprite(new T.SpriteMaterial({map:source.material.map,alphaTest:.42,transparent:false}));
    sprite.center.copy(source.center);
    sprite.material.color=tint;
    scene.add(sprite);
    props.push({sprite,source});
  }
  const weather=new T.Vector4();
  const grid=glassGrid(win);
  const seed=dx*.31+dz*.19+dy*.17+id.length*.71;
  const water={
    uDrops:{value:new Float32Array(GLASS_RIVULET_COUNT*4)},
    uGrid:{value:new T.Vector2(...grid)},
    uSeed:{value:seed},uRain:{value:0},
  };
  let next=-1;
  function paint(env,t,rainEffects=true,rainStrength=env.wx.rain||0) {
    const rain=env.wx.rain||0;
    const day=Math.max(0,Math.min(1,(env.sun.dir.y+.12)*3));
    const exteriorFlash=env.wx.flashExterior ?? env.wx.flash ?? 0;
    weather.set(t,rain,exteriorFlash,day);
    const wet=rainEffects && env.quality.tier>0 && win.hasGlass!==false ? rainStrength : 0;
    water.uRain.value=wet;
    if(wet>.02)baseGlassRunoff(t,wet,seed,water.uDrops.value,grid);
    if(t<next && next-t<.4)return;
    next=t+(env.quality.tier === 0 ? .2 : .083);
    const p=yard.player;
    const offset=Math.tanh(((p.x-yard.ix-dx)*(-nz)+(p.z-yard.iz-dz)*nx)*.18);
    cam.position.set(x-nz*offset*.25,eye,z+nx*offset*.25);
    cam.lookAt(x+nx*10+nz*offset*2,eye-1.3-eye*.14,z+nz*10-nx*offset*2);
    scene.background.fromArray(env.sky.horizon).multiplyScalar(.8);
    scene.fog.color.copy(scene.background);
    scene.fog.density=.016+rain*.019;
    const light=(.19+.72*day)*(1-rain*.38)+exteriorFlash*.5;
    tint.setRGB(light*.96,light,light+.06);
    land.material.color.copy(tint);
    for(const {source,sprite} of props){
      sprite.visible=!source.userData.hide;
      sprite.position.copy(source.position);
      sprite.scale.copy(source.scale);
      sprite.material.map=source.material.map;
      if(source.userData.key.startsWith('fol_'))sprite.material.rotation=.006*env.wind.speed*Math.sin(t+sprite.position.x);
    }
    const ren=yard.ren, previous=ren.getRenderTarget();
    try { ren.setRenderTarget(target); ren.render(scene,cam); }
    finally { ren.setRenderTarget(previous); }
  }
  return {map:target.texture,weather,water,paint};
}
