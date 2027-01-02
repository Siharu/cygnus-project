// All joints are posed in camera-relative 3-space before the isometric projection.
// The face atlas is cut from the eight native directions of Dot's BBWind rig.
const {sin,cos,round,PI}=Math
export function swimmer(make,heads){
 const c=make(192,176),g=c.getContext('2d')
 g.translate(96,88);g.lineCap=g.lineJoin='round';g.imageSmoothingEnabled=false
 function line(a,b,w,ink){
  g.beginPath();g.moveTo(round(a[0]),round(a[1]));g.lineTo(round(b[0]),round(b[1]))
  g.lineWidth=w;g.strokeStyle=ink;g.stroke()
 }
 function bone(a,b,w,p){
  line(a,b,w+2,'#102531');line(a,b,w,p[0]);line([a[0],a[1]-1],[b[0],b[1]-1],w*.74,p[1])
  line([a[0],a[1]-w*.27],[b[0],b[1]-w*.27],w*.28,p[2])
 }
 const coat=['#163447','#285267','#527678'],leg=['#212e35','#394345','#616153'],boot=['#241e24','#583c32','#996446'],skin=['#78453c','#bd7154','#efa873'],leather=['#382b2b','#845436','#bd8853']
 return function paint(t,angle,m,tilt){
  g.clearRect(-96,-88,192,176)
  const p=1.12*(1-m)+.10*m+.06*sin(t*3)+tilt,sw=t*4.5,fx=sin(angle),fz=-cos(angle)
  const parts=[]
  const at=(u,s=0,h=0)=>{
   const v=u*cos(p)-h*sin(p),y=h*cos(p)+u*sin(p),z=v*fz+s*fx
   return [fx*v-s*fz,z*.577-y*.816,z*.816+y*.577]
  }
  function seg(a,b,w,p,bias=0){parts.push([(a[2]+b[2])/2+bias,()=>bone(a,b,w,p)])}
  for(const side of [-1,1]){
   const k=side*sin(sw*1.8),a=sw+(side<0?PI:0)
   const hip=at(-9,side*5),knee=at(-25,side*(7+1.3*cos(a)),k*6-3),ankle=at(-40+3*k,side*8,side*sin(sw*1.8-.82)*9+2)
   seg(hip,knee,10,leg);seg(knee,ankle,8.5,leg)
   seg(ankle,at(-46+2*k,side*8,side*sin(sw*1.8-.82)*9-1),10,boot)
   const shoulder=at(9,side*11),reach=cos(a)*m,lift=sin(a)*m
   const elbow=at(6+11*reach,side*(20+4*lift),-5-6*lift)
   const wrist=at(4+25*reach+6*m,side*(22-9*reach+4*sin(2*t)* (1-m)),-12+7*reach-9*lift)
   seg(shoulder,elbow,10,coat);seg(elbow,wrist,8,coat)
   seg(wrist,[wrist[0]+(wrist[0]-elbow[0])*.36,wrist[1]+(wrist[1]-elbow[1])*.36,wrist[2]],6,skin,1)
  }
  seg(at(-8),at(10),23,coat);seg(at(-9),at(-8),20,leg,1)
  for(const s of [-1,1])seg(at(12,8*s,4),at(-5,8*s,6),3,leather,2)
  seg(at(-5,0,11),at(7,0,11),17,leather,1)
  seg(at(4,0,17),at(6,0,17),12,['#4b382a','#865831','#d2975a'],1)
  let knot=at(16,3,11)
  for(let i=1;i<=13;i++){
   const q=at(16-i*4.5,3+sin(t*3-i*.65)*i*.52,12+i*.9+sin(t*3.8-i*.56)*i*.45)
   seg(knot,q,8-i*.35,['#6b1529','#b22938','#ef5845'],3);knot=q
  }
  seg(at(13),at(17),19,['#6b1529','#ae293b','#d84342'],3)
  const head=at(23,0,4),d=(round(angle*4/PI)+8)%8,frame=(t+.45)%4.31<.145?12:Math.floor(t*8)%12
  parts.push([head[2]+9,()=>{
   g.save();g.translate(round(head[0]),round(head[1]))
   g.rotate(fx*(.32*m-.33*tilt))
   g.drawImage(heads,d*64,frame*40,64,39,-32,-29,64,39);g.restore()
  }])
  parts.sort((a,b)=>a[0]-b[0]).forEach(q=>q[1]())
  return c
 }
}
