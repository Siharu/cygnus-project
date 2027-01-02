// Recovered Codex source geometry bake, with normal and shadow-shape exports.
// Usage: node offshore_relief_export.cjs OUTPUT_DIRECTORY
// Requires @napi-rs/canvas for PNG output (development only).
// Does NOT replace the original painted art or depth atlas.
const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs'),path=require('path')
const {cos,sin,abs,floor,sqrt,PI,hypot,min,max,round}=Math
const maps=['77604a','864e32','68665e','858272','41403c','292a2a','615968','555635','906052','bf9758','372e2c','43615b','b2a48a','ffd17a','736044','686854','343943'].map(s=>s.match(/../g).map(x=>parseInt(x,16)))
const N=160,atlas=createCanvas(N*8,N*8),ctx=atlas.getContext('2d')
const extra=createCanvas(N*8,N*8),ec=extra.getContext('2d')
let seed,cloud,tex,primitives=[];const shapes=[];const normalAtlas=createCanvas(N*8,N*8),nc=normalAtlas.getContext("2d")
function r(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
function mark(x,z,y,k,nx,nz,ny,light=1){
 cloud.push([x,z,y,k,nx,nz,ny,light])
}
function box(x,z,y,w,l,h,k){
 primitives.push(["box",x,z,y,w,l,h])
 const size=[w,l,h],o=[x,z,y]
 for(let i=0;i<3;i++)for(let sign of [-1,1]){
 const j=(i+1)%3,a=(i+2)%3,n=[0,0,0];n[i]=sign
 for(let u=-size[j]/2;u<=size[j]/2;u+=.49)for(let v=-size[a]/2;v<=size[a]/2;v+=.49){
 const p=o.slice();p[i]+=size[i]*sign/2;p[j]+=u;p[a]+=v
 mark(...p,k,...n,(abs(u)>size[j]/2-.55||abs(v)>size[a]/2-.55)?1.17:1)
 }}
}
function rod(a,b,rad,k,end=rad,faces=14){
 primitives.push(["rod",...a,...b,rad,end,faces])
 const d=b.map((v,i)=>v-a[i]),len=hypot(...d)||.01
 const [x,z,y]=d.map(v=>v/len),l=hypot(x,z),u=l?[z/l,-x/l,0]:[1,0,0],v=[-y*u[1],y*u[0],x*u[1]-z*u[0]]
 const q=2*PI/faces
 for(let i=0;i<faces;i++){
 const normal=u.map((s,j)=>s*cos((i+.5)*q)+v[j]*sin((i+.5)*q))
 for(let f=0;f<1;f+=.46/(max(rad,end)*q)){
 const dir=u.map((s,j)=>s*cos((i+f)*q)+v[j]*sin((i+f)*q))
 for(let j=0;j<=len+.42;j+=.42){
 const t=min(1,j/len),R=rad+(end-rad)*t
 mark(...dir.map((s,c)=>a[c]+t*d[c]+s*R),k,...normal)
 }
 for(let j=0;j<=end;j+=.42)mark(...dir.map((s,c)=>b[c]+s*j),k,x,z,y,1.03)
 }
 }
}
function cable(a,b,sag,k=10,w=.75){
 let last=a
 for(let i=1;i<=14;i++){let p=b.map((v,j)=>a[j]+(v-a[j])*i/14);p[2]-=sin(i*PI/14)*sag;rod(last,p,w,k);last=p}
}
function rubble(x,z,R,count=25){
 for(let i=0;i<count;i++){
 let u=r()*6.28,d=R*sqrt(r()),w=1+r()**2*6,X=x+d*sin(u),Z=z+d*cos(u)
 rod([X,Z,-1],[X+w*.18,Z,w*(.42+r())],w,r()<.22?7:2,w*.64,6)
 }
}
function reeds(x,z,n,h){
 for(let i=0;i<n;i++){
 let u=r()*6.28,q=h*(.25+r()*.75),a=[x+5*r(),z+r()*6,0],b=[a[0]+cos(u)*q*.34,a[1]+sin(u)*q*.34,q*.77]
 rod(a,b,.65,7,.44);rod(b,[b[0]+cos(u)*q*.21,b[1]+sin(u)*q*.21,q],.5,r()<.5?7:15,.16)
 }
}
function build(k){
 cloud=[];primitives=[];seed=1519+k
 if(k===0){
 for(const x of [-32,32]){
 rubble(x,0,16,50)
 for(let j=0;j<6;j++)box(x+r()*2,0,j*8+4,16+r()*3,21+r()*3,7.6,j%3?2:3)
 box(x,0,48,23,26,5,2);box(x,0,3,22,27,6,4)
 }
 for(let i=0;i<15;i++){
 const u=PI*(i+.5)/15
 for(let j=0;j<17;j++){
 const R=24+j
 rod([R*cos(u),-10,50+R*sin(u)],[R*cos(u),10,50+R*sin(u)],R*.105,i%4?2:3,R*.105,8)
 }}
 for(let i=0;i<4;i++)rod([-32+i*4,-13,48],[-34+i*4,-14,20+r()*16],1,1)
 box(26,-13,32,12,2,10,4);box(26,-14,33,8,1,1,12)
 cable([-24,8,56],[31,7,49],15,5,1.1);reeds(-34,7,21,19);reeds(26,-13,17,17)
 }
 if(k===1){
 for(let x of [-42,0,42])for(let z of [-23,23]){
 const h=x===42&&z===23?94:55+r()*9
 rod([x,z,0],[x,z,h],4,0,3.6,9)
 for(let i=0;i<3;i++)rod([x,z,46+i*1.7],[x,z,47+i*1.7],4.5,14)
 rod([x,z,6],[x,z,16],4.2,11)
 if(x<42)rod([x,z,12],[x+42,z,41],2,0)
 }
 for(let z of [-17,17])box(0,z,41,102,6,7,10)
 for(let i=0;i<18;i++)if(i!==4)box(-47+i*5.5,r()*2,46+r(),5.05,42-(i===2?14:0),3,r()<.2?14:0)
 box(35,23,90,23,3,3,0);rod([26,23,90],[26,23,84],.6,5)
 for(let y of [74,83])box(26,23,y,8,7,2,4)
 box(26,23,79,5,5,7,13)
 cable([-42,-23,56],[0,-23,55],6);cable([0,-23,55],[42,-23,54],8)
 box(-24,6,55,17,15,15,0)
 for(let i of [-31,-18])box(i,6,55,2,16,17,10)
 rod([-10,-10,47],[-10,-10,66],6,1)
 for(let y of [48,55,62,65])rod([-10,-10,y],[-10,-10,y+1],6.6,4)
 }
 if(k===2){
 rubble(0,0,40,100)
 for(let [x,z,h,w] of [[-7,4,107,17],[14,5,65,11],[-14,-16,50,10],[1,20,31,8],[25,-2,35,6]]){
 const a=[x-9,z+2,h-17],b=[x-14,z,h]
 rod([x,z,0],a,w,2,w*.75,6);rod(a,b,w*.75,2,w*.14,6)
 }
 for(let i=0;i<23;i++){
 let u=r()*6.28,x=cos(u)*29,z=sin(u)*24,h=6+r()*24,b=[x*1.2,z*1.2,h]
 rod([x,z,0],b,4,6,3,5);rod(b,[b[0]+2,b[1],h+5],3,6,0,5)
 }
 reeds(-12,25,22,20)
 }
 if(k===3){
 rubble(0,0,37,95)
 function fork(a,u,l,n){
 let b=[a[0]+l*cos(u),a[1]+l*sin(u)*.54,a[2]+l*(.75+r()*.41)]
 rod(a,b,n*.86+.8,8,n*.73+.65)
 if(n>0)for(let i of [-1,1])fork(b,u+i*(.5+r()*1.7),l*.7,n-1)
 }
 for(let i=0;i<6;i++)fork([r()*25-14,r()*18-9,2],r()*6,13+r()*9,3)
 for(let i=0;i<13;i++){
 let x=8+r()*15,z=8+r()*13,h=10+r()*20
 rod([x,z,2],[x+2,z,h],3,9,3.5);rod([x+2,z,h],[x+2,z,h+.3],2.4,10)
 }
 reeds(-24,4,28,45);reeds(12,-24,20,33)
 }
 if(k===4){
 for(let i=-68;i<=68;i++){
 const w=19*(1-(i/74)**4),h=14+(i/19)**2
 if(i<-8||i>1){box(i,0,h*.5,1,w*2,h,4);box(i,0,h*.79,1,w*2+.6,4,1);box(i,0,h,1,2*w,1,0)}
 if(i%14===0)for(let j of [-1,1]){rod([i,j*w,0],[i,j*(w+2),h+5],.72,4)
 if(i>4||i<-12)rod([i,j*w,h+5],[i+14,j*19*(1-((i+14)/74)**4),14+((i+14)/19)**2+5],.65,4)}
 }
 for(let z of [-16,16])for(let x of [-42,25]){box(x,z,10,31,3,10,4);box(x,z,14,31,3.5,2,1);for(let j=-1;j<=1;j++)rod([x+j*9,z,10],[x+j*9,z*1.14,10],2,5)}
 box(-30,0,28,24,30,22,3);box(-30,0,40,29,33,3,4)
 for(let j of [-1,1])for(let x of [-38,-30,-22])box(x,j*15,34,6,1,6,5)
 rod([-36,5,40],[-36,5,54],5,1);rod([-36,5,51],[-36,5,55],5.3,4)
 rod([12,0,13],[19,-3,68],1.4,4);box(17,-2,54,3,30,2,1)
 cable([19,-3,67],[58,0,25],10);cable([17,-2,54],[-25,9,43],10)
 box(33,6,21,13,13,10,0)
 }
 if(k===5){
 rubble(0,0,29,50)
 for(let x of [-23,23]){
 box(x,0,36,8,10,72,0);box(x,0,5,11,14,10,4)
 rod([x,-18,2],[x,0,35],3,0);box(x,0,58,9,11,4,1)
 }
 box(0,0,69,62,12,9,0);box(0,0,60,5,5,13,4)
 for(let y=0;y<29;y++){
 let w=7+9*(1-y/29)**3
 rod([0,0,26+y],[0,0,27+y],w,14,w,24)
 }
 for(let y of [26,28,46,51]){let w=8+10*(1-(y-26)/29)**3;rod([0,0,y],[0,0,y+1.1],w,9)}
 rod([0,0,20],[0,0,26],3,4)
 cable([0,0,21],[20,9,9],6,14,1.1);box(23,6,39,7,1,12,4);reeds(-26,-10,16,23)
 }
 if(k===6){
 rubble(0,0,33,100)
 for(let [x,z,h,w] of [[-7,-6,69,13],[12,3,43,9],[-3,14,24,7],[-17,5,36,6]]){
 for(let i=0;i<9;i++){
 let R=w*(1-.43*i/9)+2*r()
 rod([x,z,h*i/9],[x,z,h*(i+1)/9],R,i%4?4:2,R*.87,9)
 }
 rod([x,z,h],[x,z,h+1],w*.59,1);rod([x,z,h+1],[x,z,h+1.5],w*.43,5)
 }
 for(let i=0;i<36;i++){let x=4+r()*19,z=11+r()*9;rod([x,z,3],[x+r()*5,z,r()*14+6],1.3,8)}
 }
 if(k===7){
 rubble(0,0,32,46)
 for(let i of [-15,15]){
 rod([i-2,0,28],[i+2,0,28],27,0,27,24)
 rod([i*1.13,0,28],[i*1.22,0,28],8,1);rod([i*1.22,0,28],[i*1.3,0,28],4,5)
 for(let j=0;j<8;j++){let a=j*.785;rod([i*1.13,16*cos(a),28+16*sin(a)],[i*1.21,16*cos(a),28+16*sin(a)],1.4,4)}
 }
 for(let i=-13;i<13;i+=2.2)rod([i,0,28],[i+2.2,0,28],22,5,21,24)
 for(let j=0;j<3;j++){cable([j*3,0,6],[24+j*3,32,2],1,5,1.3);rod([24+j*3,32,2],[29+j*4,36,2],.93,1)}
 reeds(-21,4,14,20)
 }
}
function bake(k,f,scale){
 const normals=nc.createImageData(N,N);const depth=new Float32Array(N*N).fill(-1e4),data=ctx.createImageData(N,N),a=data.data,ang=f*PI/4+PI/4,C=cos(ang),S=sin(ang)
 for(const [x,z,y,m,nx,nz,h,b] of cloud){
 const X=x*C-z*S,Z=x*S+z*C
 const i=round(79.5+X*scale),j=round(117.5+(Z/Math.sqrt(3)-y*Math.sqrt(2/3))*scale),p=i+j*N,D=(Z*Math.sqrt(2/3)+y/Math.sqrt(3))*scale
 if(i<1||i>=159||j<1||j>=159||depth[p]>=D)continue
 depth[p]=D
 const nX=nx*C-nz*S,nZ=nx*S+nz*C,nY=h*sqrt(2/3)-nZ/sqrt(3),nD=nZ*sqrt(2/3)+h/sqrt(3); normals.data.set([round(127.5*(nX+1)),round(127.5*(nY+1)),round(127.5*(nD+1)),255],4*p);
 const u=(floor((x*.89+z*.52)*1.7)&255)+(m===1||m===4?256:0),v=(floor((y+z*.6-x*.44)*1.7)&255)+(m===0||m===1?0:256)
 const grain=tex[4*(u+v*512)]/255
 const l=max(-.75,h*.87-.32*nx+.45*nz)
 const light=m===13?1.1:(.79+round(l*5)*.09+(grain-.39)*.75+(r()-.5)*.12)*b*(.75+.25*min(1,y/11))
 for(let t=0;t<3;t++)a[p*4+t]=round((maps[m][t]*light+(t===2?5:0))/4)*4
 a[p*4+3]=255
 }
 for(let i=N;i<N*N-N;i++){
 const sides=[i+1,i-1,i-N,i+N]
 if(depth[i]<-999){if(sides.some(j=>depth[j]>-999))a.set([19,20,23,255],4*i);continue}
 const gap=sides.some(j=>depth[j]>depth[i]+4)
 const rim=depth[i-N]<depth[i]-5||depth[i-1]<depth[i]-9
 for(let c=0;c<3;c++)a[4*i+c]*=gap?.54:rim?1.27:1
 }
 const geom=ec.createImageData(N,N)
 for(let i=0;i<N*N;i++){
  if(!a[i*4+3])continue
  let d=depth[i]
  if(d<-999){const neighbors=[i+1,i-1,i-N,i+N].filter(j=>depth[j]>-999);const j=neighbors.sort((a,b)=>depth[b]-depth[a])[0];d=depth[j];normals.data.set(normals.data.subarray(4*j,4*j+4),4*i)}
  let b=117.5-floor(i/N)
  geom.data.set([round(d+128),round(16+b*sqrt(2/3)+d/sqrt(3)),0,255],4*i)
 }
 ec.putImageData(geom,N*f,N*k);nc.putImageData(normals,N*f,N*k)
 ctx.putImageData(data,N*f,N*k)
}
;(async()=>{
const t=createCanvas(512,512).getContext('2d');tex=t.getImageData(0,0,512,512).data
for(let i=0;i<8;i++){build(i);shapes.push(primitives);for(let f=0;f<8;f++)bake(i,f,[1.03,1.02,1,1.04,.94,1.18,1.19,1.29][i])}
const out=process.argv[2]||'.';fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'shore_normals.png'),normalAtlas.toBuffer('image/png'));
fs.writeFileSync(path.join(out,'shore_shapes.json'),JSON.stringify(shapes.map(rows=>rows.map(r=>r.map(v=>typeof v==='number'?Math.round(v*1000)/1000:v)))));
})()
