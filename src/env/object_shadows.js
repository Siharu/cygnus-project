import {receiverProxies} from './receivers.js';
import {shadowCasterKind,shadowReceiverWeights,staticShadowDescriptor,shadowTagRevision} from './shadow_casters.js';
// Light-space depth for raised receivers. Existing stencil shadows own flat ground.
// A detached proxy lives in the owner's local space. Register a static mesh or a
// group of rigid meshes. Use a rigid proxy for skinned or instanced geometry.
const casters = new Map();
let revision = 0;
export function invalidateStaticShadows(){revision++;}
export function registerShadowCaster(owner, { proxy = owner, dynamic = true } = {}) {
  const entry = { proxy, dynamic };
  casters.set(owner, entry);
  revision++;
  return () => {
    if (casters.get(owner) === entry) {
      casters.delete(owner);
      revision++;
    }
  };
}

export const OBJECT_SHADOW_GLSL = `
uniform sampler2D uFixedDepth, uMovingDepth;
uniform mat4 uFixedVP, uMovingVP;
uniform float uTerrainReceiver,uObjectShade, uFlatGroundShade, uGroundShadowSoft;
float blocker(sampler2D tex, mat4 vp, vec3 world, float texel, float bias) {
  vec3 q=(vp*vec4(world,1.)).xyz*.5+.5;
  float edge=max(abs(q.x-.5),abs(q.y-.5));
  if(edge>=.5 || q.z<=0. || q.z>=1.) return 0.;
  float shade=0.;
  for(int i=0;i<4;i++){
    vec2 d=vec2(mod(float(i),2.),floor(float(i)*.5))-.5;
    float gap=q.z-texture2D(tex,q.xy+d*texel).r;
    shade+=smoothstep(bias,bias*2.,gap);
  }
  return shade*.25*(1.-smoothstep(.39,.5,edge));
}
float objectShade(vec2 screen,float warm,float lum,float nativeReceiver){
  if(uObjectShade<=0. || uAir.x!=2.) return 0.;
  float z=texture2D(uReceiverDepth,screen).r;
  // Streamed city streets do not write depth. Wet ground can also write
  // near-zero height depth via a separate receiver. Both paths receive the
  // same moving building silhouette, not a permanently baked direction.
  bool flatStreet=uFlatGroundShade>0. && uPer<.5;
  if(z>=1.){
    if(!flatStreet)return 0.;
    vec2 street=g0+gx*screen.x+gy*screen.y;
    return uFlatGroundShade*(1.-warm*.68)*blocker(uFixedDepth,uFixedVP,vec3(street.x,uGndY,street.y),uGroundShadowSoft/1024.,.0017);
  }
  vec4 hit=uIV*vec4(screen*2.-1.,z*2.-1.,1.);
  vec3 world=hit.xyz/hit.w;
  float raised=max(uTerrainReceiver,smoothstep(.05,.38,world.y-uGndY));
  if(flatStreet && raised<.98){
    float groundShade=uFlatGroundShade*(1.-warm*.68)*blocker(uFixedDepth,uFixedVP,vec3(world.x,uGndY,world.z),uGroundShadowSoft/1024.,.0017);
    if(raised<=.02)return groundShade;
    return mix(groundShade,uObjectShade*blocker(uFixedDepth,uFixedVP,world,uGroundShadowSoft/1024.,.0019)*(1.-warm),raised);
  }
  if(raised<=0.) return 0.;
  float fixedShade=blocker(uFixedDepth,uFixedVP,world,uGroundShadowSoft/1024.,.0019)*(1.-nativeReceiver);
  float movingShade=blocker(uMovingDepth,uMovingVP,world,1./512.,.0012);
  float lamp=warm*smoothstep(.24,.71,lum);
  return uObjectShade*raised*max(fixedShade,movingShade)*(1.-lamp);
}
`;

function layer(T,size,extent) {
  const target=new T.WebGLRenderTarget(size,size);
  target.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType);
  const scene=new T.Scene(), vp=new T.Matrix4();
  const eye=new T.OrthographicCamera(-extent,extent,extent,-extent,.1,Math.max(100,extent*4));
  const quad=new T.PlaneGeometry(), center=new T.Vector3(), shift=new T.Vector3();
  const slots=[], instanceSlots=[];
  const emptyInstanceMatrix=new T.InstancedBufferAttribute(new Float32Array(0),16);
  let count=0, instanceCount=0;

  function slot(geometry,material) {
    let m=slots[count];
    if (!m) {
      m=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide,alphaTest:.4}));
      m.matrixAutoUpdate=false;
      scene.add(m);
      slots.push(m);
    }
    count++;
    m.visible=true;
    m.geometry=geometry;
    const texture=material.map || material.uniforms?.map?.value || null;
    if (!!texture!==!!m.material.map) m.material.needsUpdate=true;
    m.material.map=texture;
    return m;
  }

  // Registered static instance batches keep their exact visible transforms
  // and alpha silhouettes. Share the attribute, not a second copy of art.
  // Source solid batches span the island. Cull at the actual orthographic
  // light volume (including each caster's transformed sphere), not at the
  // view camera, so a distant off-screen caster can still throw a shadow.
  const one=new T.Matrix4(),worldMatrix=new T.Matrix4(),sphereCenter=new T.Vector3(),delta=new T.Vector3();
  const right=new T.Vector3(),lightUp=new T.Vector3(),lightCenter=new T.Vector3(),axis=new T.Vector3(0,1,0);
  function selectedInstances(o,g,selection,slot){
    const bound=g.boundingSphere??(g.computeBoundingSphere(),g.boundingSphere);
    if(!bound||!selection)return {attribute:o.instanceMatrix,count:o.count};
    const {P,y,dir}=selection;
    lightCenter.set(P.x,y+2,P.z);
    right.crossVectors(axis,dir).normalize();
    if(right.lengthSq()<.1)right.set(1,0,0);
    lightUp.crossVectors(dir,right).normalize();
    const src=o.instanceMatrix.array;
    let attr=slot.userData.reliefScratch;
    if(!attr||attr.count<o.count){attr=new T.InstancedBufferAttribute(new Float32Array(o.count*16),16).setUsage(T.DynamicDrawUsage);slot.userData.reliefScratch=attr;}
    const data=attr.array;let count=0;
    const distance=Math.max(50,extent*1.65),far=Math.max(100,extent*4);
    for(let i=0;i<o.count;i++){
      one.fromArray(src,16*i);worldMatrix.multiplyMatrices(o.matrixWorld,one);
      sphereCenter.copy(bound.center).applyMatrix4(worldMatrix);
      delta.copy(sphereCenter).sub(lightCenter);
      const radius=bound.radius*worldMatrix.getMaxScaleOnAxis();
      if(Math.abs(delta.dot(right))>extent+radius||Math.abs(delta.dot(lightUp))>extent+radius)continue;
      const depth=distance-delta.dot(dir);
      if(depth+radius<.1||depth-radius>far)continue;
      data.set(src.subarray(16*i,16*i+16),16*count++);
    }
    attr.needsUpdate=true;return {attribute:attr,count};
  }
  function instance(o,solid,selection){
    let m=instanceSlots[instanceCount];
    if(!m){
      m=new T.InstancedMesh(o.geometry,new T.MeshBasicMaterial({side:T.DoubleSide,alphaTest:.4}),o.count);
      m.matrixAutoUpdate=false;m.frustumCulled=false;
      instanceSlots.push(m);scene.add(m);
    }
    m.geometry=o.userData.shadowRelief||o.geometry;
    const selected=o.userData.shadowRelief?selectedInstances(o,m.geometry,selection,m):{attribute:o.instanceMatrix,count:o.count};
    m.instanceMatrix=selected.attribute;m.count=selected.count;
    const texture=solid||o.userData.shadowRelief?null:o.material.map||o.material.uniforms?.map?.value||null;
    if(!!texture!==!!m.material.map)m.material.needsUpdate=true;
    m.material.map=texture;m.matrix.copy(o.matrixWorld);m.matrixWorldNeedsUpdate=true;
    m.visible=m.count>0;instanceCount++;
  }

  function model(owner,proxy,solid=false,selection=null) {
    for(let o=owner;o;o=o.parent) if(!o.visible) return;
    if (proxy!==owner) owner.updateWorldMatrix(true,false);
    proxy.updateWorldMatrix(true,true);
    proxy.traverseVisible(o=>{
      if (!o.isMesh || o.isSkinnedMesh || (!solid && Array.isArray(o.material))) return;
      if(o.isInstancedMesh){if(owner===proxy&&staticShadowDescriptor(o))instance(o,solid,selection);return;}
      const m=slot(o.geometry,solid ? {} : o.material);
      if(proxy===owner) m.matrix.copy(o.matrixWorld);
      else m.matrix.multiplyMatrices(owner.matrixWorld,o.matrixWorld);
    });
  }

  function sprite(s,cam) {
    const m=slot(quad,s.material);
    // Preserve the visible billboard plane in the light camera. Perspective
    // shadowCasters describe upright, world-aligned cards rather than sprites.
    const a=s.center?.x ?? s.userData.ax ?? .5, b=s.center?.y ?? s.userData.c ?? .03;
    shift.set((.5-a)*s.scale.x,(.5-b)*s.scale.y,0);
    if(s.isSprite) m.quaternion.copy(cam.quaternion);
    else m.quaternion.identity();
    m.position.copy(s.position).add(shift.applyQuaternion(m.quaternion));
    m.scale.set(s.scale.x,s.scale.y,1);
    m.updateMatrix();
  }

  function bake(renderer,P,y,dir) {
    for(let i=count;i<slots.length;i++) {
      slots[i].visible=false;
      slots[i].material.map=null;
      slots[i].geometry=quad;
    }
    for(let i=instanceCount;i<instanceSlots.length;i++){
      const m=instanceSlots[i];m.visible=false;m.material.map=null;m.geometry=quad;
      m.instanceMatrix=emptyInstanceMatrix;m.count=0;
    }
    center.set(P.x,y+2,P.z);
    eye.position.copy(center).addScaledVector(dir,Math.max(50,extent*1.65));
    eye.lookAt(center);
    eye.updateMatrixWorld();
    vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    const prev=renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene,eye);
    } finally {
      renderer.setRenderTarget(prev);
      count=0;instanceCount=0;
    }
  }
  const box=new T.BoxGeometry();
  function footprint(b){
    const m=slot(box,{});
    m.matrix.makeScale(2*b.rx,b.height,2*b.rz);
    m.matrix.setPosition(b.x,b.y+b.height*.5,b.z);
  }
  return {target,vp,sprite,model,bake,footprint};
}

export function createObjectShadows(T,world,{fixedExtent=23}={}) {
  const buildings=[];
  const fixed=layer(T,1024,Math.max(23,Math.min(100,fixedExtent))), moving=layer(T,512,7);
  const uniforms={
    uFixedDepth:{value:null}, uMovingDepth:{value:null},
    uFixedVP:{value:fixed.vp}, uMovingVP:{value:moving.vp}, uObjectShade:{value:0},
    uTerrainReceiver:{value:0},uFlatGroundShade:{value:0},uGroundShadowSoft:{value:1}
  };
  const lastDir=new T.Vector3(), anchor=new T.Vector3(), rotation=new T.Quaternion(),worldCenter=new T.Vector3();
  let lastProxies,lastMap, lastRevision=-1,lastTagRevision=-1;
  function update(renderer,cam,P,y,map,sprites,player,light,enabled,weather={}) {
    const dir=light.dir;
    uniforms.uObjectShade.value=0;uniforms.uFlatGroundShade.value=0;uniforms.uGroundShadowSoft.value=1;
    if(!enabled || !renderer.capabilities.isWebGL2 || light.castStr<.025 || dir.y<=0) {
      lastMap=undefined;
      return;
    }
    uniforms.uTerrainReceiver.value=weather.groundReceiver==='terrain'?1:0;
    const proxies=receiverProxies(map);
    const tagRevision=shadowTagRevision();
    if(proxies!==lastProxies || map!==lastMap || revision!==lastRevision || tagRevision!==lastTagRevision || lastDir.dot(dir)<.99996 ||
       Math.abs(rotation.dot(cam.quaternion))<.99999 ||
       (anchor.x-P.x)**2+(anchor.z-P.z)**2+(anchor.y-y)**2>16) {
      // Discover fixed modular shells once per map. Their five painted
      // faces share one solid silhouette and one depth draw per building.
      if(map!==lastMap||revision!==lastRevision||tagRevision!==lastTagRevision){
        buildings.length=0;
        world?.traverse(o=>{
          const desc=staticShadowDescriptor(o);if(desc)buildings.push({owner:o,desc});
        });
      }
      for(const {owner:shell,desc} of buildings) {
        if(desc.center){shell.updateWorldMatrix(true,false);worldCenter.fromArray(desc.center).applyMatrix4(shell.matrixWorld);}
        else shell.getWorldPosition(worldCenter);
        if(!shell.userData.shadowRelief&&(worldCenter.x-P.x)**2+(worldCenter.z-P.z)**2>(desc.range+desc.extent)**2)continue;
        if(!casters.has(shell)) fixed.model(shell,shell,desc.solid,{P,y,dir});
      }
      lastProxies=proxies;
      // Descriptor fallback for solids without a renderable mesh, including
      // instanced rock clusters. Bound the additional depth draws.
      if(proxies?.length){
        const distance=b=>(b.x-P.x)**2+(b.z-P.z)**2;
        const visible=proxies.filter(b=>distance(b)<(32+Math.max(b.rx,b.rz))**2);
        visible.sort((a,b)=>distance(a)-distance(b));
        for(const b of visible.slice(0,48))fixed.footprint(b);
      }
      const nearby=[];
      for(const s of sprites || []) {
        const u=s.userData;
        if ((!s.visible && !s.isSprite) || !s.material?.map || !u?.key || u.hide || s.shadowModel?.visible || u.h<1 ||
            /grass|flower|rug|fallen|creeping/.test(u.key) || casters.has(s)) continue;
        const d=(s.position.x-P.x)**2+(s.position.z-P.z)**2;
        if(d<38**2) nearby.push({s,score:d/Math.min(10,u.h)});
      }
      nearby.sort((a,b)=>a.score-b.score);
      for(const {s} of nearby.slice(0,96)) {
        // The city lamp arm/post already lives in an oriented world-space
        // mesh; its actual height and offset are encoded in geometry, not
        // in Object3D.scale. A unit billboard proxy drops almost all of it.
        const kind=shadowCasterKind(s);
        if(kind==='proxy')fixed.model(s,s.shadowProxy,true);
        else if(kind==='mesh')fixed.model(s,s);
        else fixed.sprite(s,cam);
      }
      for(const [owner,c] of casters) if(!c.dynamic) fixed.model(owner,c.proxy);
      fixed.bake(renderer,P,y,dir);
      lastMap=map; lastRevision=revision;lastTagRevision=tagRevision;
      lastDir.copy(dir); rotation.copy(cam.quaternion); anchor.set(P.x,y,P.z);
    }
    if(player && !casters.has(player)) moving.model(player,player);
    for(const [owner,c] of casters) if(c.dynamic) moving.model(owner,c.proxy);
    moving.bake(renderer,P,y,dir);
    // Bind only after the targets have been initialized by WebGL2.
    uniforms.uFixedDepth.value=fixed.target.depthTexture;
    uniforms.uMovingDepth.value=moving.target.depthTexture;
    const receiver=shadowReceiverWeights(weather,light.castStr);
    uniforms.uObjectShade.value=receiver.raised;
    uniforms.uFlatGroundShade.value=receiver.ground;
    uniforms.uGroundShadowSoft.value=receiver.soft;
  }
  return {uniforms,update};
}
