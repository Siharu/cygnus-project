// Source-model shape proxy for an authored directional plate. Same positions,
// projection and scale as the original bake, not a stretched cardboard shadow.
// No gameplay geometry/collision is replaced.
const S=Math.sqrt(2/3),R=1/Math.sqrt(3);
export function localPlatePoint(x,z,y,face,scale,pivot=.2625){
 const a=(face+1)*Math.PI/4,c=Math.cos(a),s=Math.sin(a);
 const X=x*c-z*s,Z=x*s+z*c,k=scale/160;
 return [X*k,(y*S-Z*R)*k+pivot-.5,(Z*S+y*R)*k-pivot*Math.sqrt(2)];
}
export function createPlateShadowGeometry(T,shapes,face,scale,pivot=.2625){
 if(!Array.isArray(shapes)||!shapes.length)return null;
 const points=[],inds=[],v=new T.Vector3(),m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
 for(const p of shapes){
  let g;
  if(p[0]==='box'){
   g=new T.BoxGeometry(p[4],p[6],p[5]);
   m.makeTranslation(p[1],p[3],p[2]);
  }else if(p[0]==='rod'){
   const a=new T.Vector3(p[1],p[3],p[2]),b=new T.Vector3(p[4],p[6],p[5]);
   const d=b.clone().sub(a),len=d.length();
   if(len<.0001)continue;
   q.setFromUnitVectors(up,d.normalize());
   g=new T.CylinderGeometry(p[8],p[7],len,Math.max(5,Math.min(8,p[9])),1,false);
   m.compose(a.add(b).multiplyScalar(.5),q,new T.Vector3(1,1,1));
  }else continue;
  const off=points.length/3,pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(m);
   points.push(...localPlatePoint(v.x,v.z,v.y,face,scale,pivot));
  }
  for(let i=0;i<g.index.count;i++)inds.push(off+g.index.getX(i));
  g.dispose();
 }
 if(!inds.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(inds);g.computeBoundingSphere();return g;
}

// Actual base boxes from Codex's source geometry, in local map space.
// Two independent feet preserve the open gap; never make a giant central blob.
export function authoredFoundationFeet(key,x,z,h){
 const m=/^(?:drift_)?(arch|bell)_([0-7])$/.exec(key);
 if(!m)return [];
 const angle=+m[2]*Math.PI/4,c=Math.cos(angle),s=Math.sin(angle);
 const scale=(m[1]==='arch'?1.03:1.18)*h/160;
 const stride=(m[1]==='arch'?32:23)*scale;
 const hx=(m[1]==='arch'?11:5.5)*scale,hz=(m[1]==='arch'?13.5:7)*scale;
 return [-1,1].map(side=>({x:x+side*stride*c,z:z+side*stride*s,hx,hz,c,s,
   rx:Math.abs(c)*hx+Math.abs(s)*hz,rz:Math.abs(s)*hx+Math.abs(c)*hz}));
}
export function footprintDistance(f,x,z){
 const dx=x-f.x,dz=z-f.z,u=Math.abs(dx*f.c+dz*f.s)-f.hx,v=Math.abs(-dx*f.s+dz*f.c)-f.hz;
 return Math.hypot(Math.max(u,0),Math.max(v,0))+Math.min(0,Math.max(u,v));
}
