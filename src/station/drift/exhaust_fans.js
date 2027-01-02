import {cowlRects,rotorOutline} from './cowl_art.js'
// Painted five-view cowl art is fitted onto actual curved hollow ducts. The
// guard and flange are fixed 3D geometry; the separate blade art textures a
// physically extruded impeller, spinning around the horizontal air axis.
const TAU=2*Math.PI
const sat=x=>Math.min(1,Math.max(0,x))
export function createExhaustFans(T,parent,marine=null){
 const material=new T.MeshBasicMaterial({vertexColors:true,map:marine,side:T.DoubleSide,fog:false})
 const units=[]
 function batch(project){
  const pos=[],colors=[],uv=[]
  function add(g,{color=0xffffff,mapper=null,shade=1}={}){
   const p=g.attributes.position,n=g.attributes.normal,idx=g.index,count=idx?idx.count:p.count
   const c=new T.Color(color)
   // A whole triangle must use one projection. Never interpolate between
   // two disjoint atlas cells at a cowl's curved quadrant boundary.
   for(let i=0;i<count;i+=3){
    const ids=[i,i+1,i+2].map(j=>idx?idx.getX(j):j)
    const no=new T.Vector3()
    for(const k of ids)no.add(new T.Vector3(n.getX(k),n.getY(k),n.getZ(k)))
    no.normalize()
    for(const k of ids){
     const x=p.getX(k),y=p.getY(k),z=p.getZ(k)
     const a=(mapper||project)(x,y,z,no,k,g),[rx,ry,rw,rh]=cowlRects[a[0]]
     uv.push((rx+.5+sat(a[1])*(rw-1))/2048,1-(ry+.5+sat(a[2])*(rh-1))/2048)
     pos.push(x,y,z)
     // Source art already includes small-scale hand-painted shading; only
     // modest 3D directional response here, plus shared world shadow pass.
     const light=shade*(.86+.14*Math.max(0,n.getY(k))+.06*Math.max(0,n.getZ(k)))
     const fallback=marine?.84:.42
     colors.push(c.r*light*fallback,c.g*light*fallback,c.b*light*fallback)
    }
   }
   g.dispose()
  }
  return {add,mesh(name){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();const m=new T.Mesh(g,material);m.name=name;return m}}
 }
 const metal=(x,y,z,n)=>['metal',sat(.5+x*.40),sat(.5-y*.32)]
 // A tube whose centerline turns 90 degrees from vertical into +Z. Ring
 // normals follow the bend; its forward face is OPEN and receives the rotor.
 function elbow(cx,r,z0,y0,bend,mouth,baseY){
  const points=[[baseY,z0,0],[y0,z0,0]]
  for(let i=1;i<=12;i++){const a=i*Math.PI/24;points.push([y0+bend*Math.sin(a),z0+bend*(1-Math.cos(a)),a])}
  points.push([y0+bend,mouth,Math.PI/2])
  const p=[],norm=[],tex=[],indices=[],N=32
  for(const [j,[y,z,a]] of points.entries())for(let k=0;k<=N;k++){
   const t=k*TAU/N,u=Math.cos(t),v=Math.sin(t)
   p.push(cx+r*u,y-r*v*Math.sin(a),z+r*v*Math.cos(a))
   norm.push(u,-v*Math.sin(a),v*Math.cos(a));tex.push(k/N,j/(points.length-1))
  }
  for(let q=0;q<points.length-1;q++)for(let k=0;k<N;k++){
   const a=q*(N+1)+k,b=a+N+1
   indices.push(a,b,a+1,a+1,b,b+1)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.setIndex(indices);return g
 }
 const box=(b,x,y,z,w,h,d,opts={})=>b.add(new T.BoxGeometry(w,h,d).translate(x,y,z),opts)
 const cylinderY=(b,x,y,z,r,h,opts={},r2=r,open=false)=>b.add(new T.CylinderGeometry(r,r2,h,32,1,open).translate(x,y,z),opts)
 const cylinderZ=(b,x,y,z,r,h,opts={},r2=r,open=false)=>b.add(new T.CylinderGeometry(r,r2,h,32,1,open).rotateX(Math.PI/2).translate(x,y,z),opts)
 const ring=(b,x,y,z,r1,r2,opts={})=>b.add(new T.RingGeometry(r1,r2,40).translate(x,y,z),opts)
 function add(x,z,y,w,d,h,{angle=0,seed=0,pair=true}={}){
  const frame=new T.Group();frame.name='Painted curved twin cowl exhaust';frame.position.set(x,y,z);frame.rotation.y=angle
  const r=Math.min(d*.35,w*(pair?.193:.39),h*.36),centers=pair?[-w*.242,w*.242]:[0],mouth=d*.5-.045,z0=-d*.095,y0=h*.295,bend=Math.min(d*.33,h*.348),cy=y0+bend,baseY=h*.10
  const front=(a,b,c,n)=>{
   const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z)
   if(ay>=ax&&ay>=az&&n.y>0)return ['top',.5+a/w,.5+c/d]
   if(ax>az)return [n.x<0?'left':'right',.5+(n.x<0?c:-c)/d,1-b/h]
   return [n.z>=0?'front':'back',.5+(n.z>=0?a:-a)/w,1-b/h]
  }
  const fixed=batch(front),rotors=[]
  // Flanged common mount, with real raised bolt heads and foot plate.
  box(fixed,0,h*.046,0,w,h*.092,d)
  box(fixed,0,h*.102,0,w*.95,h*.04,d*.93)
  for(const xx of [-w*.45,-w*.18,w*.18,w*.45])for(const zz of [-d*.40,d*.40])cylinderY(fixed,xx,h*.133,zz,r*.058,h*.023,{mapper:metal,shade:.9})
  for(const [index,cx] of centers.entries()){
   const R=r*1.09,inner=r*.84
   // Cowl curvature and visible lower pipe flanges use the approved side,
   // rear and top art. Unlike the old flat sprite, this volume has no cap
   // covering the mouth: the shaft and impeller sit inside the barrel.
   fixed.add(elbow(cx,r,z0,y0,bend,mouth-.065,baseY),{mapper:(a,b,c,n,k,g)=>['tube'+Math.min(index,1),g.attributes.uv.getX(k),g.attributes.uv.getY(k)]})
   cylinderY(fixed,cx,h*.145,z0,r*1.10,h*.055)
   cylinderY(fixed,cx,h*.248,z0,r*1.045,h*.036)
   cylinderZ(fixed,cx,cy,mouth-.048,R,.09,{},R,true)
   ring(fixed,cx,cy,mouth,inner,R)
   ring(fixed,cx,cy,mouth+.004,R*.92,R*1.005,{shade:1.03})
   // A recessed bore along the air direction and its opaque far baffle.
   cylinderZ(fixed,cx,cy,mouth-.12,inner,.19,{mapper:metal,shade:.22},inner,true)
   cylinderZ(fixed,cx,cy,mouth-.205,inner,.015,{mapper:metal,shade:.09})
   const guardMap=(a,b,c,n)=>['guard',.5+(a-cx)/(2*R),.5-(b-cy)/(2*R)]
   ring(fixed,cx,cy,mouth+.014,inner*.93,inner*1.07,{mapper:guardMap})
   for(const f of [-.61,-.20,.20,.61]){
    const dy=inner*f,ww=2*Math.sqrt(inner*inner-dy*dy)
    box(fixed,cx,cy+dy,mouth+.015,ww,inner*.068,.026,{mapper:guardMap})
   }
   box(fixed,cx,cy,mouth+.021,inner*.070,inner*1.91,.028,{mapper:guardMap})
   for(let j=0;j<12;j++){
    const a=j*TAU/12,br=r*.045
    cylinderZ(fixed,cx+Math.cos(a)*(R-inner)*.5+Math.cos(a)*inner,cy+Math.sin(a)*(R-inner)*.5+Math.sin(a)*inner,mouth+.013,br,.023,{mapper:metal,shade:1.12})
   }
   const bladeRadius=inner*.89
   const shape=new T.Shape()
   rotorOutline.forEach(([a,b],i)=>i?shape.lineTo(a*bladeRadius,b*bladeRadius):shape.moveTo(a*bladeRadius,b*bladeRadius))
   shape.closePath()
   const impeller=new T.ExtrudeGeometry(shape,{depth:r*.055,bevelEnabled:false})
   // Pitched metal blades, not a single decal plane. The small Z variation
   // creates a separate physical surface behind the guard at any angle.
   const pp=impeller.attributes.position
   for(let i=0;i<pp.count;i++){
    const a=pp.getX(i),b=pp.getY(i),rr=Math.hypot(a,b)/bladeRadius
    pp.setZ(i,pp.getZ(i)+r*.070*rr*Math.sin(Math.atan2(b,a)*5))
   }
   impeller.computeVertexNormals()
   const rotorMap=(a,b,c,n)=>['rotor',.5+a/(2*bladeRadius),.5-b/(2*bladeRadius)],rotor=batch(rotorMap)
   rotor.add(impeller,{shade:.86})
   cylinderZ(rotor,0,0,r*.027,r*.19,r*.13,{mapper:rotorMap})
   cylinderZ(rotor,0,0,r*.10,r*.075,r*.028,{mapper:rotorMap})
   const mesh=rotor.mesh('Rotating painted axial impeller');mesh.position.set(cx,cy,mouth-.095);mesh.userData.exhaustRotor=true
   const phase=(index*.43+seed*.19)%TAU;mesh.rotation.z=phase;frame.add(mesh);rotors.push({mesh,rpm:(index?89:73)+(seed%7)*2,phase})
  }
  const casing=fixed.mesh('Fixed painted cowl and guard');casing.userData.exhaustCasing=true;frame.add(casing)
  frame.userData.exhaustTop=y+Math.max(h,cy+r*1.09)+.10;parent.add(frame);units.push({frame,rotors,casing})
  return frame
 }
 function update(t,shade,reducedMotion=false){
  if(shade)material.color.copy(shade)
  if(reducedMotion)return
  for(const u of units)if(u.frame.parent)for(const r of u.rotors)r.mesh.rotation.z=(r.phase+(Number.isFinite(t)?t:0)*r.rpm*TAU/60)%TAU
 }
 return {add,units,update,material}
}
