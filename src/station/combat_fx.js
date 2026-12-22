// Short-lived, depth-tested flecks. Reuse sprites and keep cosmetic variation
// independent of the AI's random stream.
export function combatFX(T,scene) {
  const pool=[];
  let cursor=0, seed=731;
  function rand(){ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
  let cloud, streak;
  function texture(dust){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=24;
    const g=canvas.getContext('2d');
    g.fillStyle='white';
    for(let x=0;x<24;x++)for(let y=0;y<24;y++){
      const d=Math.hypot(x-12,y-12);
      const edge=Math.abs(y-12)/(1+x*.42);
      g.globalAlpha=dust ? Math.max(0,1-d/12)*(.48+.52*rand()) : (edge<1 ? .35+.65*x/24 : 0);
      g.fillRect(x,y,1,1);
    }
    const tex=new T.CanvasTexture(canvas);
    tex.magFilter=T.NearestFilter;
    return tex;
  }
  function emit(x,y,z,vx,vy,vz,color,size,life,dust=false) {
    let p=pool[cursor];
    if(!p){
      const mat=new T.SpriteMaterial({transparent:true,depthWrite:false,fog:true});
      const sprite=new T.Sprite(mat);
      sprite.renderOrder=5;
      scene.add(sprite);
      pool.push(p={sprite,mat});
    }
    cursor=(cursor+1)%48;
    Object.assign(p,{vx,vy,vz,size,life,left:life,dust});
    p.sprite.position.set(x,y,z);
    p.sprite.visible=true;
    p.mat.map=dust ? (cloud ??= texture(true)) : (streak ??= texture(false));
    p.mat.color.setHex(color);
    p.mat.opacity=dust ? .76 : 1;
    p.mat.rotation=dust ? rand()*6 : Math.atan2(vy-(vx+vz)*.577,vx-vz);
    p.sprite.scale.set(size,dust?size*.8:size*.2,1);
  }
  function update(dt,visible) {
    for(const p of pool){
      if(!p.sprite.visible) continue;
      p.left-=dt;
      if(!visible || p.left<=0){p.sprite.visible=false;continue}
      const k=p.left/p.life;
      const v=p.sprite.position;
      v.x+=p.vx*dt; v.y+=p.vy*dt; v.z+=p.vz*dt;
      if(!p.dust)p.vy-=11*dt;
      const w=p.size*(p.dust ? 2-k : .18+.82*k);
      p.sprite.scale.set(w,w*(p.dust ? .8 : .2),1);
      p.mat.opacity=p.dust ? .76*k*k : Math.min(1,k*2);
    }
  }
  function blast(a,y) {
    for(let i=0;i<32;i++){
      const angle=i*2.4, x=Math.cos(angle), z=Math.sin(angle);
      const dust=i%2===0, speed=dust?3+rand()*3:5+rand()*6;
      emit(a.x+x*.46,y+(dust ? .22 : 1.2),a.z+z*.46,x*speed,rand()*(dust?1:5),z*speed,
        dust?0x998473:i%3?0xe3be88:0x9b4c38,dust ? 1.15+rand()*.6 : .3+rand()*.65,dust ? .62 : .28+rand()*.2,dust);
    }
  }
  function rake(a,y){
    const len=Math.hypot(a.hx,a.hz)||1, x=a.hx/len,z=a.hz/len;
    for(let i=0;i<3;i++){
      const offset=.28+i*.09;
      emit(a.x+x*1.14-z*offset,y+1.36-i*.115,a.z+z*1.14+x*offset,
        x*3+z*6,-3.5,z*3-x*6,0xcab5a4,.82-i*.13,.13);
    }
  }
  function snap(a,y){
    const len=Math.hypot(a.hx,a.hz)||1, x=a.hx/len,z=a.hz/len;
    for(let i=0;i<11;i++){
      const side=(rand()-.5)*2.1, v=3+rand()*6;
      emit(a.x+1.45*x,y+1.18+side*.3,a.z+1.45*z,x*v-z*side,rand()*1.8-.9,z*v+x*side,
        i%3?0xc3b491:0x875445,.14+rand()*.39,.13+rand()*.14);
    }
  }
  function contact(x,y,z,nx,nz,metal){
    // A crowbar hitting cloth/flesh does not throw an arcade shower of
    // bright sparks. Keep a short, readable fan of dull debris at contact;
    // the separate wound and hit-stop systems communicate the heavy blow.
    const count=metal?6:4;
    for(let i=0;i<count;i++){
      const angle=rand()*Math.PI*2, speed=1.5+rand()*2.8;
      const vx=nx*2+Math.sin(angle)*speed, vy=rand()*2.8-.4, vz=nz*2+Math.cos(angle)*speed;
      emit(x+vx*.035,y+vy*.035,z+vz*.035,vx,vy,vz,
        i%3 ? (metal?0xb49c80:0x8c6957) : 0xc5b6a0,.15+rand()*.24,.10+rand()*.11);
    }
  }
  return {update,blast,snap,rake,contact};
}
