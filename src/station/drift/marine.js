// Small, reusable pixel plates. Reef morphology is seeded per colony.
const {sin,cos,round,PI,floor}=Math
export function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
function pen(g){
 const dot=(x,y,c,w=1,h=w)=>{g.fillStyle=c;g.fillRect(round(x),round(y),w,h)}
 const oval=(x,y,w,h,c)=>{
  for(let i=-floor(h);i<=h;i++){
   const a=round(w*Math.sqrt(1-(i/h)**2));dot(x-a,y+i,c,2*a+1,1)
  }
 }
 const stroke=(x,y,a,b,c,w=1)=>{
  const l=Math.ceil(Math.max(Math.abs(x-a),Math.abs(y-b)))||1
  for(let i=0;i<=l;i++)dot(x+(a-x)*i/l,y+(b-y)*i/l,c,w)
 }
 return {dot,oval,stroke}
}
export function garden(make,seed,kind){
 const c=make(180,168),g=c.getContext('2d'),r=rng(seed),{dot,oval,stroke}=pen(g)
 g.translate(90,133)
 const stone=['#061e2c','#0d3540','#145255','#236965','#38837a','#639889','#a3bd96']
 function rock(x,y,w,h){
  const q=r()*5
  for(let j=0;j<h+6;j++){
   let f=(j-4)/h,b=w*Math.sqrt(Math.max(.04,1-f*f))*(.94+.05*sin(j*.4+q))
   for(let i=-b;i<b;i++){
    let ridge=.21*sin(i*.27+q+j*.053)+.1*sin(i*.84+j*.17)+.62*sin(i*.06+q)
    let k=(f*2.3-i*.6/w+ridge+r()*.64+(f>.69?1.75:0))
    dot(x+i,y-j+round(i*i/w*.12),stone[Math.max(0,Math.min(6,floor(k)))])
   }
  }
  for(let j=0;j<170;j++){
   const u=r()*2-1,v=r()*.52+.37
   dot(x+w*u*.75,y-h*Math.sqrt(1-u*u*.62)*v,r()<.24?'#659681':'#0c454d',r()>.86?2:1,1)
  }
 }
 function fan(x,y,size,pal){
  const b=(x,y,a,l,w,n)=>{
   const u=x+sin(a)*l,v=y-cos(a)*l
   stroke(x,y,u,v,pal[0],w+1);stroke(x,y-1,u,v-1,pal[1],w)
   if(!n){dot(u,v-1,pal[2],2);return}
   for(let k of [-1,1])b(u,v,a*.72+k*(.27+r()*.78),l*(.63+r()*.49),Math.max(1,w-1),n-1)
   if(r()<.28)b(u,v,a*.3,l*.7,1,n-1)
  }
  for(let i=-1;i<=1;i++)b(x,y,i*.76,size*(.6+r()*.55),3,3)
 }
 const coral=[['#742f48','#dc5b51','#ffad78'],['#7a3959','#c7658c','#f9a4b5'],['#844525','#f69b37','#ffe392'],['#125768','#2dc7ae','#a6f7cd']]
 function shelves(x,y,w,p){
  for(let j=0;j<9;j++){
   let a=x+(r()-.5)*w*1.6,b=y-j*2,h=3+r()*w*.43
   oval(a,b+2,h,3,p[0]);oval(a,b,h,2,p[1]);oval(a,b-1,h*.76,1,p[2])
   for(let i=0;i<10;i++)dot(a+(r()-.5)*h*1.6,b-r()*3,p[1])
  }
 }
 function tubes(x,y){
  for(let i=0;i<9;i++){
   let u=x+(r()-.5)*20,h=r()*18+4,v=u+(u-x)*.36
   stroke(u,y,v,y-h,'#713651',6);stroke(u,y,v,y-h,'#bf6377',4);stroke(u,y,v,y-h,'#f6907f',1)
   oval(v+2,y-h,3,2,'#ffb786');oval(v+2,y-h,2,1,'#672246')
  }
 }
 if(kind===3){
  for(let j=0;j<27;j++){
   const x=(r()-.5)*64,h=r()*85+28,q=r()*6
   for(let i=0;i<h;i++){
    let u=x+sin(q+i*.11)*3+sin(i*.04)*9
    dot(u,-i,j<14?'#063042':'#11635b',2,2)
    if(i%8===0){
     const s=i%16?1:-1,v=s*(4+r()*7)
     stroke(u,-i,u+v,-i-8,j<14?'#0d4c50':'#418552',4)
     stroke(u,-i,u+v,-i-9,j<14?'#21615c':'#a5b657')
    }
   }
  }
 }
 const size=kind===4?1.45:1
 for(let i=0;i<22;i++){
  const x=(r()-.5)*120,y=r()*26-12
  rock(x,y,r()*13+3,r()*6+3)
 }
 rock(0,0,47*size,(kind===4?63:22)+r()*18)
 for(let j=0;j<9;j++){
  const x=(r()-.5)*92,y=3+r()*17-Math.max(0,34-Math.abs(x)*.7)*r()*size
  rock(x,y,8+r()*17,7+r()*11)
  const p=coral[(kind+floor(r()*2))%4]
  if(kind===3||kind===4&&j%2===0)continue
  if(j%3===0)fan(x,y-7,5+r()*6,p)
  else if(j%3===1)shelves(x,y-6,10+r()*8,p)
  else if(kind===1)tubes(x,y-5)
 }
 for(let j=0;j<100;j++){
  const a=r()*6.28,x=cos(a)*57,y=sin(a)*17+7,h=4+r()*15
  stroke(x,y,x+r()*9-4,y-h,['#0e4348','#167161','#449977','#98b969'][j%4],j%2+1)
 }
 return c
}
export function fishPlate(make,k,frame){
 const c=make(40,24),g=c.getContext('2d'),{dot,oval,stroke}=pen(g)
 const [dark,mid,lit]=[['#1a4858','#85c4c3','#e8fff4'],['#774727','#f49d35','#ffe697'],['#042147','#3287cb','#78eef5'],['#8d3027','#fc6129','#ffd372'],['#123342','#344f61','#d3e0ce']][k]
 g.translate(21,12)
 const h=[3,7,5,4,7][k],l=4+frame
 for(let i=0;i<=l;i++)stroke(-8-i,-i*.87,-8-i,i*.87,k===2?'#ffcc36':mid)
 oval(-1,-2,6,h+1,dark);oval(0,0,10,h,dark);oval(0,-1,9,h-1,mid)
 oval(1,-h+1,6,1,lit);oval(2,h-2,6,1,k===2?'#1853a1':'#ffecc3')
 if(k!==0)for(let i=-6;i<=4;i+=5)stroke(i,-h+1,i-1,h-2,k===3?'#fff9ed':dark,2)
 if(k===4)stroke(-3,-6,-12,-11,lit,2)
 stroke(0,0,-5,2,dark,2);dot(6,-2,lit,3);dot(7,-2,'#091824',2)
 return c
}
export function flier(g,t,ray){
 const {oval,stroke,dot}=pen(g),w=sin(t*2.5)
 if(ray){
  for(let i=0;i<39;i++)stroke(-i-10,sin(i*.07+t)*4,-i-9,sin((i+1)*.07+t)*4,'#102c41',2)
  for(const s of [-1,1])for(let j=0;j<45;j++){
   const u=j/44,y=s*j*(.8+w*.16),x=-23*u*u
   stroke(x-18*(1-u),y,x+21*(1-u),y,s===1?'#113446':'#244d60',2)
   dot(x+20*(1-u),y,'#88aeaf',2)
  }
  oval(3,0,17,7,'#113549');for(const s of [-1,1])stroke(13,s*5,25,s*8,'#2c5a66',4)
 }else{
  for(const s of [-1,1]){
   for(let j=0;j<23;j++)oval(9+(w+.1)*j-j*j*.024,s*(5+j*.91),5-j*.20,2,j%4?'#518670':'#94b885')
   stroke(-10,s*5,-22,s*(12+w*3),'#618c6f',5)
  }
  oval(19,0,7,5,'#89ac76');dot(22,1,'#082138',2)
  oval(0,0,19,13,'#e3c681');oval(0,0,18,12,'#423d27')
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   oval(i*10,j*7,5,3,j?'#846a3a':'#a78a43');oval(i*10-1,j*7-1,3,1,'#cfab5c')
  }
 }
}
export function medusa(g,t){
 const {dot,oval}=pen(g),s=sin(t*3)
 g.globalAlpha=.65
 for(let j=-2;j<=2;j++)for(let i=0;i<26-2*Math.abs(j);i++)dot(j*3+sin(t*3-i*.25+j)*i*.14,i,sin(i*.2+j)>.15?'#94f6fb':'#b0aadf',j%2?1:2,1)
 oval(0,-4,10+s*2,8-s*2,'#78ddfc');oval(0,-1,9+s*2,4,'#8c91f4')
 g.globalAlpha=.93
 for(let i=-9;i<=9;i++)dot(i*(1+s*.2),-4-Math.sqrt(81-i*i)*(1-s*.24),'#e0ffff',2)
 for(let j=-2;j<=2;j++)oval(j*4,1,2,1,'#bafffe')
}
