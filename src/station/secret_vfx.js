// Private encounter visual feedback. The damaging footprint is derived from
// the SAME locked attack geometry as combat. No camera/UI tint or shared world
// state is modified. The clear boundary and sustained fill survive calm mode.
import {phaseOneContactPose,SECRET_BOSS_SCALE} from './secret_boss_fsm.js';
import {createSecretFootDisturbance} from './secret_foot_disturbance.js';
const TAU=2*Math.PI, STEPS=84;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const p=(x,z)=>[x,z];
const at=(x,z,r,a)=>p(x+Math.sin(a)*r,z+Math.cos(a)*r);
const tri=(a,b,c)=>[a,b,c];
const good=(...v)=>v.every(Number.isFinite);

// Shape-independent, pure triangulations. Angles are measured from +z as in
// the boss simulation. Width is HALF width, and line caps are rectangular,
// not rounded. Every sector/ring boundary is sampled inward into the hit zone.
export function secretFootprint(a){
  if(!a||!good(a.x,a.z))return null;
  const triangles=[], perimeter=[];let loops=null;
  if(a.shape==='line'){
    if(!good(a.tx,a.tz,a.width)||a.width<=0)return null;
    const dx=a.tx-a.x,dz=a.tz-a.z,len=Math.hypot(dx,dz);if(len<1e-5)return null;
    const ux=dx/len,uz=dz/len,nx=-uz*a.width,nz=ux*a.width;
    const start=Math.max(0,a.laneStartPad||0),end=Math.max(0,a.laneEndPad||0);
    const sx=a.x-ux*start,sz=a.z-uz*start,tx=a.tx+ux*end,tz=a.tz+uz*end;
    const c=[p(sx+nx,sz+nz),p(tx+nx,tz+nz),p(tx-nx,tz-nz),p(sx-nx,sz-nz)];
    perimeter.push(...c);triangles.push(tri(c[0],c[1],c[2]),tri(c[0],c[2],c[3]));
  }else if(a.shape==='circle'||a.shape==='sector'||a.shape==='ring'||a.shape==='wave'){
    if(!good(a.radius)||a.radius<=0)return null;
    const wave=a.shape==='wave',isCircle=a.shape==='circle',isRing=a.shape==='ring'||wave,h=a.halfAngle;
    const x=a.shape==='circle'?a.tx:a.x,z=a.shape==='circle'?a.tz:a.z,r=a.radius+(wave?(a.waveHalfWidth??.45)+.4:0);
    if(!good(x,z)||(!isCircle&&!wave&&(!good(h)||h<=0||h>=Math.PI)))return null;
    const start=isCircle||wave?0:isRing?a.gap+h:a.angle-h;
    const span=isCircle||wave?TAU:isRing?TAU-2*h:2*h;
    if(!good(start,span)||span<=0)return null;
    const inner=wave?Math.max(0,a.inner-(a.waveHalfWidth??.45)-.4):isRing?a.inner:0;if(!good(inner)||inner<0||inner>=r)return null;
    const n=Math.max(3,Math.ceil(STEPS*span/TAU));
    const outer=Array.from({length:n+1},(_,i)=>at(x,z,r,start+span*i/n));
    // Ring's inner polygon is circumscribed, so it doesn't put the warm
    // hazard fill in the safe inner disk. Maximum deviation < .1%.
    const innerR=isRing?inner/Math.cos(span/(2*n)):0;
    const innerPoints=isRing?Array.from({length:n+1},(_,i)=>at(x,z,innerR,start+span*i/n)):[];
    for(let i=0;i<n;i++){
      if(isRing){
        triangles.push(tri(innerPoints[i],outer[i],outer[i+1]),tri(innerPoints[i],outer[i+1],innerPoints[i+1]));
      }else triangles.push(tri(p(x,z),outer[i],outer[i+1]));
    }
    if(isCircle){perimeter.push(...outer.slice(0,-1));}
    else if(isRing){if(wave)loops=[outer.slice(0,-1),innerPoints.slice(0,-1).reverse()];perimeter.push(...outer,...innerPoints.reverse());}
    else {perimeter.push(p(x,z),...outer);}
  }else return null;
  return {triangles,perimeter,loops};
}

function edgeTriangles(poly,width=.09){
  let area=0;for(let i=0;i<poly.length;i++){let j=(i+1)%poly.length;area+=poly[i][0]*poly[j][1]-poly[j][0]*poly[i][1];}
  const side=Math.sign(area)||1, out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
    if(l<1e-6)continue;
    const shift=p(-dz*side/l*width,dx*side/l*width);
    const ai=p(a[0]+shift[0],a[1]+shift[1]),bi=p(b[0]+shift[0],b[1]+shift[1]);
    out.push(tri(a,b,bi),tri(a,bi,ai));
  }
  return out;
}

// The arena's visible floor is a regular, indexed triangular height mesh.
// Read that mesh (rather than the analytic height function) so even abrupt
// terrain changes at the path/pool edges cannot bury a warning triangle.
export function secretTerrainGrid(ground){
  const a=ground?.geometry?.attributes?.position;
  if(!a||a.count<4)return null;
  const z0=a.getZ(0),x0=a.getX(0);let stride=1;
  while(stride<a.count&&Math.abs(a.getZ(stride)-z0)<1e-5)stride++;
  if(stride<2||stride>=a.count||a.count%stride)return null;
  const rows=a.count/stride-1,cols=stride-1,dx=(a.getX(cols)-x0)/cols,dz=(a.getZ(rows*stride)-z0)/rows;
  if(dx<=0||dz<=0)return null;
  ground.updateWorldMatrix(true,false);
  const m=ground.matrixWorld.elements;
  // The native mesh has translation only. Fallback if another arena uses
  // an unstructured or transformed floor instead of guessing its topology.
  if([0,5,10].some(i=>Math.abs(m[i]-1)>1e-5)||[1,2,4,6,8,9].some(i=>Math.abs(m[i])>1e-5))return null;
  const xmin=x0+m[12],zmin=z0+m[14],xmax=xmin+cols*dx,zmax=zmin+rows*dz;
  const px=i=>xmin+i*dx,pz=j=>zmin+j*dz,py=(i,j)=>a.getY(j*stride+i)+m[13];
  const cell=(x,z)=>[clamp(Math.floor((x-xmin)/dx),0,cols-1),clamp(Math.floor((z-zmin)/dz),0,rows-1)];
  function height(x,z){
    const [i,j]=cell(x,z),u=clamp((x-px(i))/dx),v=clamp((z-pz(j))/dz);
    const h00=py(i,j),h10=py(i+1,j),h01=py(i,j+1),h11=py(i+1,j+1);
    return u+v<=1?h00+(h10-h00)*u+(h01-h00)*v:h11+(h01-h11)*(1-u)+(h10-h11)*(1-v);
  }
  return {xmin,zmin,xmax,zmax,rows,cols,dx,dz,px,pz,py,cell,height};
}

// Sutherland-Hodgman half-plane clip in X/Z. Every output vertex remains
// in the original attack polygon: no enlarged or misleading hazard zones.
function clipPolygon(poly,f){
  const out=[];if(!poly.length)return out;
  let a=poly[poly.length-1],fa=f(a);
  for(const b of poly){
    const fb=f(b),insideA=fa>=0,insideB=fb>=0;
    if(insideA!==insideB){const t=fa/(fa-fb);out.push(p(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t));}
    if(insideB)out.push(b);a=b;fa=fb;
  }
  return out;
}
const triArea=(a,b,c)=>Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
function triangulate(poly,emit){
  for(let i=1;i<poly.length-1;i++)if(triArea(poly[0],poly[i],poly[i+1])>1e-8)emit([poly[0],poly[i],poly[i+1]]);
}
function splitTriangle(t,emit,max=.45){
  const len=t.map((a,i)=>Math.hypot(a[0]-t[(i+1)%3][0],a[1]-t[(i+1)%3][1]));
  const n=len.indexOf(Math.max(...len));if(len[n]<=max){emit(t);return;}
  const a=t[n],b=t[(n+1)%3],c=t[(n+2)%3],mid=p((a[0]+b[0])/2,(a[1]+b[1])/2);
  splitTriangle([a,mid,c],emit,max);splitTriangle([mid,b,c],emit,max);
}
export function conformSecretTriangles(triangles,grid,emit){
  if(!grid){for(const t of triangles)splitTriangle(t,emit);return;}
  for(const tri of triangles){
    const [i0,j0]=grid.cell(Math.min(...tri.map(p=>p[0])),Math.min(...tri.map(p=>p[1]))),[i1,j1]=grid.cell(Math.max(...tri.map(p=>p[0])),Math.max(...tri.map(p=>p[1])));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const x=grid.px(i),z=grid.pz(j),xb=grid.px(i+1),zb=grid.pz(j+1);
      let poly=clipPolygon(tri,q=>q[0]-x);poly=clipPolygon(poly,q=>xb-q[0]);poly=clipPolygon(poly,q=>q[1]-z);poly=clipPolygon(poly,q=>zb-q[1]);
      if(poly.length<3)continue;
      const diag=q=>1-(q[0]-x)/grid.dx-(q[1]-z)/grid.dz;
      triangulate(clipPolygon(poly,diag),emit);triangulate(clipPolygon(poly,q=>-diag(q)),emit);
    }
  }
}
// A line crosses vertical/horizontal grid boundaries and the cell diagonal;
// split at those exact crossings, not at arbitrary height samples.
function conformLine(a,b,grid,emit){
  const dx=b[0]-a[0],dz=b[1]-a[1],point=t=>p(a[0]+dx*t,a[1]+dz*t);
  if(!grid){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25));for(let i=0;i<n;i++)emit(point(i/n),point((i+1)/n));return;}
  const cuts=[0,1];
  for(const [start,d,min,step] of [[a[0],dx,grid.xmin,grid.dx],[a[1],dz,grid.zmin,grid.dz]]){
    if(Math.abs(d)<1e-9)continue;
    for(let n=Math.ceil((Math.min(start,start+d)-min)/step);n<=(Math.max(start,start+d)-min)/step;n++){
      const t=(min+n*step-start)/d;if(t>1e-8&&t<1-1e-8)cuts.push(t);
    }
  }
  cuts.sort((a,b)=>a-b);
  for(let k=1;k<cuts.length;k++){
    const t0=cuts[k-1],t1=cuts[k];if(t1-t0<1e-9)continue;
    const [i,j]=grid.cell(...point((t0+t1)/2)),diag=t=>{const q=point(t);return 1-(q[0]-grid.px(i))/grid.dx-(q[1]-grid.pz(j))/grid.dz;};
    const d0=diag(t0),d1=diag(t1);
    if(d0*d1<0){const t=t0+(t1-t0)*d0/(d0-d1);emit(point(t0),point(t));emit(point(t),point(t1));}
    else emit(point(t0),point(t1));
  }
}

// Deliberately insubstantial, projected shape. The silhouette is a small
// native pixel cluster drawing, not a second expensive articulated model.
// No contact shadow, no damage and no ground highlight accompanies it.
function makeDecoyTexture(T){
  const w=56,h=78,data=new Uint8Array(w*h*4);
  const shapes=[
    [[28,3],[32,7],[31,15],[36,18],[38,26],[34,39],[34,49],[29,55],[23,48],[21,34],[20,24],[23,17],[25,15],[23,8]],
    [[23,19],[16,17],[10,23],[5,39],[3,51],[7,67],[9,65],[9,50],[13,41],[18,31],[24,27]],
    [[34,18],[43,20],[49,29],[52,49],[52,62],[48,70],[45,67],[45,48],[41,38],[35,28]],
    [[23,44],[29,53],[25,64],[21,73],[12,75],[11,71],[18,64],[18,54]],
    [[30,49],[35,44],[41,56],[40,68],[46,73],[44,76],[34,74],[31,65]],
    [[24,13],[18,11],[17,17],[19,21],[25,22],[30,19],[34,20],[39,18],[39,12],[35,10],[31,15]]
  ];
  function inside(x,y,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;
  }return hit;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(!shapes.some(poly=>inside(x+.5,y+.5,poly)))continue;
    // Keep the central shape readable without pixel-perfect clone deception.
    const edge=!shapes.some(poly=>inside(x+1.5,y+.5,poly))||!shapes.some(poly=>inside(x-.5,y+.5,poly));
    const idx=((h-1-y)*w+x)*4,streak=(x*13+y*7)%11===1;
    data.set(edge?[155,114,120,140]:streak?[94,72,86,80]:[77,56,73,190],idx);
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat);tex.colorSpace=T.SRGBColorSpace;
  tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true;return tex;
}

export function createSecretVfx({T,sc,arena,sfx=()=>{}}){
  const fx=new T.Group();fx.name='local encounter feedback';fx.visible=false;sc.add(fx);
  const grid=secretTerrainGrid(arena.ground);
  const elevation=(x,z)=>{const y=arena.groundRevision!==undefined?arena.elev?.(x,z):(grid?.height(x,z)??arena.elev?.(x,z));return Number.isFinite(y)?y:0;};
  // Translucent pools sit above their bed. Preserve a visible outline even
  // when a committed footprint extends beyond the dry walking boundary.
  const water=arena._debug?.pools?.[0];
  const waterY=water?water.getWorldPosition(new T.Vector3()).y:-Infinity;
  const warningY=(x,z)=>Math.max(elevation(x,z),waterY);
  const mat=(color,opacity)=>new T.MeshBasicMaterial({color,opacity,transparent:true,side:T.DoubleSide,depthTest:true,depthWrite:false,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
  const groundFill=new T.Mesh(new T.BufferGeometry(),mat(0xb7593d,.20));
  const groundEdge=new T.Mesh(new T.BufferGeometry(),mat(0xffdd98,.91));
  groundFill.name='committed attack footprint';groundEdge.name='attack boundary';
  groundFill.renderOrder=15;groundEdge.renderOrder=16;
  const outlineLine=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xfff4bc,opacity:.9,transparent:true,depthWrite:false,fog:false,toneMapped:false}));
  outlineLine.name='high contrast contour';outlineLine.renderOrder=17;
  fx.add(groundFill,groundEdge,outlineLine);
  const hideGround=()=>{groundFill.visible=groundEdge.visible=outlineLine.visible=false;};
  hideGround();
  let previousKey='', validFootprint=false,lastGroundRevision=arena.groundRevision??0;
  function makeTriangles(mesh,triangles,lift){
    const verts=[];
    conformSecretTriangles(triangles,grid,tr=>{for(const [x,z] of tr)verts.push(x,warningY(x,z)+lift,z);});
    mesh.geometry.dispose();mesh.geometry=new T.BufferGeometry();mesh.geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));mesh.geometry.computeBoundingSphere();
  }
  function makeLines(polys){
    const v=[];for(const poly of polys)for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];conformLine(a,b,grid,(a,b)=>{for(const [x,z] of [a,b])v.push(x,warningY(x,z)+.10,z);});}
    outlineLine.geometry.dispose();outlineLine.geometry=new T.BufferGeometry();outlineLine.geometry.setAttribute('position',new T.Float32BufferAttribute(v,3));outlineLine.geometry.computeBoundingSphere();
  }
  function ground(a,{progress,active,calm,safe}){
    const key=JSON.stringify([a.shape,a.x,a.z,a.tx,a.tz,a.radius,a.inner,a.width,a.angle,a.gap,a.halfAngle,a.laneStartPad,a.laneEndPad,a.waveHalfWidth,arena.groundRevision??0,safe]);
    if(previousKey!==key){
      previousKey=key;const f=secretFootprint(a);validFootprint=!!f;if(!f){hideGround();return;}
      makeTriangles(groundFill,f.triangles,.055);
      const loops=f.loops||[f.perimeter];
      makeTriangles(groundEdge,loops.flatMap(p=>edgeTriangles(p)),.075);
      makeLines(loops);
    }
    if(!validFootprint){hideGround();return;}
    groundFill.visible=groundEdge.visible=outlineLine.visible=true;
    // Landing is explicitly non-damaging and neutral: not the warm danger
    // hue. Real ground zones remain high-contrast even in crimson lighting.
    groundFill.material.color.setHex(safe?0x626d76:active?0xb63f32:0x8e443f);
    groundEdge.material.color.setHex(safe?0xc6d5d7:0xf2c4ad);
    outlineLine.material.color.setHex(safe?0xe0f4f2:0xfde0cb);
    groundFill.material.opacity=safe?.12:calm?.26:active?.18:.055+.10*clamp(progress);
    groundEdge.material.opacity=safe?.59:.90;
    outlineLine.material.opacity=safe?.62:.95;
  }

  // Active contact follows the shared combat shape instead of the warning envelope.
  const ACTIVE_VERTS=144*24,activePos=new Float32Array(ACTIVE_VERTS*3),activeCol=new Float32Array(ACTIVE_VERTS*4);
  const activeGeo=new T.BufferGeometry();
  activeGeo.setAttribute('position',new T.BufferAttribute(activePos,3).setUsage(T.DynamicDrawUsage));
  activeGeo.setAttribute('color',new T.BufferAttribute(activeCol,4).setUsage(T.DynamicDrawUsage));activeGeo.setDrawRange(0,0);
  const activeBand=new T.Mesh(activeGeo,mat(0xffffff,.48));activeBand.material.vertexColors=true;
  activeBand.name='physical moving contact front';activeBand.renderOrder=18;activeBand.frustumCulled=false;activeBand.visible=false;fx.add(activeBand);
  // Clip swept ground fronts to the real dry playable disk, retaining the
  // exact collision radius and crest rather than shrinking the wave itself.
  // Quads crossing the edge interpolate their vertex color/height attributes.
  function clippedWaveQuad(quad,emit){
    const C=arena.center,R=Number.isFinite(arena.radius)?arena.radius-.08:Infinity;
    if(!C||!Number.isFinite(R)){emit(quad);return;}
    if(quad.every(q=>Math.hypot(q[0]-C.x,q[1]-C.z)<=R-.04)){emit(quad);return;}
    let poly=quad;
    const apothem=R*Math.cos(Math.PI/64);
    for(let i=0;i<64&&poly.length;i++){
      const a=(i+.5)*TAU/64,cs=Math.cos(a),sn=Math.sin(a);
      const f=q=>apothem-(q[0]-C.x)*cs-(q[1]-C.z)*sn;
      const out=[];let last=poly.at(-1),fl=f(last);
      for(const q of poly){const fq=f(q);if((fl>=0)!==(fq>=0)){const t=fl/(fl-fq);out.push(last.map((n,j)=>n+(q[j]-n)*t));}if(fq>=0)out.push(q);last=q;fl=fq;}
      poly=out;
    }
    if(poly.length>=3)emit(poly);
  }
  function stepContactBand(state,calm,contrast=false){
    activeBand.visible=false;activeGeo.setDrawRange(0,0);
    if(state.stage!=='combat'||state.mode!=='active'||!state.attack)return;
    const a=state.attack,c=phaseOneContactPose(a,clamp(state.progress||0));if(!c)return;
    let n=0;
    const point=(x,z,shade=1,alpha=.76,lift=.115)=>{if(n<ACTIVE_VERTS){activePos.set([x,elevation(x,z)+lift,z],n*3);activeCol.set([.78*shade,.51*shade,.34*shade,alpha],n*4);n++;}};
    const quad=(a,b,c,d)=>{for(const q of [a,b,c,a,c,d])point(...q);};
    const ring=c.wave;
    if(ring){
      const lo=Math.max(0,ring.inner??ring.radius-ring.halfWidth),hi=ring.outer??ring.radius+ring.halfWidth;
      for(let i=0;i<72;i++){
        const span=ring.gapHalfAngle?TAU-2*ring.gapHalfAngle:TAU,start=ring.gapHalfAngle?(ring.gap??0)+ring.gapHalfAngle:0;
        const q=start+i*span/72,q2=start+(i+1)*span/72,r=ring.radius;
        const edge=(rad,t)=>[...at(c.root.x,c.root.z,rad,t),.52,calm?.48:.17,.075];
        const crest=t=>{const jitter=.5+.5*Math.sin(t*17+state.progress*3.2)*Math.cos(t*9+1.7);return [...at(c.root.x,c.root.z,r,t),calm?1.2:.80+jitter*.57,calm?.98:.80,.10+(calm?0:jitter*.19)];};
        const emit=poly=>{for(let j=1;j<poly.length-1;j++)for(const v of [poly[0],poly[j],poly[j+1]])point(...v);};
        clippedWaveQuad([edge(lo,q),crest(q),crest(q2),edge(lo,q2)],emit);clippedWaveQuad([crest(q),edge(hi,q),edge(hi,q2),crest(q2)],emit);
      }
    }else{
      if(!contrast)return;
      const yaw=a.angle??0,cs=Math.cos(yaw),sn=Math.sin(yaw),root=c.root,k=c.scale??1;
      const world=q=>[root.x+k*(q.x*cs+q.z*sn),root.z+k*(-q.x*sn+q.z*cs)];
      const capsule=(from,to,r)=>{
        const p=world(from),q=world(to),v=Math.atan2(q[0]-p[0],q[1]-p[1]);
        const f=(o,t)=>[o[0]+Math.sin(t)*r,o[1]+Math.cos(t)*r];
        quad(f(p,v+Math.PI/2),f(q,v+Math.PI/2),f(q,v-Math.PI/2),f(p,v-Math.PI/2));
        for(let i=0;i<8;i++){let t=v+Math.PI/2+i*Math.PI/8,t2=t+Math.PI/8;point(...p);point(...f(p,t));point(...f(p,t2));t=v-Math.PI/2+i*Math.PI/8;t2=t+Math.PI/8;point(...q);point(...f(q,t));point(...f(q,t2));}
      };
      for(const arm of c.arms||[])capsule(arm.elbow,arm.wrist,arm.radius*k);
      if(c.torso)capsule(c.torso.from,c.torso.to,c.torso.radius*k);
    }
    if(n){activeGeo.attributes.position.needsUpdate=true;activeGeo.attributes.color.needsUpdate=true;activeGeo.setDrawRange(0,n);activeBand.visible=true;activeBand.material.opacity=calm?.85:.78;}
  }

  // A narrow momentum afterimage follows the committed limb and charge
  // exactly; the terrain contour remains the only danger indicator. Allocate
  // once, use clipped geometry in the true attack footprint, never giant
  // orange disks or an unrelated circular pulse for a claw sweep.
  const arcPos=new Float32Array(12*6*3),arcGeo=new T.BufferGeometry();
  arcGeo.setAttribute('position',new T.BufferAttribute(arcPos,3).setUsage(T.DynamicDrawUsage));arcGeo.setDrawRange(0,0);
  const ribbon=new T.Mesh(arcGeo,new T.MeshBasicMaterial({color:0xc7a996,opacity:.32,transparent:true,side:T.DoubleSide,depthWrite:false,fog:true,toneMapped:true}));
  ribbon.name='committed limb motion trail';ribbon.renderOrder=11;ribbon.visible=false;ribbon.frustumCulled=false;fx.add(ribbon);
  function stepRibbon(state,calm){
    ribbon.visible=false;arcGeo.setDrawRange(0,0);
    if(calm||state.stage!=='combat'||state.mode!=='active'||!state.attack||state.attack.physical)return;
    const a=state.attack,t=clamp(state.progress||0),ease=q=>q*q*(3-2*q),head=ease(t),tail=ease(clamp(t-.34));
    let n=0;
    const push=(x,z,y)=>{if(n<arcPos.length/3)arcPos.set([x,warningY(x,z)+y,z],n++*3);};
    const quad=(a,b,c,d)=>{for(const q of [a,b,c,a,c,d])push(...q);};
    if(a.shape==='sector'){
      const side=a.side===-1?-1:1,from=a.angle+side*a.halfAngle,to=a.angle-side*a.halfAngle;
      const r=a.radius-.34,width=.36,atArc=(q,rad)=>[a.x+Math.sin(from+(to-from)*q)*rad,a.z+Math.cos(from+(to-from)*q)*rad,2.15-1.28*q];
      for(let i=0;i<12;i++){
        const q=tail+(head-tail)*i/12,q2=tail+(head-tail)*(i+1)/12;
        quad(atArc(q,r-width),atArc(q,r),atArc(q2,r),atArc(q2,r-width));
      }
    }else if(a.shape==='line'){
      const len=Math.hypot(a.tx-a.x,a.tz-a.z);if(len<.1)return;
      const dx=(a.tx-a.x)/len,dz=(a.tz-a.z)/len;
      // Twin thin wakes leave the moving limbs legible, inside lane bounds.
      for(const sign of [-1,1]){
        const w=a.width*.46*sign,width=.12,atLane=(q,side)=>[a.x+dx*len*q-dz*(w+side),a.z+dz*len*q+dx*(w+side),.65];
        quad(atLane(tail,-width),atLane(tail,width),atLane(head,width),atLane(head,-width));
      }
    }else return;
    ribbon.visible=n>0;ribbon.material.opacity=.34*Math.sin(Math.PI*clamp(t*.87+.065));arcGeo.setDrawRange(0,n);arcGeo.attributes.position.needsUpdate=true;
  }

  // A single soft, local AO/contact patch distinguishes the real articulated
  // body from the weightless projections. It is not a directional caster,
  // never follows decoys, and fades/softens while the body leaves the ground.
  const sd=32,shadowData=new Uint8Array(sd*sd*4);
  for(let j=0;j<sd;j++)for(let i=0;i<sd;i++){
    const r=Math.hypot((i+.5)/sd*2-1,(j+.5)/sd*2-1),v=clamp(1-r);
    const n=(j*sd+i)*4;shadowData.set([28,19,18,Math.round(255*v*v*(3-2*v))],n);
  }
  const shadowTex=new T.DataTexture(shadowData,sd,sd,T.RGBAFormat);
  shadowTex.colorSpace=T.SRGBColorSpace;shadowTex.magFilter=shadowTex.minFilter=T.LinearFilter;shadowTex.generateMipmaps=false;shadowTex.needsUpdate=true;
  const MAX_SHADOW_VERTS=12*12*6,sp=new Float32Array(MAX_SHADOW_VERTS*3),su=new Float32Array(MAX_SHADOW_VERTS*2);
  const shadowGeo=new T.BufferGeometry();shadowGeo.setAttribute('position',new T.BufferAttribute(sp,3).setUsage(T.DynamicDrawUsage));shadowGeo.setAttribute('uv',new T.BufferAttribute(su,2).setUsage(T.DynamicDrawUsage));shadowGeo.setDrawRange(0,0);
  const shadow=new T.Mesh(shadowGeo,new T.MeshBasicMaterial({map:shadowTex,opacity:.63,transparent:true,side:T.DoubleSide,depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  shadow.name='real body contact';shadow.renderOrder=10;shadow.frustumCulled=false;shadow.visible=false;fx.add(shadow);
  let shadowKey='';
  function stepShadow(state,directionalStrength=0){
    shadow.visible=state.visible===true&&good(state.x,state.z)&&state.stage!=='defeated';
    if(!shadow.visible)return;
    const y=Math.max(0,Number.isFinite(state.y)?state.y:0),yaw=Number.isFinite(state.faceAngle)?state.faceAngle:0;
    const wide=(state.phase===3?1.36:1.58)*SECRET_BOSS_SCALE+clamp(y*.045,0,.55),deep=(state.phase===3?1.0:1.2)*SECRET_BOSS_SCALE+clamp(y*.04,0,.50);
    shadow.material.opacity=.66*(1-.28*clamp(directionalStrength))*Math.exp(-y*.40)*(state.stage==='victory'?1-.65*clamp(state.progress||0):1);
    const key=[state.x,state.z,y,yaw,wide,deep].join(':');if(shadowKey===key)return;shadowKey=key;
    const x=state.x,z=state.z,c=Math.cos(yaw),s=Math.sin(yaw),r=Math.max(wide,deep);
    let n=0;
    function push(xw,zw){
      if(n>=MAX_SHADOW_VERTS)return;
      const ox=xw-x,oz=zw-z,yp=elevation(xw,zw);
      sp.set([xw,Math.max(yp,waterY)+.027,zw],3*n);
      // The transparent border clamps away any overlap with surrounding
      // terrain cells; the true ellipse is rotated with the actor.
      su.set([.5+(ox*c-oz*s)/(2*wide),.5+(ox*s+oz*c)/(2*deep)],2*n++);
    }
    function quad(x0,z0,x1,z1){push(x0,z0);push(x0,z1);push(x1,z0);push(x1,z0);push(x0,z1);push(x1,z1);}
    if(grid){
      const [i0,j0]=grid.cell(x-r,z-r),[i1,j1]=grid.cell(x+r,z+r);
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)quad(grid.px(i),grid.pz(j),grid.px(i+1),grid.pz(j+1));
    }else for(let j=0;j<8;j++)for(let i=0;i<8;i++)quad(x-r+2*r*i/8,z-r+2*r*j/8,x-r+2*r*(i+1)/8,z-r+2*r*(j+1)/8);
    shadowGeo.setDrawRange(0,n);shadowGeo.attributes.position.needsUpdate=true;shadowGeo.attributes.uv.needsUpdate=true;
  }

  // Pooled physical fragments: dust, mineral grit, small drifting tissue
  // flakes. One instanced draw, no screen-space overlay or GPU allocator churn.
  const MAX=64, fragments=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffffff,fog:true,toneMapped:true}),MAX);
  fragments.name='airborne grit and membrane flecks';fragments.frustumCulled=false;fragments.count=0;fx.add(fragments);
  const particles=Array.from({length:MAX},()=>({left:0}));let cursor=0, seed=0x72a85d4c;
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const temp=new T.Object3D(),tempColor=new T.Color();
  function burst(x,z,n,force,kind='dust',baseY=0){
    for(let i=0;i<n;i++){
      const part=particles[cursor++%MAX], a=rnd()*TAU,speed=force*(.3+rnd()*.7),r=.18+rnd()*.72;
      const q=kind==='membrane',wet=kind==='pond',grit=i%3===0;
      part.x=x+Math.sin(a)*r;part.z=z+Math.cos(a)*r;
      part.floor=elevation(part.x,part.z);part.y=(wet?Math.max(part.floor,waterY):part.floor)+baseY+.12+rnd()*.32;part.wet=wet;
      part.vx=Math.sin(a)*speed;part.vz=Math.cos(a)*speed;part.vy=wet?1.3+rnd()*5.2:q?.35+rnd()*1.35:grit?.6+rnd()*2.7:.22+rnd()*.68;
      part.life=part.left=wet?.58+rnd()*.62:q?.72+rnd()*.65:grit?.43+rnd()*.32:.38+rnd()*.37;
      part.size=wet?.065+rnd()*.13:q?.10+rnd()*.18:grit?.08+rnd()*.10:.11+rnd()*.23;
      part.gravity=wet?8.8:q?-.45:grit?7.0:1.9;
      part.color=wet?[0x42131e,0x632123,0x803438][i%3]:q?(i%2?0xcc9580:0x813c38):grit?[0x615548,0x796452,0x51443a][i%3]:[0x756456,0x9b8671,0x5c4d42][i%3];
      part.angle=rnd()*TAU;part.spin=(rnd()-.5)*4;
      part.squash=wet?1.7:q?.25:grit?.68:.48;
    }
  }
  function stepParticles(dt,calm){
    let n=0;
    for(const q of particles){if(q.left<=0)continue;q.left-=dt;if(q.left<=0)continue;
      const t=clamp(q.left/q.life),motion=calm?.45:1;
      q.x+=q.vx*dt*motion;q.z+=q.vz*dt*motion;q.y+=q.vy*dt*motion;q.vy-=q.gravity*dt;
      q.angle+=q.spin*dt*motion;if(q.y<(q.wet?Math.max(elevation(q.x,q.z),waterY):elevation(q.x,q.z))+.075){q.left=0;continue;}
      temp.position.set(q.x,q.y,q.z);const sz=q.size*(.35+.65*t);temp.scale.set(sz,sz*q.squash,sz*.66);temp.rotation.set(q.angle*.4,q.angle,0);temp.updateMatrix();
      fragments.setMatrixAt(n,temp.matrix);tempColor.setHex(q.color);fragments.setColorAt(n++,tempColor);
    }
    fragments.count=n;if(n){fragments.instanceMatrix.needsUpdate=true;if(fragments.instanceColor)fragments.instanceColor.needsUpdate=true;}
  }

  const soil=createSecretFootDisturbance(T,{group:fx,arena,onPlant:({x,z,hand,calm})=>{
    if(!calm)burst(x,z,hand?4:2,hand?1.25:.85,'dust');
  }});
  // Gravity-driven bleeding is distinct from the airborne impact debris.
  // A sparse native-palette trickle leaves stationary pixel-cluster stains.
  // Both use fixed-size preallocated GPU buffers, not a new decal per drop.
  const BLOOD_DROPS=20,BLOOD_MARKS=28,MARK_VERTS=150;
  const bloodDrops=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffffff,fog:true,toneMapped:true}),BLOOD_DROPS);
  bloodDrops.name='falling blood droplets';bloodDrops.count=0;bloodDrops.frustumCulled=false;fx.add(bloodDrops);
  const drips=Array.from({length:BLOOD_DROPS},()=>({active:false}));
  const marks=Array.from({length:BLOOD_MARKS},()=>({count:0,pos:new Float32Array(MARK_VERTS*3),uv:new Float32Array(MARK_VERTS*2)}));
  const stainSize=32,stainData=new Uint8Array(stainSize*stainSize*4);
  // The same low-saturation burgundy palette as native Husk blood. Distorted
  // clustered pooling, with crisp texels and a transparent irregular edge.
  const bloodColors=[[40,12,19],[53,15,20],[82,26,28],[31,11,18]];
  let bloodSeed=0x61f0a38c,dripCursor=0,markCursor=0,sourceCursor=0,dripTimer=0;
  const bloodRnd=()=>{bloodSeed=(Math.imul(bloodSeed,1664525)+1013904223)>>>0;return bloodSeed/4294967296;};
  for(let z=0;z<stainSize;z++)for(let x=0;x<stainSize;x++){
    const ox=(x+.5-stainSize/2)/stainSize*2,oz=(z+.5-stainSize/2)/stainSize*2,a=Math.atan2(oz,ox);
    const r=Math.hypot(ox,oz),boundary=.69+.10*Math.cos(3*a+.6)+.08*Math.cos(7*a-.7);
    const coarse=((Math.floor(x/3)*43+Math.floor(z/3)*71)%17)/17;
    const edge=boundary-r,alpha=edge>0?Math.round((.7+coarse*.14)*235*clamp(edge*14)):0;
    // Only a handful of tiny, detached stains around the viscous core.
    const fleck=edge<0&&r<.94&&(x*71+z*47)%197===0?110:0;
    const c=bloodColors[Math.floor(coarse*4)];
    stainData.set([...c,alpha||fleck],(z*stainSize+x)*4);
  }
  const stainTex=new T.DataTexture(stainData,stainSize,stainSize,T.RGBAFormat);
  stainTex.colorSpace=T.SRGBColorSpace;stainTex.magFilter=stainTex.minFilter=T.NearestFilter;stainTex.generateMipmaps=false;stainTex.needsUpdate=true;
  const stainPos=new Float32Array(BLOOD_MARKS*MARK_VERTS*3),stainUV=new Float32Array(BLOOD_MARKS*MARK_VERTS*2),stainGeo=new T.BufferGeometry();
  stainGeo.setAttribute('position',new T.BufferAttribute(stainPos,3).setUsage(T.DynamicDrawUsage));
  stainGeo.setAttribute('uv',new T.BufferAttribute(stainUV,2).setUsage(T.DynamicDrawUsage));stainGeo.setDrawRange(0,0);
  const stains=new T.Mesh(stainGeo,new T.MeshBasicMaterial({map:stainTex,opacity:.84,transparent:true,side:T.DoubleSide,depthTest:true,depthWrite:false,fog:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  stains.name='grounded blood stains';stains.renderOrder=9;stains.frustumCulled=false;stains.visible=false;fx.add(stains);
  function rebuildStains(){
    let verts=0;
    for(const m of marks){
      if(!m.count)continue;
      for(let j=0;j<m.count;j++)m.pos[j*3+1]=elevation(m.pos[j*3],m.pos[j*3+2])+.027;
      stainPos.set(m.pos.subarray(0,m.count*3),verts*3);stainUV.set(m.uv.subarray(0,m.count*2),verts*2);verts+=m.count;
    }
    stains.visible=verts>0;stainGeo.setDrawRange(0,verts);stainGeo.attributes.position.needsUpdate=true;stainGeo.attributes.uv.needsUpdate=true;
  }
  function bloodMark(x,z,size){
    // Pools absorb falling blood; do not draw decals suspended on their water.
    if(elevation(x,z)<waterY+.025)return;
    const m=marks[markCursor++%BLOOD_MARKS],yaw=bloodRnd()*TAU,c=Math.cos(yaw),s=Math.sin(yaw);
    const radius=size*(1.05+bloodRnd()*.30),wide=radius,deep=radius*.76;
    m.count=0;
    function push(xw,zw){
      if(m.count>=MARK_VERTS)return;
      const ox=xw-x,oz=zw-z;
      m.pos.set([xw,elevation(xw,zw)+.027,zw],m.count*3);
      m.uv.set([.5+(ox*c-oz*s)/(2*wide),.5+(ox*s+oz*c)/(2*deep)],m.count*2);m.count++;
    }
    function quad(x0,z0,x1,z1){push(x0,z0);push(x0,z1);push(x1,z0);push(x1,z0);push(x0,z1);push(x1,z1);}
    if(grid){
      const [i0,j0]=grid.cell(x-radius,z-radius),[i1,j1]=grid.cell(x+radius,z+radius);
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)quad(grid.px(i),grid.pz(j),grid.px(i+1),grid.pz(j+1));
    }else{
      for(let j=0;j<3;j++)for(let i=0;i<3;i++)quad(x-radius+2*radius*i/3,z-radius+2*radius*j/3,x-radius+2*radius*(i+1)/3,z-radius+2*radius*(j+1)/3);
    }
    rebuildStains();
  }
  function emitBlood(state,sources){
    const q=drips[dripCursor++%BLOOD_DROPS],source=Array.isArray(sources)&&sources.length?sources[sourceCursor++%sources.length]:null;
    const sourceValid=source&&good(source.x,source.y,source.z)&&Math.hypot(source.x-state.x,source.z-state.z)<8.5&&source.y>elevation(source.x,source.z)+.10;
    if(sourceValid){
      q.x=source.x;q.y=source.y;q.z=source.z;
    }else{
      // A deterministic body-local fallback keeps headless/old rigs working.
      // It never consults the attack's shadow or decoy positions.
      const yaw=Number.isFinite(state.faceAngle)?state.faceAngle:0,side=sourceCursor++%2?1:-1;
      const x=state.x+side*(.35+bloodRnd()*.60)*Math.cos(yaw)+.2*Math.sin(yaw),z=state.z-side*(.35+bloodRnd()*.60)*Math.sin(yaw)+.2*Math.cos(yaw);
      q.x=x;q.z=z;q.y=elevation(state.x,state.z)+Math.max(0,state.y||0)+(state.phase===3?2.70:1.80)+bloodRnd()*.30;
    }
    q.vx=(bloodRnd()-.5)*.38;q.vz=(bloodRnd()-.5)*.38;q.vy=-.35-bloodRnd()*.75;
    q.size=.067+bloodRnd()*.055;q.color=[0x681b23,0x86282b,0x581019,0xa53b31][sourceCursor%4];q.life=2.8;q.active=true;
  }
  function stepBlood(state,dt,calm,sources){
    const bleeding=state.visible===true&&!state.defeated&&state.phase>=1&&good(state.x,state.z)&&['transition','combat'].includes(state.stage);
    if(bleeding){
      dripTimer-=dt;
      if(dripTimer<=0&&dt>0){
        emitBlood(state,sources);
        // Prefer discrete, countable falling droplets over a bright shower.
        dripTimer=(state.phase===3?(calm?.59:.31):(state.phase===1?(calm?2.1:1.45):(calm?1.8:1.25)))*(.80+bloodRnd()*.4);
      }
    }else dripTimer=0;
    let n=0;
    for(const q of drips){
      if(!q.active)continue;
      q.life-=dt;
      const px=q.x,py=q.y,pz=q.z;
      q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt-7.9*dt*dt;q.vy-=15.8*dt;
      if(q.y<=elevation(q.x,q.z)+.013){
        // Intersect the real terrain (including slopes) instead of the height
        // it had at the source. Subframe crossing avoids marks jumping ahead.
        let lo=0,hi=1;
        for(let i=0;i<6;i++){const f=(lo+hi)/2,x=px+(q.x-px)*f,z=pz+(q.z-pz)*f,y=py+(q.y-py)*f;if(y>elevation(x,z))lo=f;else hi=f;}
        bloodMark(px+(q.x-px)*hi,pz+(q.z-pz)*hi,.20+q.size*2.4);
        q.active=false;continue;
      }
      if(q.life<=0){q.active=false;continue;}
      temp.position.set(q.x,q.y,q.z);temp.scale.set(q.size,q.size*(1.25+Math.min(2.3,Math.abs(q.vy)*.12)),q.size*.78);
      temp.rotation.set(0,0,0);temp.updateMatrix();bloodDrops.setMatrixAt(n,temp.matrix);tempColor.setHex(q.color);bloodDrops.setColorAt(n++,tempColor);
    }
    bloodDrops.count=n;if(n){bloodDrops.instanceMatrix.needsUpdate=true;if(bloodDrops.instanceColor)bloodDrops.instanceColor.needsUpdate=true;}
  }
  function clearBlood(){drips.forEach(q=>q.active=false);marks.forEach(m=>m.count=0);bloodDrops.count=0;stainGeo.setDrawRange(0,0);stains.visible=false;dripTimer=dripCursor=markCursor=sourceCursor=0;bloodSeed=0x61f0a38c;}

  // Final-morph weather is wholly local to the encounter. Unlike the slow
  // bleeding above, these heavier streaks fall from the air across the arena.
  // They never change the outdoor weather controller, exposure or wetness.
  const RAIN_MAX=144,RAIN_SPLASH_MAX=40;
  const rain=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,fog:true,toneMapped:true}),RAIN_MAX);
  rain.name='phase-three blood rain';rain.count=0;rain.renderOrder=4;rain.frustumCulled=false;fx.add(rain);
  const rainSplashes=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,fog:true,toneMapped:true}),RAIN_SPLASH_MAX);
  rainSplashes.name='rain impact specks';rainSplashes.count=0;rainSplashes.renderOrder=5;rainSplashes.frustumCulled=false;fx.add(rainSplashes);
  const raining=Array.from({length:RAIN_MAX},()=>({active:false})),splashes=Array.from({length:RAIN_SPLASH_MAX},()=>({left:0}));
  let rainStrength=0,rainCarry=0,rainCursor=0,splashCursor=0,rainSeed=0x53d04429;
  const rainRnd=()=>{rainSeed=(Math.imul(rainSeed,1664525)+1013904223)>>>0;return rainSeed/4294967296;};
  function spawnRain(state){
    const center=state.center||arena.center||state,radius=clamp(Number.isFinite(state.radius)?state.radius:15,8,17);
    if(!good(center.x,center.z))return;
    const q=raining[rainCursor++%RAIN_MAX],a=rainRnd()*TAU,r=radius*Math.sqrt(rainRnd());
    q.x=center.x+Math.sin(a)*r;q.z=center.z+Math.cos(a)*r;
    q.y=elevation(q.x,q.z)+8.2+rainRnd()*3.8;
    q.vy=-(10+rainRnd()*5.8);q.vx=.55+rainRnd()*.35;q.vz=-.40-rainRnd()*.25;
    q.width=.045+rainRnd()*.055;q.len=.39+rainRnd()*.35;
    q.color=[0x661923,0x7e2229,0x9b3030,0x54131d][rainCursor%4];q.active=true;
  }
  function rainImpact(x,y,z,calm){
    // Only an occasional, short-lived pixel splash. No blood carpet or
    // contamination of the lasting creature-specific stain pool.
    if(rainRnd()>(calm?.12:.32))return;
    for(let i=0;i<(calm?1:2);i++){
      const q=splashes[splashCursor++%RAIN_SPLASH_MAX],a=rainRnd()*TAU,speed=.16+rainRnd()*.45;
      q.x=x;q.y=y+.028;q.z=z;q.vx=Math.sin(a)*speed;q.vz=Math.cos(a)*speed;q.vy=.31+rainRnd()*.39;
      q.size=.044+rainRnd()*.05;q.life=q.left=.15+rainRnd()*.14;q.color=i?0x85252c:0x611620;
    }
  }
  function stepRain(state,dt,calm){
    const phase3=state.phase===3&&state.visible===true&&!state.defeated;
    const target=phase3&&state.stage==='combat'?1:phase3&&state.stage==='transition'?clamp(((state.progress||0)-.32)/.68):0;
    // Eased onset through the unfolding and a short, genuinely fading tail
    // after victory. Reset/exit is immediate and independently clears pools.
    const response=target>rainStrength?2.0:2.35;
    rainStrength+=clamp(target-rainStrength,-dt*response,dt*response);
    if(target>0&&rainStrength>0){
      rainCarry+=dt*rainStrength*(calm?49:116);
      const spawn=Math.min(15,Math.floor(rainCarry));rainCarry-=spawn;
      for(let i=0;i<spawn;i++)spawnRain(state);
    }else rainCarry=0;
    let n=0;
    for(const q of raining){
      if(!q.active)continue;
      const px=q.x,py=q.y,pz=q.z;
      q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt;
      const floor=Math.max(elevation(q.x,q.z),waterY);
      if(q.y<=floor+.015){
        const f=clamp((py-floor)/Math.max(1e-8,py-q.y)),x=px+(q.x-px)*f,z=pz+(q.z-pz)*f;
        rainImpact(x,Math.max(elevation(x,z),waterY),z,calm);q.active=false;continue;
      }
      if(rainStrength<=0){q.active=false;continue;}
      // Narrow dull-red streaks in world space, never screen-space flashes.
      // Fewer droplets, shorter streaks and no increased opacity in calm mode.
      temp.position.set(q.x,q.y,q.z);temp.scale.set(q.width*(calm?.88:1),q.len*(calm?.64:1),q.width*.72);
      temp.rotation.set(Math.atan2(q.vz,-q.vy),0,Math.atan2(-q.vx,-q.vy));temp.updateMatrix();
      rain.setMatrixAt(n,temp.matrix);tempColor.setHex(q.color);rain.setColorAt(n++,tempColor);
    }
    rain.count=n;rain.material.opacity=rainStrength*(calm?.49:.66);
    if(n){rain.instanceMatrix.needsUpdate=true;if(rain.instanceColor)rain.instanceColor.needsUpdate=true;}
    n=0;
    for(const q of splashes){
      if(q.left<=0)continue;q.left-=dt;
      if(q.left<=0||rainStrength<=0){q.left=0;continue;}
      q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt-3.2*dt*dt;q.vy-=6.4*dt;
      const floor=Math.max(elevation(q.x,q.z),waterY);
      if(q.y<floor+.015){q.left=0;continue;}
      const sz=q.size*(.35+.65*clamp(q.left/q.life));temp.position.set(q.x,q.y,q.z);temp.scale.set(sz,sz*.65,sz);
      temp.rotation.set(0,0,0);temp.updateMatrix();rainSplashes.setMatrixAt(n,temp.matrix);tempColor.setHex(q.color);rainSplashes.setColorAt(n++,tempColor);
    }
    rainSplashes.count=n;rainSplashes.material.opacity=rainStrength*.70;
    if(n){rainSplashes.instanceMatrix.needsUpdate=true;if(rainSplashes.instanceColor)rainSplashes.instanceColor.needsUpdate=true;}
  }
  function clearRain(){
    raining.forEach(q=>q.active=false);splashes.forEach(q=>q.left=0);rain.count=rainSplashes.count=0;
    rain.material.opacity=rainSplashes.material.opacity=0;rainStrength=rainCarry=rainCursor=splashCursor=0;rainSeed=0x53d04429;
  }

  // A brief physical pressure ripple; separate from danger boundaries and
  // neutral-coloured. Its expansion is cosmetic only.
  const ripGeo=new T.RingGeometry(.88,1,64).rotateX(-Math.PI/2);
  const ripple=new T.Mesh(ripGeo,mat(0xcbb7a2,.25));ripple.name='pressure ripple';ripple.visible=false;
  ripple.renderOrder=13;fx.add(ripple);
  let ringTime=0,ringMax=4,ringOrigin={x:0,z:0};
  function pressure(x,z,r){
    ringOrigin={x,z};ringMax=clamp(r,1.6,7.5);ringTime=.52;ripple.visible=true;
  }
  function stepPressure(dt,calm){
    if(ringTime<=0){ripple.visible=false;return;}
    ringTime-=dt;const k=clamp(1-ringTime/.52),size=.7+(ringMax-.7)*k;
    ripple.position.set(ringOrigin.x,elevation(ringOrigin.x,ringOrigin.z)+.035,ringOrigin.z);
    ripple.scale.set(calm?ringMax*.72:size,1,calm?ringMax*.72:size);ripple.material.opacity=(1-k)*.27;
    ripple.visible=ringTime>0;
  }
  const decoyTexture=makeDecoyTexture(T);
  const decoys=Array.from({length:2},()=>{
    const s=new T.Sprite(new T.SpriteMaterial({map:decoyTexture,transparent:true,opacity:.48,depthWrite:false,fog:true,color:0xc1a9bd}));
    s.name='weightless silhouette';s.visible=false;s.center.set(.5,.02);s.scale.set(4.8*SECRET_BOSS_SCALE,6.5*SECRET_BOSS_SCALE,1);s.renderOrder=8;fx.add(s);return s;
  });
  function stepDecoys(state,calm){
    const attack=state.attack;
    const show=state.stage==='combat'&&attack?.kind==='phantom-leap'&&['tell','active'].includes(state.mode);
    for(let i=0;i<decoys.length;i++){
      const d=decoys[i],point=attack?.decoys?.[i];d.visible=!!(show&&point&&good(point.x,point.z));
      if(!d.visible)continue;
      const progress=clamp(state.progress||0);
      const lift=state.mode==='active'&&!calm?Math.sin(Math.PI*progress)*1.3:0;
      d.position.set(point.x,elevation(point.x,point.z)+lift+.16,point.z);
      d.material.opacity=calm?.52:state.mode==='active'?.48*(1-progress):.28+Math.sin(Math.PI*progress)*.27;
    }
  }
  let isCalm=false,wasPaused=false;
  const stopSecret=()=>{if(typeof sfx==='function')sfx.stopSecret?.();else sfx?.sfx?.stopSecret?.();};
  function play(name,volume){if(typeof sfx==='function')sfx(name,volume);else sfx?.sfx?.(name,volume);}
  function clear(){
    soil.clear();hideGround();activeBand.visible=false;activeGeo.setDrawRange(0,0);ribbon.visible=false;arcGeo.setDrawRange(0,0);shadow.visible=false;shadowKey='';shadowGeo.setDrawRange(0,0);decoys.forEach(d=>d.visible=false);previousKey='';validFootprint=false;ringTime=0;ripple.visible=false;particles.forEach(q=>q.left=0);fragments.count=0;clearBlood();clearRain();wasPaused=false;stopSecret();
  }
  function event(e,state){
    if(!fx.visible||!e||!state)return;
    // Runtime halts dispatch while paused. A legitimate event may precede
    // the first resumed update, so do not discard it based on last frame.
    const type=e.type,a=e.attack||state.attack,phase=state.phase||1;
    const x=Number.isFinite(state.x)?state.x:arena.center?.x,z=Number.isFinite(state.z)?state.z:arena.center?.z;
    const center=a?.shape==='circle'||a?.shape==='line'?{x:a.tx,z:a.tz}:{x:a?.x??x,z:a?.z??z};
    if(type==='omen'){play('secretOmen',.9);}
    else if(['pond-emerge','fall','pond-retreat','pond-drink','parasite-release','pond-heal','pond-interrupted'].includes(type)){
      const pool=arena.pond?.water,bank=arena.pond?.bank;if(pool&&bank&&type!=='pond-retreat'&&(type!=='pond-interrupted'||Math.hypot(x-bank.x,z-bank.z)<2)){
        const site=['pond-emerge','fall'].includes(type)?pool:{x:pool.x*.60+bank.x*.40,z:pool.z*.60+bank.z*.40};
        arena.pondDisturbance?.(type,site.x,site.z);
        if(type!=='pond-retreat')burst(site.x,site.z,isCalm?4:type==='pond-emerge'?26:type==='fall'?19:10,type==='pond-emerge'?4.1:2.2,'pond');
      }
    }
    else if(type==='land'){play('secretLand',.96);if(good(x,z)){pressure(x,z,4.4);burst(x,z,isCalm?11:36,5.2);}}
    else if(type==='tell'){
      const cue={line:'secretLineTell',sector:'secretSweepTell',circle:'secretCircleTell',ring:'secretRingTell',wave:'secretRingTell'}[a?.shape]||'secretSweepTell';
      play(cue,phase===3?.86:.77);
    }else if(type==='feint'){play('secretFeint',.65);}
    else if(type==='commit'){
      const cue={sector:'secretCommitSweep',line:'secretCommitLane',ring:'secretCommitRing',wave:'secretCommitRing',circle:'secretCommitLeap'}[a?.shape];
      if(cue)play(cue,.78);
    }else if(type==='pound-land'){
      if(a&&good(a.x,a.z,a.angle)){const pose=phaseOneContactPose(a,0),cos=Math.cos(a.angle),sin=Math.sin(a.angle);for(const arm of pose?.arms||[]){const w=arm.wrist;burst(a.x+(pose.scale??1)*(cos*w.x+sin*w.z),a.z+(pose.scale??1)*(-sin*w.x+cos*w.z),isCalm?5:14,4.2);}}
    }else if(type==='leap-land'){if(good(e.x,e.z))burst(e.x,e.z,isCalm?8:18,4.5);
    }else if(type==='impact'){
      if(['ground-pound','root-ring','phantom-leap'].includes(a?.kind))return;
      if(a?.physical){if(e.hit){play('secretImpact',.85);const c=phaseOneContactPose(a,e.contactProgress??0);if(c&&good(c.root.x,c.root.z)){const q=c.arms?.[0]?.wrist,cos=Math.cos(a.angle),sin=Math.sin(a.angle);if(q)burst(c.root.x+q.x*cos+q.z*sin,c.root.z-q.x*sin+q.z*cos,isCalm?2:5,1.5,'membrane',q.y);}}return;}
      play('secretImpact',.85);
      if(a?.shape==='sector'&&good(a.x,a.z,a.radius,a.angle,a.halfAngle)){
        for(let i=0;i<3;i++){const theta=a.angle+a.halfAngle*(i-1)*.68;burst(a.x+Math.sin(theta)*a.radius*.71,a.z+Math.cos(theta)*a.radius*.71,isCalm?2:6,3.8);}
      }else if(a?.shape==='ring'&&good(a.x,a.z,a.radius,a.gap,a.halfAngle)){
        // Never draw a full ripple across the deliberately safe ring gap.
        for(let i=0;i<6;i++){const theta=a.gap+a.halfAngle+(TAU-2*a.halfAngle)*(i+.5)/6;burst(a.x+Math.sin(theta)*a.radius*.79,a.z+Math.cos(theta)*a.radius*.79,isCalm?1:4,3.2);}
      }else if(a?.shape==='line'&&good(a.x,a.z,a.tx,a.tz)){
        for(let i=1;i<=3;i++)burst(a.x+(a.tx-a.x)*i/3,a.z+(a.tz-a.z)*i/3,isCalm?2:5,3.1);
      }else if(good(center.x,center.z)){pressure(center.x,center.z,a?.radius||3.2);burst(center.x,center.z,isCalm?8:19,4.5);}
    }else if(type==='hurt'){play('secretHurt',.85);}
    else if(type==='roll-counter'){play('secretRollCounter',.88);}
    else if(type==='reposition'){play('secretFeint',.39);}
    else if(type==='recover'&&!e.link){play('secretRecover',.55);}
    else if(type==='guard'||type==='blocked'||type==='block'){play('secretGuard',.67);}
    else if(type==='strike'||type==='boss-hit'||type==='damage'||type==='anchor'){play(e.counter?'secretRiposte':'secretStrike',.88);if(good(x,z))burst(x,z,isCalm?5:e.counter?17:12,e.counter?3.7:2.8,'membrane',1.1);}
    else if(type==='phase'){play('secretPhase',.93);if(good(x,z)){pressure(x,z,4);burst(x,z,isCalm?10:28,3.6,'membrane',1);}}
    else if(type==='defeated'){if(good(x,z))burst(x,z,isCalm?10:30,2.0,'membrane',1.4);}
    else if(type==='reset'){clear();}
  }
  function update(state,dt,{calm=false,paused=false,bloodSources=null,groundSources=null,directionalStrength=0,rainFx=true,combatCueContrast=false}={}){
    if(!fx.visible||!state)return;
    if(lastGroundRevision!==(arena.groundRevision??0)){lastGroundRevision=arena.groundRevision??0;rebuildStains();shadowKey='';}
    isCalm=calm;dt=clamp(Number.isFinite(dt)?dt:0,0,.1);
    const stage=state.stage,phase=state.phase||1;
    if(stage==='combat'&&(state.mode==='tell'||state.mode==='active')&&state.attack){
      // Real move cues come from the rig; do not show the forecast sector/lane.
      if(state.attack.physical)hideGround();else ground(state.attack,{progress:state.progress||0,active:state.mode==='active',calm});
    }else if(stage==='fall'&&good(state.x,state.z)){
      const tx=state.introLeap?.tx??state.x,tz=state.introLeap?.tz??state.z;const landing={shape:'circle',x:tx,z:tz,tx,tz,radius:Math.max(1.4,state.introLeap?.radius||state.landingRadius||3.2)};
      if(combatCueContrast)ground(landing,{progress:state.progress||0,calm,safe:true});else hideGround();
    }else hideGround();
    stepDecoys(state,calm);stepShadow(state,directionalStrength);stepRibbon(state,calm);stepContactBand(state,calm,combatCueContrast);
    if(paused){if(!wasPaused)stopSecret();wasPaused=true;return;} // Freeze effects and stop queued audio once.
    if(wasPaused){wasPaused=false;}
    const scrapes=[];
    if(state.stage==='combat'&&state.mode==='active'&&['sweep','lunge','false-lane','fold-sweep'].includes(state.attack?.kind)){
      const a=state.attack,c=phaseOneContactPose(a,state.progress??0),cs=Math.cos(a.angle),sn=Math.sin(a.angle);
      for(const arm of c?.arms||[]){const w=arm.wrist;if(w.y>1.25)continue;
        scrapes.push({id:a.id+':'+arm.side,x:c.root.x+(c.scale??1)*(w.x*cs+w.z*sn),z:c.root.z+(c.scale??1)*(-w.x*sn+w.z*cs),heading:a.angle});}
    }
    soil.update(groundSources,dt,{calm,visible:state.visible===true,paused,scrapes});stepParticles(dt,calm);stepPressure(dt,calm);stepBlood(state,dt,calm,bloodSources);if(rainFx)stepRain(state,dt,calm);else clearRain();
    // The streamed uploaded music controller owns phase music; VFX only emits physical cues.
  }
  function setVisible(visible){fx.visible=!!visible;if(!visible){clear();}}
  function dispose(){
    clear();soil.dispose();sc.remove(fx);decoyTexture.dispose();shadowTex.dispose();stainTex.dispose();fx.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(!o.isSprite)o.geometry?.dispose();o.material?.dispose();});fx.clear();
  }
  return {group:fx,update,event,setVisible,dispose};
}
