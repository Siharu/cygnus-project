// Silvan's non-hostile woodland mammals. Hand-pixelled poses share the critter
// renderer's nearest-filtered palette, tint, contact shadows and weather cues.
// Pure geometry and state helpers are also used by the habitat QA tests.
const W=38,H=24;
const points=(s)=>s.split(' ').map(p=>p.split(',').map(Number));
function frame(parts,w=W,h=H){
  const a=Array.from({length:h},()=>Array(w).fill('.'));
  for(const [color,p] of parts){
    const v=points(p);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      // Sample pixel centres; the polygon coordinates are hand-authored.
      let inside=false;
      for(let i=0,j=v.length-1;i<v.length;j=i++){
        const [xi,yi]=v[i],[xj,yj]=v[j];
        if((yi>y+.5)!==(yj>y+.5)&&x+.5<(xj-xi)*(y+.5-yi)/(yj-yi)+xi)inside=!inside;
      }
      if(inside)a[y][x]=color;
    }
  }
  return a.map(row=>row.join(''));
}
// Facing right, ground baseline at y=23. Dark far legs, red haunch, pale
// breast and tail tip, black socks and ears hold their silhouettes at 1x.
function fox(pose){
  const sniff=pose===1, mid=pose===3, stretch=pose===4;
  const tail=stretch?'16,10 10,9 4,10 0,14 1,16 7,17 14,15 18,13':mid?'16,10 11,11 6,14 1,14 1,16 5,18 12,17 17,14':'17,10 13,11 8,12 4,16 0,16 1,19 6,20 12,17 17,16';
  const far=pose===0||sniff?'15,15 15,22 18,23 19,22 18,15 27,15 28,22 31,23 32,21 30,15':pose===2?'15,15 10,21 13,22 18,17 26,15 30,20 33,20 33,18 28,14':mid?'15,14 19,18 21,20 23,20 22,17 17,14 27,14 24,19 27,20 30,17 31,15':'15,13 8,20 12,21 18,16 27,13 34,17 36,17 36,15 29,12';
  const near=pose===0||sniff?'18,15 17,19 18,22 20,23 22,22 20,20 21,15 25,15 25,22 28,23 30,22 29,15':pose===2?'17,15 20,19 22,21 25,21 24,19 21,15 25,15 21,20 22,22 25,22 29,15':mid?'18,14 14,19 16,21 19,21 18,19 21,15 25,13 30,18 32,19 34,18 30,14':'16,13 10,19 6,19 6,21 12,21 21,15 25,13 33,19 36,19 37,17 29,12';
  const head=sniff?[
    ['k','25,9 29,8 33,10 35,12 38,14 36,17 30,17 26,14 24,12'],
    ['R','26,10 29,9 32,10 34,13 37,14 35,16 30,16 27,14'],
    ['r','27,10 32,10 34,13 32,14 28,13'],
    ['c','29,13 32,13 36,15 35,16 31,16 28,14'],
    ['k','34,13 38,14 36,16 34,15'],
    ['k','29,10 31,7 32,11 33,8 34,12'],
    ['R','30,10 31,8 31,10 33,9 33,11'],
    ['k','32,11 33,11 33,12 32,12']
  ]:[
    ['k','24,10 26,6 28,4 28,0 30,3 32,5 33,1 35,4 35,8 36,9 38,11 38,13 33,14 30,13 28,16 25,16 23,13'],
    ['R','25,10 28,6 29,4 29,2 31,5 33,6 34,3 34,8 36,10 37,12 33,13 30,12 28,15 26,15'],
    ['r','26,10 29,6 32,6 34,8 36,10 33,11 30,10 28,12'],
    ['o','29,6 32,7 33,8 31,9 29,8'],
    ['B','28,3 30,5 29,7 28,6 33,3 34,5 33,7'],
    ['c','30,10 34,10 37,12 34,13 31,12 29,14 27,14 28,11'],
    ['k','35,10 38,11 38,13 36,13 35,12'],
    ['k','32,8 34,8 34,9 32,9'],
    ['w','32,8 33,8 33,9 32,9']
  ];
  const backY=stretch?8:9;
  return frame([
    ['k',tail],['R',stretch?'17,11 10,10 5,11 1,14 2,16 8,16 14,14 17,12':mid?'16,11 10,13 6,16 2,15 3,17 7,17 14,15':'17,11 12,12 8,13 5,17 1,17 3,19 6,19 13,16'],['r',stretch?'13,11 7,11 4,13 9,15 14,13':mid?'12,13 7,15 5,15 8,17 13,15':'13,12 9,13 5,17 6,18 12,15'],['c',stretch?'0,14 1,16 5,17 6,15 5,12 3,12':mid?'0,14 2,15 5,15 6,17 2,17 0,16':'0,16 3,16 5,15 6,19 3,20 1,19'],
    ['k',far],['B',far],
    ['k',`11,${backY+3} 14,${backY} 19,${backY-1} 24,${backY} 28,${backY-2} 31,11 30,15 26,18 20,18 16,18 13,16`],
    ['R',`13,${backY+3} 15,${backY} 20,${backY} 24,${backY+1} 28,${backY-1} 29,12 28,15 25,17 20,17 16,17 14,15`],
    ['r',`14,${backY+2} 16,${backY} 20,${backY} 25,${backY+1} 27,${backY} 28,13 25,14 20,14 16,16 14,15`],
    ['o',`16,${backY+1} 20,${backY} 25,${backY+1} 24,${backY+2} 19,${backY+2} 16,${backY+3}`],
    ['c','24,13 28,12 29,15 27,17 23,16'],
    ['k',near],['R',near],
    ['B',pose===0||sniff?'17,19 20,20 22,22 20,23 18,22 17,21 25,20 28,20 30,22 28,23 25,22':pose===2?'20,18 25,21 22,21 21,19 22,20 25,22 22,22 20,21':mid?'14,19 18,19 19,21 16,21 30,17 34,18 32,19 30,18':'6,19 12,20 12,21 6,21 33,17 37,17 36,19 34,19'],
    ...head,
  ]);
}
// Brown hare: tipped ears, warm grey haunch, pale tail and chest. Hops change
// the body itself (not merely vertical bobbing of a stationary sprite).
function hare(pose){
  const alert=pose===1, stretch=pose===3, lift=pose===2;
  const w=28,h=26, y=stretch?13:lift?11:14;
  const body=stretch?'2,17 7,13 15,12 21,14 23,17 19,19 9,20 4,20':lift?'4,15 9,10 15,10 21,12 24,17 20,20 12,19 6,18':'4,18 7,13 13,12 19,15 23,18 19,22 8,23 4,21';
  const legs=stretch?'6,18 3,22 0,23 0,25 6,25 11,21 18,18 23,22 27,23 28,25 23,25 17,21':lift?'8,16 9,21 6,24 7,25 12,25 15,21 18,17 21,23 25,23 24,21 22,17':'7,19 5,23 3,24 4,26 12,26 15,22 20,20 22,24 26,25 27,24 24,22 23,18';
  const ears=alert?'14,12 13,4 13,0 15,0 18,3 20,12 20,10 21,1 23,2 24,6 22,14':stretch?'17,13 14,7 10,4 8,5 12,9 17,15 19,12 18,5 20,4 22,8 22,14':lift?'17,13 14,6 14,1 17,2 20,9 20,13 21,4 23,5 24,10 22,14':'16,14 15,5 16,1 18,2 21,11 21,13 22,5 24,6 25,9 23,15';
  return frame([
    ['k',legs],['B',legs],
    ['k',body],['b',body],
    ['B',stretch?'3,17 7,14 10,16 9,20 4,20':lift?'5,15 10,11 13,13 12,18 7,18':'5,18 8,14 12,14 14,17 12,22 7,22'],
    ['c',stretch?'6,14 14,13 19,14 17,15 10,16':lift?'9,11 15,11 18,13 12,14 8,13':'8,14 13,13 18,15 13,16 9,16'],
    ['k','1,16 4,15 6,17 5,19 2,19 0,18'],['m','1,17 3,16 5,17 4,18 2,18'],
    ['k',ears],['b',ears],['R',alert?'14,2 15,1 18,10 16,9 21,3 23,4 22,10':'15,4 17,6 19,11 17,10 22,6 23,8 22,11'],
    ['k',`17,${y-2} 22,${y-3} 25,${y} 28,${y+3} 27,${y+5} 23,${y+6} 19,${y+5} 17,${y+2}`],
    ['b',`18,${y-1} 22,${y-2} 25,${y+1} 27,${y+3} 26,${y+4} 23,${y+5} 20,${y+4} 18,${y+1}`],
    ['m',`22,${y+2} 25,${y+2} 27,${y+4} 24,${y+5} 21,${y+4}`],
    ['k',`23,${y} 25,${y} 25,${y+1} 23,${y+1}`],['k',`26,${y+2} 28,${y+3} 27,${y+4} 26,${y+3}`],
  ],w,h);
}
export const WOODLAND_ART={fox:[0,1,2,3,4].map(fox),hare:[0,1,2,3,2].map(hare)};
export const WOODLAND_SPEC={fox:{w:2.15,h:1.36,sh:1.19,walk:2.25,flee:7.1,alert:9,bolt:5.4,hide:[18,34]},hare:{w:1.05,h:.98,sh:.67,walk:3.1,flee:7.9,alert:8,bolt:4.7,hide:[12,25]}};

export function routeClear(a,b,open) {
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.42));
  for(let i=0;i<=n;i++){const k=i/n;if(!open(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k))return false}
  return true;
}
// Try a handful of deterministic crossings near a path anchor. No endpoint-
// only check: routes keep mammals above water and clear of solid trunks.
export function woodlandRoute(cx,cz,open,rng,length=8) {
  for(let i=0;i<36;i++){
    const a=i===0?Math.PI/2:rng()*Math.PI*2;
    const x=cx+(i===0?0:(rng()-.5)*5),z=cz+(i===0?0:(rng()-.5)*6);
    const r=length*(.42+rng()*.14);
    const p=[x-Math.cos(a)*r,z-Math.sin(a)*r],q=[x+Math.cos(a)*r,z+Math.sin(a)*r];
    if(routeClear(p,q,open))return [p,q];
  }
  return null;
}
const d=(p,x,z)=>Math.hypot(p[0]-x,p[1]-z);
const facing=(dx,dz)=>(dx-dz)<0;
export function woodlandActor(kind,route,rng=Math.random){
  const a=route[0], b=route[1], k=.18+rng()*.23;
  return {kind,ends:route,x:a[0]+(b[0]-a[0])*k,z:a[1]+(b[1]-a[1])*k,y:0,left:facing(b[0]-a[0],b[1]-a[1]),state:'forage',at:1,next:1+rng()*4,k:0,alertT:0,gone:0};
}
export function stepWoodland(c,dt,e,th,rng=Math.random){
  const sp=WOODLAND_SPEC[c.kind], rand=(a,b)=>a+rng()*(b-a), p=e.P;
  const weather=(e.rain||0)>.68||(e.climate?.alarm||0)>.78;
  const near=th.d, threat={x:th.x,z:th.z};
  const direc=to=>{c.at=to;c.left=facing(c.ends[to][0]-c.x,c.ends[to][1]-c.z);c.k=0};
  const flee=()=>{
    const far=d(c.ends[0],threat.x,threat.z)>d(c.ends[1],threat.x,threat.z)?0:1;
    direc(far);c.state='flee';c.alertT=0;
  };
  if(c.state==='gone'){
    c.gone-=dt;
    const h=c.ends[c.at];
    if(c.gone<=0&&!weather&&(e.disturbance||0)<.55&&near>21&&d(h,p.x,p.z)>23){
      const to=c.ends[1-c.at], k=.24;
      c.x=h[0]+(to[0]-h[0])*k;c.z=h[1]+(to[1]-h[1])*k;
      direc(1-c.at);c.next=rand(1,4);c.state='forage';c.gone=0;
    }
    return {visible:false,frame:0,rustle:false};
  }
  let rustle=false;
  if(c.state!=='flee'&&(near<sp.bolt||weather||(e.flash||0)>.58)){
    flee();rustle=near<14;
  }else if(c.state!=='flee'&&near<sp.alert&&c.state!=='alert'){
    c.state='alert';c.alertT=rand(.45,1.2);
    c.left=facing(threat.x-c.x,threat.z-c.z);
  }
  if(c.state==='alert'){
    c.y=0;c.alertT-=dt;
    if(c.alertT<=0){
      if(near<sp.alert){flee();rustle=true}else{c.state='forage';c.next=rand(.5,2)}
    }
    return {visible:true,frame:1,rustle};
  }
  if(c.state==='walk'||c.state==='flee'){
    const to=c.ends[c.at], dx=to[0]-c.x,dz=to[1]-c.z,l=Math.hypot(dx,dz);
    const step=(c.state==='flee'?sp.flee:sp.walk)*dt;
    c.k+=dt;
    if(l<=step||l<.01){
      c.x=to[0];c.z=to[1];c.y=0;
      if(c.state==='flee'){c.state='gone';c.gone=rand(...sp.hide);return {visible:false,frame:0,rustle}}
      c.state='forage';direc(1-c.at);c.next=rand(2,6);
      return {visible:true,frame:0,rustle};
    }
    c.x+=dx/l*step;c.z+=dz/l*step;
    const ph=(c.k*(c.kind==='hare'?3.6:c.state==='flee'?4.4:2.4))%1;
    c.y=Math.sin(ph*Math.PI)*(c.kind==='hare'?.24:c.state==='flee'?.12:.055);
    return {visible:true,frame:2+Math.floor(ph*3),rustle};
  }
  c.y=0;
  // Foxes loiter longer at midday, hares stay shy throughout.
  const evening=e.lampFactor??0;
  c.next-=dt*(c.kind==='fox'?.7+.6*evening:1);
  if(c.next<=0){c.state='walk';direc(c.at)}
  return {visible:true,frame:c.next%2.1<.75?1:0,rustle};
}
