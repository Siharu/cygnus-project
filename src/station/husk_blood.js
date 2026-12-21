// Short ballistic spray and fading, ground-aligned pixel stains.
// Separate from sparks so an exploding Bloater cannot evict its own blood.
export function huskBlood(T,scene) {
  const drops=[], marks=[];
  let nextDrop=0, nextMark=0, seed=71, plane, texture, drop;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function mark(x,y,z,width,angle){
    if(!texture){
      const c=document.createElement('canvas');
      c.width=c.height=64;
      const g=c.getContext('2d');
      for(let i=0;i<92;i++){
        const a=random()*Math.PI*2,r=random()*27;
        const w=1+Math.floor(random()*10*(1-r/27)**2);
        g.fillStyle=i%3?'#530f16':'#782121';
        g.fillRect(Math.round(32+Math.cos(a)*r-w/2),Math.round(32+Math.sin(a)*r-w/2),w,w);
      }
      texture=new T.CanvasTexture(c);
      texture.magFilter=T.NearestFilter;
      plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
    }
    let m=marks[nextMark];
    if(!m){
      const mesh=new T.Mesh(plane,new T.MeshBasicMaterial({map:texture,transparent:true,
        depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
      scene.add(mesh);
      marks.push(m={mesh});
    }
    nextMark=(nextMark+1)%16;
    m.left=18;
    m.mesh.visible=true;
    m.mesh.material.opacity=.88;
    m.mesh.position.set(x,y+.022,z);
    m.mesh.rotation.y=-angle;
    m.mesh.scale.set(width,1,width*.74);
  }
  function spray(a,ground,nx,nz,kind,reduced){
    const burst=kind==='burst', big=kind==='wound';
    const dir=Math.atan2(nz,nx);
    mark(a.x+.42*nx,ground,a.z+.42*nz,burst?4.4:big?2.6:1.35,dir);
    if(reduced)return;
    if(!drop){
      const c=document.createElement('canvas');
      c.width=16;c.height=8;
      const g=c.getContext('2d');
      g.fillStyle='#ffffff';
      g.fillRect(1,4,14,1);g.fillRect(5,3,10,3);
      g.fillRect(10,2,5,5);g.fillRect(15,3,1,3);
      g.fillRect(0,2,2,1);
      drop=new T.CanvasTexture(c);
      drop.magFilter=T.NearestFilter;
    }
    const count=burst?48:big?25:12;
    for(let i=0;i<count;i++){
      let d=drops[nextDrop];
      if(!d){
        const sprite=new T.Sprite(new T.SpriteMaterial({map:drop,depthWrite:false,fog:true}));
        scene.add(sprite);
        drops.push(d={sprite});
      }
      nextDrop=(nextDrop+1)%64;
      const angle=burst?i*2.4:dir+(random()-.5)*2.15;
      const speed=(burst?8:big?5:3)*(.25+random()*.75);
      d.vx=Math.cos(angle)*speed;d.vz=Math.sin(angle)*speed;
      d.vy=(burst?7:5)*random()-1.5;
      d.floor=ground;
      d.size=(.052+random()**2*.12)*(burst?1.55:1);
      d.sprite.material.color.setHex([0x721322,0x9c2022,0x540e17,0xb23826][i%4]);
      d.sprite.position.set(a.x+d.vx*.07,ground+a.h*.5+d.vy*.07,a.z+d.vz*.07);
      d.sprite.visible=true;
      d.sprite.scale.set(d.size*3,d.size,1);
      d.sprite.material.rotation=angle;
    }
  }
  function update(dt,visible){
    for(const d of drops){
      const s=d.sprite;
      if(!s.visible)continue;
      if(!visible){s.visible=false;continue}
      const p=s.position;
      p.x+=d.vx*dt;p.z+=d.vz*dt;p.y+=d.vy*dt-8*dt*dt;
      d.vy-=16*dt;
      s.material.rotation=Math.atan2(d.vy-(d.vx+d.vz)*.577,d.vx-d.vz);
      s.scale.x=d.size*(1.1+Math.min(3,Math.hypot(d.vx,d.vy,d.vz)*.37));
      if(p.y<=d.floor)s.visible=false;
    }
    for(const m of marks){
      if(!m.mesh.visible)continue;
      m.left-=dt;
      m.mesh.visible=visible&&m.left>0;
      m.mesh.material.opacity=.88*Math.max(0,Math.min(1,m.left/4));
    }
  }
  return {update,spray};
}
