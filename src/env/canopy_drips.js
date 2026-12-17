// Reuse the leaf system's nearby crown list. No additional scene traversal.
export function createCanopyDrips(T,scene,weather) {
  const drops=Array.from({length:24},()=>({active:false}));
  const mesh=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({color:0xb3d6ea,transparent:true,opacity:.56,depthWrite:false}),drops.length);
  mesh.name='Canopy runoff';
  mesh.frustumCulled=false;
  mesh.visible=false;
  mesh.count=0;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  weather?.fxMeshes?.push(mesh);
  const pose=new T.Object3D();
  let credit=0,seed=987;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  return function advance(dt,ctx,trees,water,cap) {
    if(!cap || ctx.rain===false){
      for(const p of drops) p.active=false;
      mesh.visible=false;
      mesh.count=credit=0;
      return 0;
    }
    const {wind,wx}=ctx.env;
    const runoff=Math.max(0,water-.06)*Math.max(0,1-wx.rain*2);
    credit=trees.length?Math.min(2,credit+dt*runoff*cap*.9):0;
    let n=0;
    for(const p of drops){
      if(n>=cap) p.active=false;
      if(!p.active){
        if(credit<1 || n>=cap || !trees.length) continue;
        credit--;
        const s=trees[Math.floor(random()*trees.length)];
        if(random()<s.shelter) continue;
        const side=(random()-.5)*s.w*.62;
        p.x=s.x+side*(ctx.persp?1:Math.SQRT1_2);
        p.z=s.z-(ctx.persp?0:side*Math.SQRT1_2);
        p.y=s.y+s.h*(.45+.23*random());
        p.speed=.5;
        p.active=true;
      }
      p.speed+=dt*9.8;
      p.y-=p.speed*dt;
      p.x+=wind.dirx*wind.speed*.08*dt;
      p.z+=wind.dirz*wind.speed*.08*dt;
      if(p.y<=(ctx.zone?.elev?.(p.x,p.z)||0)+.04){p.active=false;continue;}
      pose.position.set(p.x,p.y,p.z);
      pose.scale.set(.026,Math.min(.16,.038+p.speed*.012),.026);
      pose.updateMatrix();
      mesh.setMatrixAt(n++,pose.matrix);
    }
    mesh.material.opacity=.24+.34*Math.max(0,ctx.env.sun?.dir.y??0);
    mesh.count=n;
    mesh.visible=n>0;
    if(n) mesh.instanceMatrix.needsUpdate=true;
    return n;
  };
}
