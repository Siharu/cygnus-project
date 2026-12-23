import { garmentColor } from './drifter_wardrobe.js';
// Joint positions are in padded idle-cell pixels. The foot line stays at 92.
const frames = {
  lookUp: [0,.25,.65,1,1,1,1,1,.75,.45,.15,0],
  crouch: [0,.25,.5,.75,1],
  sneak: [0,1,2,3,4,5,6,7],
  eat: [0,.22,.55,.8,1,1,.9,1,.96,.72,.4,.18,0],
  drink: [0,.22,.55,.82,1,1,1,1,1,.85,.62,.36,.15,0],
  reach: [0,.3,.7,1,1,.75,.4,0],
  gather: [0,.22,.55,.85,1,1,.85,.55,.22,0],
  lift: [0,.25,.65,1,1,.78,.54,.32,.24,.24,.24,.24,.24,.24,.24,.24,.24,.24],
  pet: [0,.22,.55,.85,1,1,1,1,1,1,1,1,.85,.55,.22,0]
};

export function poseAt(action, age) {
  const fps = action==='pet' ? 8 : 12;
  const frame = Math.floor(age*fps);
  return frame>=0 && frame<frames[action].length ? frame : -1;
}

// Two 10 px segments and a short hand. Solve the elbow on the outside
// of the bend, including when foreshortening brings the wrist to the chest.
export function armJoints(sx,sy,x,y,side){
  const dx=x-sx,dy=y-sy,d=Math.hypot(dx,dy)||1;
  const length=Math.min(d,19.5),ux=dx/d,uy=dy/d;
  const offset=Math.sqrt(100-length*length*.25)*side;
  return {tx:sx+ux*length,ty:sy+uy*length,
    ex:sx+ux*length*.5-uy*offset,ey:sy+uy*length*.5+ux*offset};
}

export function drawPose(source, dir, action, frame, outfit) {
  const cv=document.createElement('canvas');
  cv.width=cv.height=98;
  const g=cv.getContext('2d');
  g.imageSmoothingEnabled=false;
  g.translate(49,0);
  const angle=dir*Math.PI/4, dx=Math.sin(angle), dy=-Math.cos(angle);
  const walk=action==='sneak', low=action==='pet'||action==='gather'||action==='lift';
  const a=walk?1:frames[action][frame];
  const stride=walk?Math.sin(frame*Math.PI/4):0;
  if(!a){g.drawImage(source,-33,0);return cv;}
  if(action==='lookUp'){
    // Keep the actual walking/idle body, painted clothes and planted feet.
    // Only the head tips back about the neck; nearest pixels stay intact.
    g.drawImage(source,0,40,66,58,-33,40,66,58);
    g.save();g.translate(Math.round(dx*a),40-Math.round(2*a));g.rotate(-dx*a*.13);
    g.drawImage(source,0,0,66,41,-33,-40,66,41);g.restore();
    return cv;
  }
  const sip=action==='drink', consuming=sip||action==='eat';
  const bend=consuming?0:a*(low?22:action==='reach'?2:11);
  const hip=61+bend-Math.round(Math.abs(stride)*2);
  const lean=consuming?dx*a*(sip?-.06:.035):dx*a*(low?.32:action==='reach'?.16:.23);
  const stroke=action==='pet'?Math.sin((frame-4)*Math.PI/2)*3*a:0;

  // Segmented limbs have separate dark contours, sunward edges and cuffs.
  function limb(x,y,u,v,w,base,edge) {
    g.save();g.translate(Math.round(x),Math.round(y));g.rotate(-Math.atan2(u-x,v-y));
    const h=Math.round(Math.hypot(u-x,v-y));
    g.fillStyle='#161618';g.fillRect(-w/2-1,-2,w+2,h+5);
    g.fillStyle=base;g.fillRect(-w/2,-1,w,h+2);
    g.fillStyle=edge;g.fillRect(w/2-3,0,2,h-1);
    g.fillStyle='#16181a88';g.fillRect(-w/2,h-4,w,2);
    g.restore();
  }
  if(consuming||action==='reach'){
    // A standing reach transfers weight through the hips, feet stay planted.
    g.drawImage(source,0,61,66,37,-33,61,66,37);
  }else for(const side of [-1,1]){
    const lateral=side*(6*Math.abs(dy)+1);
    const step=side*(stride*10+(low?12:4)*a);
    const foot=lateral+dx*step;
    const sole=92-Math.max(0,side*stride)*4+dy*step*.28;
    const kneel=low&&side<0;
    const knee=lateral+dx*(step*.4+a*(kneel?9:13));
    const ky=kneel?76+13*a:76+dy*step*.32-(low?2*a:0);
    limb(lateral,hip,knee,ky,10,garmentColor('#454436','trousers',outfit),garmentColor('#615e49','trousers',outfit));
    limb(knee,ky,foot,sole-5,8,garmentColor('#383a30','trousers',outfit),garmentColor('#535341','trousers',outfit));
    const bx=Math.abs(dx)>.95?25:side<0?19:33;
    g.drawImage(source,bx,82,14,11,Math.round(foot)-7,Math.round(sole)-10,14,11);
  }
  const arm=consuming||action==='reach'||low;
  const side=dir>4?-1:1;
  g.save();g.translate(0,hip);g.rotate(lean);
  // Keep the painted head, scarf and pack intact. Hide the working sleeve.
  g.drawImage(source,0,0,66,41,-33,-61,66,41);
  const trim=arm&&Math.abs(dx)<.95?20:0;
  const start=side<0?trim:0;
  g.drawImage(source,start,41,66-trim,22,start-33,-20,66-trim,22);
  if(arm&&Math.abs(dx)>.95){
    // The side-facing sprite's original hand sits across the belt.
    g.drawImage(source,26,46,13,8,-7,-9,13,10);
  }
  g.restore();
  if(arm){
    const sx=side*(11*Math.abs(dy)+2)+20*Math.sin(lean);
    const sy=hip-19;
    const hold=action==='lift' && frame>=6;
    const x=hold?dx*11:consuming?sx+(dx*12-sx+side*3)*a:sx+dx*a*(15+stroke);
    const y=hold?sy+9:consuming?sy+19-a*(sip?27:26):Math.min(87,sy+17+a*(dy*4+(action==='reach'?-13:action==='gather'?1:-6)+stroke));
    const {ex,ey,tx,ty}=armJoints(sx,sy,x,y,side);
    limb(sx,sy,ex,ey,9,garmentColor('#354954','jacket',outfit),garmentColor('#49616a','jacket',outfit));
    limb(ex,ey,tx,ty,8,garmentColor('#324653','jacket',outfit),garmentColor('#516976','jacket',outfit));
    if(consuming && dir!==0){
      g.save();g.translate(Math.round(tx),Math.round(ty));
      g.rotate(sip?dx*a*1.13:dx*.28);
      g.fillStyle='#141b21';g.fillRect(-4,-6,8,13);
      g.fillStyle=sip?'#557181':'#9c6942';g.fillRect(-3,-5,6,11);
      g.fillStyle=sip?'#afc3bf':'#e4bb76';g.fillRect(-2,-4,2,8);
      if(sip){g.fillStyle='#374953';g.fillRect(-2,-9,4,4);}
      g.restore();
    }
    limb(tx,ty,tx+dx*3,ty+2,5,'#ba8767','#e2b38a');
    if(dir===0)g.drawImage(source,20,35,26,28,-13,hip-26,26,28);
  }
  return cv;
}

const poses=new WeakMap();
export function disposePoseTextures(source){
  const cache=poses.get(source);if(!cache)return;
  for(const texture of cache.values())texture.dispose();
  poses.delete(source);
}
export function poseTexture(T, source, dir, action, frame) {
  if(!poses.has(source))poses.set(source,new Map());
  const cache=poses.get(source);
  const key=action+frame;
  if(!cache.has(key)){
    const tex=new T.CanvasTexture(drawPose(source.image,dir,action,frame,source.userData?.outfit));
    tex.magFilter=tex.minFilter=T.NearestFilter;
    tex.generateMipmaps=false;
    cache.set(key,tex);
  }
  return cache.get(key);
}
