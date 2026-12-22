// Short-lived, depth-tested flecks. Reuse sprites and keep cosmetic variation
// independent of the AI's random stream.
export function combatFX(T,scene) {
  const pool=[];
  let cursor=0, seed=731;
  function rand(){ seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }
  let cloud, streak, claw;
  function texture(shape){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=32;
    const g=canvas.getContext('2d');
    for(let x=0;x<32;x++)for(let y=0;y<32;y++){
      const u=x/31,d=Math.hypot(x-15.5,y-15.5),r=rand();
      if(shape==='dust'){
        g.fillStyle='#ffffff';
        g.globalAlpha=Math.max(0,1-d/15)*(.30+.55*r);
      }else{
        // Narrow, slightly curved scars with an uneven dark root and
        // interrupted pale edge; flecks use the same grain but a shorter tail.
        const center=16+(shape==='claw'?6*(u*u-.42):0);
        const w=(shape==='claw'?5:4)*Math.pow(Math.sin(Math.PI*u),.72);
        const dy=y-center,edge=Math.abs(dy)/Math.max(.4,w);
        const envelope=Math.min(1,u*8,(1-u)*7);
        g.globalAlpha=edge<1.3 ? Math.max(0,1-edge*.65)*envelope*(.42+.58*r) : 0;
        if(edge>.85&&r<.42)g.globalAlpha*=.15;
        g.fillStyle=dy<-.35*w&&r>.28?'#dfdacd':dy>0?'#74716e':'#b8b3ac';
      }
      if(g.globalAlpha>0)g.fillRect(x,y,1,1);
    }
    const tex=new T.CanvasTexture(canvas);
    tex.colorSpace=T.SRGBColorSpace;tex.magFilter=tex.minFilter=T.NearestFilter;
    tex.generateMipmaps=false;
    return tex;
  }
  function emit(x,y,z,vx,vy,vz,color,size,life,dust=false,shape='streak') {
    let p=pool[cursor];
    if(!p){
      const mat=new T.SpriteMaterial({transparent:true,depthWrite:false,fog:true});
      const sprite=new T.Sprite(mat);
      sprite.renderOrder=5;
      scene.add(sprite);
      pool.push(p={sprite,mat});
    }
    cursor=(cursor+1)%48;
    Object.assign(p,{vx,vy,vz,size,life,left:life,dust,shape});
    p.sprite.position.set(x,y,z);
    p.sprite.visible=true;
    p.mat.map=dust ? (cloud ??= texture('dust')) : shape==='claw' ? (claw ??= texture('claw')) : (streak ??= texture('streak'));
    p.mat.color.setHex(color);
    p.mat.opacity=dust ? .60 : .85;
    p.mat.rotation=dust ? rand()*6 : Math.atan2(vy-(vx+vz)*.577,vx-vz);
    p.sprite.scale.set(size,size*(dust?.8:shape==='claw'?.38:.24),1);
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
      p.sprite.scale.set(w,w*(p.dust ? .8 : p.shape==='claw'?.38:.24),1);
      p.mat.opacity=p.dust ? .60*k*k : .85*Math.min(1,k*1.7);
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
        x*3+z*6,-3.5,z*3-x*6,0xc2b5aa,.93-i*.17,.15-i*.012,false,'claw');
    }
  }
  function snap(a,y){
    const len=Math.hypot(a.hx,a.hz)||1, x=a.hx/len,z=a.hz/len;
    for(let i=0;i<8;i++){
      const side=(rand()-.5)*2.1, v=3+rand()*6;
      emit(a.x+1.45*x,y+1.18+side*.3,a.z+1.45*z,x*v-z*side,rand()*1.8-.9,z*v+x*side,
        i%3?0xbeae98:0x875445,.13+rand()*.31,.13+rand()*.12);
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
