// Base-only projection. No scene transforms are baked into the shared source.
const root=new URL('../../assets/game/locations/painted_views/',import.meta.url);
const views=['front','right','back','left','roof'];
async function json(path){
  const r=await fetch(new URL(path,root));
  if(!r.ok)throw Error('Missing '+path);
  return r.json();
}
async function sheet(T,m,kind){
  const n=m.resolution,c=document.createElement('canvas');
  c.width=n*5;c.height=n;
  const ctx=c.getContext('2d');
  async function draw(path,i){
    const im=new Image();im.src=new URL(path,root).href;await im.decode();
    if(im.width!==n||im.height!==n)throw Error('Invalid projection size '+path);
    ctx.drawImage(im,i*n,0);
  }
  await Promise.all(views.map((v,i)=>draw(m[kind][v],i)));
  if(kind==='glass_masks'&&m.rotor_mask){
    ctx.globalCompositeOperation='lighten';await draw(m.rotor_mask,4);
  }
  const tex=new T.CanvasTexture(c);
  tex.generateMipmaps=false;tex.minFilter=tex.magFilter=T.NearestFilter;
  return tex;
}
export function cutRotors(obj,scene,manifest){
  const cuts=new Map(),rotors=[];
  for(const r of manifest.rotors){
    const node=scene.getObjectByName(r.name);
    if(!node||node.position.toArray().some((v,i)=>Math.abs(v-r.pivot_three[i])>.001))throw Error('Fan pivot mismatch');
    rotors.push(node);
    let count=0;
    for(const part of r.selected_primitives){
      const m=obj.children[part.primitive_index];
      if(m?.material?.name!==part.source_material)throw Error('Unexpected fan material');
      const g=m.geometry,p=g.attributes.position,idx=g.index;
      if(!cuts.has(m))cuts.set(m,new Set());
      const removed=cuts.get(m);
      for(const face of part.triangle_indices){
        if(removed.has(face)||face<0||face*3+2>=idx.count)throw Error('Unexpected fan index');
        for(let j=0;j<3;j++){
          const i=idx.getX(face*3+j),y=p.getY(i);
          if(!(y>4.28&&y<4.45&&Math.hypot(p.getX(i)-node.position.x,p.getZ(i)-node.position.z)<.82))throw Error('Unexpected blade geometry');
        }
        removed.add(face);count++;
      }
    }
    if(count!==144)throw Error('Incomplete rotor');
  }
  if(rotors.length!==2)throw Error('Missing rotor');
  for(const [mesh,removed] of cuts){
    const g=mesh.geometry.clone();
    g.setIndex(Array.from(g.index.array).filter((_,i)=>!removed.has(Math.floor(i/3))));
    mesh.geometry=g;
  }
  obj.add(scene);
  return rotors;
}
export function projectGeometry(T,geometry,cameras){
  const g=geometry.index?geometry.toNonIndexed():geometry.clone();
  const p=g.attributes.position,uv=new Float32Array(4*p.count);
  const a=new T.Vector3(),b=a.clone(),c=a.clone();
  for(let i=0;i<p.count;i+=3){
    a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
    const n=b.sub(a).cross(c.sub(a)),side=Math.max(Math.abs(n.x),Math.abs(n.z));
    if(n.y<0&&-n.y>=side)continue;
    const face=n.y>side?4:Math.abs(n.x)>Math.abs(n.z)?(n.x>0?1:3):(n.z>0?0:2);
    const cam=cameras[views[face]],M=cam.camera_world_matrix;
    for(let j=i;j<i+3;j++){
      const x=p.getX(j)-M[0][3],y=-p.getZ(j)-M[1][3],z=p.getY(j)-M[2][3];
      const dot=k=>x*M[0][k]+y*M[1][k]+z*M[2][k];
      uv.set([.5+dot(0)/cam.ortho_scale,.5+dot(1)/cam.ortho_scale,-dot(2),face+1],4*j);
    }
  }
  g.setAttribute('baseProjection',new T.BufferAttribute(uv,4));
  return g;
}
export function finish(T,obj,pack){
  const {materials,cameras,uniforms}=pack;
  obj.traverse(m=>{
    if(!m.isMesh||!m.geometry.attributes.paintUV||!m.material.name.startsWith('paint_'))return;
    const original=m.material;
    if(!materials.has(original)){
      const mat=original.clone();
      mat.customProgramCacheKey=()=>original.customProgramCacheKey()+'-painted-base-v1';
      mat.onBeforeCompile=(sh,renderer)=>{
        original.onBeforeCompile(sh,renderer);
        Object.assign(sh.uniforms,uniforms);
        sh.vertexShader='attribute vec4 baseProjection;varying vec4 vBaseProj;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBaseProj=baseProjection;');
        sh.fragmentShader='uniform sampler2D baseArt,baseDepth,baseExclude;varying vec4 vBaseProj;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          if(vBaseProj.w>.5 && all(greaterThanEqual(vBaseProj.xy,vec2(0.))) && all(lessThan(vBaseProj.xy,vec2(1.)))){
            vec2 at=vec2((vBaseProj.x+vBaseProj.w-1.)*.2,vBaseProj.y);
            vec3 hit=texture2D(baseDepth,at).rgb;
            float depthM=dot(hit.rg,vec2(256.,1.))*(255.*50./65535.);
            float amount=hit.b*(1.-texture2D(baseExclude,at).r)*(1.-smoothstep(.045,.15,abs(depthM-vBaseProj.z)));
            diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(baseArt,at).rgb,amount*.92);
          }
        `);
      };
      materials.set(original,mat);
    }
    m.geometry=projectGeometry(T,m.geometry,cameras);
    m.material=materials.get(original);
  });
}
export function stepFans(rotors,dt,wind,powered,paused){
  if(paused||!Number.isFinite(dt)||dt<=0)return;
  // The abandoned yard has no live circuit. Unconnected blades freewheel.
  const rpm=powered===true?60:powered===false?0:Math.min(24,Math.max(0,(wind||0)-.3)*7);
  for(const rotor of rotors)rotor.rotation.y=(rotor.rotation.y+Math.min(dt,.1)*rpm*Math.PI/30)%(2*Math.PI);
}
export async function loadPaintedBase(T){
  const packs={},rotors=[];
  try{
    const {models}=await json('manifest.json');
    await Promise.all(Object.entries(models).map(async ([key,m])=>{
      const [cameras,art,depth,exclude,cut,fan]=await Promise.all([
        json(m.projection_manifest),...['faces','depth','glass_masks'].map(k=>sheet(T,m,k)),
        m.fan_count?json(m.fan_cut_manifest):null,
        m.fan_count?new T.GLTFLoader().loadAsync(new URL(m.fan_sidecar,root).href):null
      ]);
      packs[key]={cameras,materials:new Map(),cut,fan,uniforms:{baseArt:{value:art},baseDepth:{value:depth},baseExclude:{value:exclude}}};
    }));
  }catch(e){console.warn('Using native base materials',e);return null;}
  return {
    prepare(key,obj){
      const pack=packs[key];
      if(pack.fan)rotors.push(...cutRotors(obj,pack.fan.scene.clone(),pack.cut));
    },
    finish(key,obj){finish(T,obj,packs[key]);},
    update(dt,wind,power,paused){stepFans(rotors,dt,wind,power,paused);}
  };
}
