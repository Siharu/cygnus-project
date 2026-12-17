// A Different Sky — asset-first modular architecture. Three.js r128; no new assets/dependencies.
import { loadImage } from './safe_img.js';

const TYPES = {"apartment":{"district":"H","aspect":1.4423076923076923},"shop":{"district":"S","aspect":0.7968749999999999},"office":{"district":"T","aspect":0.7555555555555555},"warehouse":{"district":"I","aspect":0.3270676691729323},"ruin":{"district":"R","aspect":0.46956521739130436},"fuel":{"district":"M","aspect":0.23161764705882354},"cottage":{"district":"station","aspect":0.26666666666666666}};
const FACES = ["front","back","left","right","roof"];
const KINDS = {"H":["p1","p3","p4","p5","p7","p8","p12"],"S":["p11","p13","p14","p15","p17"],"T":["p1","p2","p3","p6","p7","p8"],"I":["p21","p22","p41","p42"],"R":["p25","p27"],"M":["p43","p44","p54"]};
const CORE = {"p4":"apartment","p5":"apartment","p7":"apartment","p8":"apartment","p12":"apartment","p14":"shop","p15":"shop","p25":"ruin","p27":"ruin","p41":"warehouse","p42":"warehouse","p54":"fuel"};

function selectArchitecture(k,district,lit,glare){
  if(lit?.length || glare?.length) return null;
  if(district) return KINDS[district]?.includes(k) ? Object.keys(TYPES).find(id=>TYPES[id].district===district) : null;
  return CORE[k] || null;
}

function fitArchitecture(id,a,b,flip,projectedHeight){
  const lotW=flip?b:a, lotD=flip?a:b;
  // Reserve room for balconies, escape and roof overhang within the old lot.
  const w=lotW*.96, d=lotD*(id==="office"?.80:.90);
  const oldHeight=Math.max(1.5,(projectedHeight-.4082*(a+b))/.8165);
  // Reference proportions are world-unit art direction, never PNG pixel dimensions.
  const h=Math.max(1.4,Math.min(oldHeight,w*TYPES[id].aspect*1.15));
  return {w,d,h,yaw:flip?Math.PI/2:0};
}

function buildArchitectureGeometry(id,w,h,d,atlasUV=(face,u,v)=>[u,1-v]){
  if(!TYPES[id] || ![w,h,d].every(n=>Number.isFinite(n)&&n>0))throw new Error("Invalid architecture dimensions");
  const position=[],uv=[],color=[];
  const W=w/2,D=d/2,full=[0,0,1,1],S=Math.min(w,d,h),shade=[1,.85,.9,.82,1];
  const face=(name,rect=full)=>({name,rect});
  const surface=(t,P,coords,light=1,order=[0,1,2,0,2,3])=>{
    const spec=typeof t==="string"?face(t):t;
    const [x0,y0,x1,y1]=spec.rect;
    for(const i of order){
      position.push(...P[i]);
      const [u,v]=coords[i];uv.push(...atlasUV(spec.name,x0+u*(x1-x0),y0+v*(y1-y0)));
      color.push(light,light,light);
    }
  };
  const quad=(t,P,light=1,coords=[[0,1],[1,1],[1,0],[0,0]])=>surface(t,P,coords,light);
  const uniform=t=>[t,t,t,t,t];
  function walls(x,y,z,bw,bh,bd,ts,frontH=bh,sideH=bh){
    const l=x-bw/2,r=x+bw/2,f=z+bd/2,k=z-bd/2,F=y+frontH,L=y+sideH;
    quad(ts[0],[[l,y,f],[r,y,f],[r,F,f],[l,F,f]],shade[0]);
    quad(ts[1],[[r,y,k],[l,y,k],[l,F,k],[r,F,k]],shade[1]);
    quad(ts[2],[[l,y,k],[l,y,f],[l,L,f],[l,L,k]],shade[2]);
    quad(ts[3],[[r,y,f],[r,y,k],[r,L,k],[r,L,f]],shade[3]);
  }
  function box(x,y,z,bw,bh,bd,ts){
    walls(x,y,z,bw,bh,bd,ts);
    const l=x-bw/2,r=x+bw/2,f=z+bd/2,k=z-bd/2,Y=y+bh;
    quad(ts[4],[[l,Y,f],[r,Y,f],[r,Y,k],[l,Y,k]],1);
    quad(ts[4],[[l,y,k],[r,y,k],[r,y,f],[l,y,f]],.67);
  }
  const trim=face("roof",[.04,.015,.96,.075]),metal=face(id==="warehouse"?"roof":"left",[.08,.18,.21,.39]);
  const roof=(P,coords,light=1)=>quad("roof",P,light,coords);
  function round(x,y,z,r0,r1,bh,t,cap=t){
    const N=12,top=y+bh,pt=(r,Y,a)=>[x+Math.cos(a)*r,Y,z+Math.sin(a)*r];
    for(let i=0;i<N;i++){
      const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N,light=.85+.15*(.5+.5*Math.cos(a));
      quad(t,[pt(r0,y,b),pt(r0,y,a),pt(r1,top,a),pt(r1,top,b)],light);
      surface(cap,[[x,top,z],pt(r1,top,b),pt(r1,top,a)],[[.5,.5],[.5+Math.cos(b)*.5,.5+Math.sin(b)*.5],[.5+Math.cos(a)*.5,.5+Math.sin(a)*.5]],1,[0,1,2]);
    }
  }
  if(id==="warehouse"){
    const rise=h*22/70,Y=h+rise;
    walls(0,0,0,w,h,d,FACES,Y,h);
    roof([[-W,h,D],[0,Y,D],[0,Y,-D],[-W,h,-D]],[[0,1],[0,.5],[1,.5],[1,1]],.94);
    roof([[0,Y,D],[W,h,D],[W,h,-D],[0,Y,-D]],[[0,.5],[0,0],[1,0],[1,.5]],1);
    const ridge=face("roof",[.02,.48,.98,.52]);
    box(0,Y-S*.016,0,S*.045,S*.035,d,uniform(ridge));
    const x=w*.24,base=h+rise*(1-Math.abs(x)/W);
    for(const f of [-.24,.24]){
      const z=d*f,r=S*.072;
      box(x,base-S*.04,z,r*2.7,S*.055,r*2.7,uniform(metal));
      round(x,base-S*.025,z,r*.75,r*.75,S*.13,metal);
      round(x,base+S*.105,z,r*.95,r*1.15,S*.04,metal);
      round(x,base+S*.145,z,r*1.15,r*.70,S*.05,metal,ridge);
    }
  } else if(id==="cottage"){
    const Y=h*(1+24/45);
    walls(0,0,0,w,h,d,FACES,h,Y);
    roof([[-W,h,D],[W,h,D],[W,Y,0],[-W,Y,0]],[[0,1],[1,1],[1,.5],[0,.5]],1);
    roof([[-W,Y,0],[W,Y,0],[W,h,-D],[-W,h,-D]],[[0,.5],[1,.5],[1,0],[0,0]],.91);
    const chimney=face("left",[.42,.53,.50,.72]),r=S*.048;
    round(w*.30,Y-S*.12,-d*.12,r,r,S*.29,chimney);
    round(w*.30,Y+S*.17,-d*.12,r*1.3,r*1.05,S*.035,chimney);
  } else if(id==="ruin"){
    walls(0,0,0,w,h,d,FACES);
    const edge=-w*.02,low=h*.29;
    roof([[-W,h,D],[edge,h,D],[edge,h,-D],[-W,h,-D]],[[0,1],[.48,1],[.48,0],[0,0]]);
    roof([[edge,low,D],[W,low,D],[W,low,-D],[edge,low,-D]],[[.48,1],[1,1],[1,0],[.48,0]],.82);
    const inside=face("left",[.05,.46,.92,.94]);
    box(edge-S*.025,low,0,S*.05,h-low,d,uniform(inside));
  } else {
    box(0,0,0,w,h,d,FACES);
    const t=S*.026,ht=S*.032;
    for(const z of [-D+t/2,D-t/2])box(0,h,z,w,ht,t,uniform(trim));
    for(const x of [-W+t/2,W-t/2])box(x,h,0,t,ht,d-2*t,uniform(trim));
    if(id==="apartment" || id==="shop"){
      const bands=id==="apartment"?[[76,25,204],[142,27,204]]:[[81,14,144]];
      for(const [y,dy,pixels] of bands){
        const front=face("front",[.03,(y-dy)/pixels,.97,y/pixels]),depth=Math.min(d*.045,h*.05);
        box(0,h*(1-y/pixels),D+depth*.45,w*.94,h*dy/pixels,depth,[front,trim,trim,trim,trim]);
      }
    }
    if(id==="office"){
      // The approved prototype's five rooftop equipment footprints, in normalized roof coordinates.
      const wall=face("left",[.08,.45,.34,.64]);
      const units=[[14,15,60,46,.047],[115,15,175,63,.084],[34,66,90,110,.060],[164,81,182,123,.035],[184,100,202,120,.038]];
      for(const [x0,y0,x1,y1,hh] of units){
        const x=((x0+x1)/432-.5)*w,z=((y0+y1)/266-.5)*d,bw=(x1-x0)/216*w,bd=(y1-y0)/133*d,H=h*hh;
        const top=face("roof",[x0/216,y0/133,x1/216,y1/133]);
        box(x,h,z,bw,H,bd,[wall,wall,wall,wall,top]);
        box(x,h+H-S*.012,z,bw+S*.012,S*.012,bd+S*.012,uniform(top));
        if(hh>.045) for(let i=0;i<3;i++)box(x,h+H*(.2+i*.23),z+bd*.5+S*.005,bw*.68,H*.10,S*.012,uniform(metal));
      }
      for(const [x,z] of [[w*.34,-d*.31],[-w*.26,d*.28]]){
        const r=S*.018;round(x,h,z,r,r,h*.063,metal);round(x,h+h*.063,z,r*1.5,r*1.2,h*.009,metal);
      }
      box(w*.06,h+S*.012,d*.24,w*.13,S*.025,S*.025,uniform(metal));
      box(w*.12,h+S*.012,d*.32,S*.025,S*.025,d*.18,uniform(metal));
      // Actual ladder, wall brackets, split decks and guard rails; no painted duplicate.
      const back=-D,x=w*(.5-.852),ladW=w*.048,gap=d*.036,pd=d*.095,rail=S*.012,outer=back-gap;
      for(const off of [-ladW/2,ladW/2])box(x+off,h*.018,outer,rail,h*1.015,rail,uniform(metal));
      for(let i=1;i<=29;i++)box(x,h*i/29,outer,ladW,rail*.75,rail,uniform(metal));
      for(let i=1;i<=7;i++)for(const off of [-ladW/2,ladW/2])box(x+off,h*i/8,back-gap/2,rail,rail,gap,uniform(metal));
      for(const y of [h*.54,h*.76]){
        const pw=w*.185,z=back-pd/2,deck=face("left",[.09,.19,.33,.23]),rh=h*.095;
        for(const side of [-1,1])box(x+side*pw*.28,y,z,pw*.43,rail*1.4,pd,uniform(deck));
        box(x,y,back-pd*.87,pw,rail*1.4,pd*.25,uniform(deck));
        for(const dx of [-pw/2,pw/2]){
          for(const zz of [back-pd*.5,back-pd])box(x+dx,y,zz,rail,rh,rail,uniform(metal));
          box(x+dx,y+rh,z,rail,rail,pd,uniform(metal));
          box(x+dx*.7,y-rh*.38,back-gap*.5,rail,rh*.38,gap,uniform(metal));
        }
        box(x,y+rh,back-pd,pw,rail,rail,uniform(metal));
        box(x,y+rh*.5,back-pd,pw,rail*.75,rail*.75,uniform(metal));
        for(let k=1;k<7;k++)box(x-pw/2+k*pw/7,y,back-pd,rail*.65,rh,rail*.65,uniform(metal));
      }
    }
  }
  return {position,uv,color,maxY:position.reduce((n,v,i)=>i%3===1?Math.max(n,v):n,0)};
}

async function loadArchitecture(T,progress=()=>{}){
  const url=p=>new URL("../../assets/game/architecture/"+p,import.meta.url).href;
  let manifest;
  try{const r=await fetch(url("manifest.json"));if(!r.ok)throw Error(r.status);manifest=await r.json();}catch(e){console.warn("Architecture manifest unavailable, keeping POI sprites",e);return new Map();}
  const result=new Map();
  await Promise.all(Object.keys(TYPES).map(async id=>{
    try{
      const entry=manifest.buildings.find(b=>b.building_id===id);
      if(!entry)throw Error("missing manifest entry");
      const images=await Promise.all(FACES.map(async f=>{
        const [w,h]=entry.faces[f];
        const im=await loadImage(url(id+"/"+f+".png"),{label:"architecture",w,h});
        if(im.missing||im.naturalWidth!==w||im.naturalHeight!==h)throw Error(f+" missing or dimensions changed");
        return im;
      }));
      // One atlas per building type; one draw call per placed building.
      const cellW=Math.max(...images.map(im=>im.naturalWidth))+4,cellH=Math.max(...images.map(im=>im.naturalHeight))+4;
      const canvas=document.createElement("canvas");canvas.width=cellW*3;canvas.height=cellH*2;
      const ctx=canvas.getContext("2d");ctx.imageSmoothingEnabled=false;
      const slots={};
      FACES.forEach((f,i)=>{const im=images[i],x=i%3*cellW+2,y=Math.floor(i/3)*cellH+2,w=im.naturalWidth,h=im.naturalHeight;ctx.drawImage(im,x,y);slots[f]={x,y,w,h};});
      const map=new T.CanvasTexture(canvas);map.magFilter=T.NearestFilter;map.minFilter=T.NearestFilter;map.generateMipmaps=false;
      result.set(id,{map,uv:(f,u,v)=>{const s=slots[f];return [(s.x+.5+u*(s.w-1))/canvas.width,1-(s.y+.5+v*(s.h-1))/canvas.height];}});
      progress(id);
    }catch(e){console.warn("Keeping legacy art for "+id,e);}
  }));
  return result;
}

function createModularBuilding(T,atlas,id,{w,h,d,yaw=0}){
  const set=atlas.get(id);if(!set)return null;
  const data=buildArchitectureGeometry(id,w,h,d,set.uv),geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(data.position,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(data.uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(data.color,3));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const material=new T.MeshBasicMaterial({map:set.map,vertexColors:true,alphaTest:.4,transparent:false,depthWrite:true,fog:true,side:T.DoubleSide});
  const mesh=new T.Mesh(geometry,material);mesh.rotation.y=yaw;
  mesh.userData.architecture=id;mesh.userData.meshHeight=data.maxY;
  return mesh;
}

export { TYPES, selectArchitecture, fitArchitecture, buildArchitectureGeometry, loadArchitecture, createModularBuilding };
