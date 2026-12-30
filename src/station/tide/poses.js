// Adapted articulated Blender rigs. The art uses Z-up, positive Y away from camera.
const PI=Math.PI,TAU=PI*2,K=1/Math.sqrt(3),sin=Math.sin,cos=Math.cos,abs=Math.abs
const clamp=(t,l=0,h=1)=>Math.max(l,Math.min(h,t)),ease=t=>clamp(t)**2*(3-2*clamp(t))
const pt=(x,y)=>({x,y}),add=(a,b,len=1)=>pt(a.x+b.x*len,a.y+b.y*len),sub=(a,b)=>add(a,b,-1),mag=a=>Math.hypot(a.x,a.y),dist=(a,b)=>mag(sub(a,b)),norm=a=>mag(a)?pt(a.x/mag(a),a.y/mag(a)):pt(1,0),unit=a=>pt(cos(a),sin(a)),lerp=(a,b,t)=>add(a,sub(b,a),t),angle=p=>Math.atan2(p.y,p.x),heading=p=>(Math.round(Math.atan2(p.x,-p.y*K)*4/PI)+8)%8
function matrix(v,x=0,y=0,z=0,a=1,b=1,c=1){
 let A=cos(x),B=sin(x),C=cos(y),D=sin(y),E=cos(z),F=sin(z)
 return [C*E*a,(B*D*E-A*F)*b,(A*D*E+B*F)*c,v[0],
 C*F*a,(B*D*F+A*E)*b,(A*D*F-B*E)*c,v[1],-D*a,B*C*b,A*C*c,v[2]]
}
function compose(M,N){
 let r=[]
 for(let i=0;i<12;i+=4)for(let j=0;j<4;j++)r[i+j]=M[i]*N[j]+M[i+1]*N[4+j]+M[i+2]*N[8+j]+(j===3?M[i+3]:0)
 return r
}
function transform(M,[x,y,z]){
 return [M[0]*x+M[1]*y+M[2]*z+M[3],M[4]*x+M[5]*y+M[6]*z+M[7],M[8]*x+M[9]*y+M[10]*z+M[11]]
}
const minus=(a,b)=>a.map((x,j)=>x-b[j]),vdot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const interpolate=(a,b,k)=>a.map((x,j)=>x+(b[j]-x)*k)
function pointBone(source,a,b){
 const d=minus(b,a),m=Math.sqrt(vdot(source,source)),l=Math.sqrt(vdot(d,d))||.001
 const [x,y,z]=source.map(q=>q/m),[u,v,w]=d.map(q=>q/l)
 const h=y*w-z*v,j=z*u-x*w,k=x*v-y*u,p=1/(1.000001+x*u+y*v+z*w)
 const R=[1-p*(j*j+k*k),h*j*p-k,h*k*p+j,a[0],j*h*p+k,1-p*(h*h+k*k),j*k*p-h,a[1],k*h*p-j,k*j*p+h,1-p*(h*h+j*j),a[2]]
 for(let t=0;t<3;t++)for(let r=0;r<3;r++)R[t*4+r]+=[u,v,w][t]*(l/m-1)*[x,y,z][r]
 return R
}
function ninthPose(s,actor,pose,scale){
 pose[actor.joints[0][0]]=matrix([0,0,0],0,0,0)
 const {i,phase:P,age:t,t:T,e,p}=s,dissolve=P==='unmake',death=dissolve?clamp(t/s.endTime):0
 const wind=P==='wind',live=P==='strike',rest=P==='recover'||dissolve,held=P==='held',walk=P==='pursuit'
 let q=live?t/s.active:held?.7:rest?1:0,b=wind?t/s.tel:0,load=wind?ease(b):live?1-ease(q/.17):0
 const hit=live?s.beats.reduce((a,x)=>a+Math.exp(-(((q-x)/.085)**2)),0):held?1:0
 let turn=walk||s.preview?angle(sub(p,e)):s.aim
 if(rest&&!s.preview){let diff=angle(sub(p,e))-turn;turn+=Math.atan2(sin(diff),cos(diff))*ease((dissolve?s.finalPose:t)/1.06)}
 let theta=PI/2-turn,fold=rest?1-ease(t/1.51):0
 let recoil=s.flashE?sin(s.flashE/.32*PI):0
 const phase=(a,b)=>ease((q-a)/(b-a))
 if(i===7){
  if(s.moveId===0&&live)theta+=PI*phase(.39,.59)
  if(s.moveId===1&&live)theta-=TAU*1.16*phase(.08,.73)
  if(s.moveId===2&&live)theta+=.94*sin(3*PI*q)
  if(held)theta=PI/2-angle(sub(p,e))
  const height=1.19+.18*sin(6*T)+.69*load-.58*hit-.43*fold+.3*recoil
  const head=matrix([0,0,height],-.54*load+.47*hit,.31*sin(T*6)+.81*recoil,theta)
  pose.Witness=head
  for(let d of [-1,1]){
   let open=.17+.66*load+.16*cos(T*7)+.34*sin(q*PI)-.35*hit
   pose['Mandible '+d]=compose(head,matrix([d*.32,-.39,-.14],.18*sin(T*6+d),.08*d,d*open,1,1+.43*hit,1))
  }
  const samples=[[0,0,height]]
  for(let k=0;k<17;k++){
   const n=(k+1)/17,lag=T*5-.47*k
   const v=s.backbone?.[Math.round(2.65*(k+1))]
   let bend=.36*sin(lag)+.15*sin(T*11-.58*k)
   const at=[(v?v.x-e.x:-.21*k)/scale,(v?e.y-v.y:.12*k)/scale,1.04+.29*sin(lag)-.56*n]
   at[0]+=sin(turn)*bend*n;at[1]+=cos(turn)*bend*n
   let coil=(wind?load:live?1-phase(.0,.29):0)
   const a=turn+PI+n*4.4
   let pos=interpolate(at,[2.35*n*cos(a),-2.35*n*sin(a),.95+.64*sin(n*PI)],coil)
   if(held||s.preview||rest||walk&&t<.75){
    const z=held?1:rest||s.preview?.7:1-ease(t/.75)
    let a=turn+PI+n*(held?5.75:2.05)
    pos=interpolate(pos,[cos(a)*n*3.8,-sin(a)*n*3.8,1.06+.27*sin(lag)-.56*n],z)
   }
   let prev=samples[k]
   if(k<2)pos[2]=interpolate([height],[pos[2]],.32*(k+1))[0]
   const diff=minus(pos,prev),length=Math.sqrt(vdot(diff,diff))||.01
   if(length>.53)pos=interpolate(prev,pos,.53/length)
   samples.push(pos)
   let size=1.19-.63*n+.13*sin(lag)
   pose['Vertebra '+k]=matrix(pos,.26*cos(lag),.47*sin(lag)+.16*load,Math.atan2(-diff[0],diff[1]),size,Math.max(1,Math.min(.53,length)*2.5),size)
  }
 }else{
  const slam=live&&s.moveId===0?Math.exp(-(((q-.19)/.084)**2)):0
  let z=2.54+.18*cos(T*5)+.51*load-1.45*slam-.39*hit-.69*fold+.4*recoil
  const pitch=.14*sin(4*T)+.43*load-.46*hit
  let center=matrix([0,0,z],pitch,.23*sin(4*T)+.61*recoil,theta*.41+.3*sin(2*T))
  pose.Belfry=center
  pose.Clapper=compose(center,matrix([0,0,-.62],.71*sin(7*T)*(.31+load),.6*sin(T*5),0,1,1,1+.29*hit))
  let spin=.41*T+PI*2*phase(.06,.9)*(live||rest?1:0)+death*TAU
  for(let j=0;j<10;j++){
   let a=j*PI/5+spin
   let bloom=.24+.14*sin(T*4+j*.63)+.73*load+1.28*hit+.59*death
   pose['Petal '+j]=compose(center,matrix([.39*cos(a),.39*sin(a),.39],.18*cos(a+T*4),-bloom,a,1+.24*hit,1,1))
  }
  for(let j=0;j<8;j++){
   const a=j*PI/4+spin*.21,dir=j*PI/4+(s.aim||0)+spokeOffset(q)
   let start=transform(center,[.79*cos(a),.79*sin(a),-.34]),last=start
   let d=1.16+.37*cos(T*3+j)+1.28*load
   let target=[d*cos(a+.6),d*sin(a+.6),.14+.29*(1+sin(T*4+j))]
   if((live||held)&&s.moveId===1){
     let goal=held?p:s.mark,l=held?.27:2.41-2.24*phase(.34,.69)
     target=interpolate(target,[(goal.x-e.x)/scale+l*cos(a),(e.y-goal.y)/scale+l*sin(a),held?.77:.13],held?1:phase(.05,.29)-phase(.77,1))
   }else if(live&&s.moveId===2){
     const idx=q<.37?0:q<.62?1:2,at=s.trio[idx],w=q-s.beats[idx]
     target=interpolate(target,[(at.x-e.x)/scale+cos(dir)*.84,(e.y-at.y)/scale-sin(dir)*.84,.09],ease((w+.105)/.105)-ease((w-.034)/.105))
   }else if(live){
     let radius=ringAt(q)/scale
     target=interpolate(target,[radius*cos(a),radius*sin(a),.12],phase(.13,.38)-phase(.74,.94))
   }
   for(let k=0;k<4;k++){
    let v=(k+1)/4,n=interpolate(start,target,v),arch=sin(v*PI)
    n[0]+=.43*arch*sin(a+T*6+v*4);n[1]+=.37*arch*cos(a+T*5+v*4)
    n[2]+=arch*(.48*hit+.44*sin(T*4+j))
    pose['Wire '+j+' '+k]=pointBone([0,0,-.56],last,n)
    last=n
   }
  }
 }
 if(dissolve){
  let j=0
  for(let [key,M] of Object.entries(pose)){
   if(key===actor.joints[0][0])continue
   let step=i===7?key.startsWith('Vertebra')?(16-numberSuffix(key))*.021:.41:key.startsWith('Wire')?.012*(j%11):key.startsWith('Petal')?.21:.43
   const v=ease((death-step)/.5),a=j*2.4,d=i===7?1:-1
   let torn=compose(matrix([1.9*cos(a)*sin(PI*v),1.6*sin(a)*sin(PI*v),2.2*v],v*(1+j%3),v*d*2,v*d*PI*1.35),M)
   let f=1-ease((v-.29)/.7)
   for(let x=0;x<12;x++)if(x%4!==3)torn[x]*=f
   pose[key]=torn;j++
  }
 }
}

function numberSuffix(s){return +s.split(' ').at(-1)}

const ringAt=u=>2.13+2.54*ease((u-.42)/.3),spokeOffset=u=>PI/8*ease((u-.45)/.17)
function skyRig(g,s,x,y,S,a,pass=0){
 const actor=g,pose={},T=s.t,n=s.form,P=s.phase,live=P==='strike',held=P==='held',wind=P==='wind',end=P==='unmake'
 const u=live?s.age/s.active:held?.71:0,d=end?clamp(s.age/s.endTime):0
 const cast=wind?ease(s.age/s.tel):live?1-ease(u/.25):0
 const pulse=(when,w=.105)=>live||held?Math.exp(-(((u-when)/w)**2)):0
 const force=(s.beats||[]).reduce((m,b)=>m+pulse(b),0)
 const parts=t=>ease(a-t),sky=parts(2),cosmos=parts(3),open=parts(1),born=parts(0)
 const whirl=n===2&&live?TAU*ease(u/.96):0
 const split=collapseAt(a)
 const shell=matrix([.12*sin(T*2),0,.06*sin(3*T)+cast*.21-force*.2+split*2.3],.09*sin(T*2.3)+.44*force+split*PI,.18*sin(T*1.3)+.32*d+.48*sin(whirl)+split*2,.21*cos(1.5*T)+.54*cast+whirl)
 pose[actor.joints[0][0]]=matrix([0,0,0]);pose.Carrier=compose(shell,matrix([0,0,.41*sky],0,0,0,1,1,1-.59*sky))
 const child=(...args)=>compose(shell,matrix(...args))
 pose.Scarf=child([0,0,.86],.16*sin(2*T),.13,.3)
 for(let f of [-1,1]){
  const cleft=.025+.18*open+.18*cast+.3*force+.44*cosmos+.11*sin(3*T)*open
  pose['Mask'+f]=child([f*(.158+cleft),-.035,1.43+.1*sin(3*T+f)],.08+force*.46,f*(.09+cleft*.64),f*(-.05+-cleft*.56),1,1,1+.4*cosmos)
  for(let j=0;j<7;j++){
   let rib=.14*sin(T*3-j*.53)+.48*cast+.4*force+.84*cosmos+.32*open
   pose['Rib'+f+'.'+j]=child([f*.14,-.03,.77-j*.184],.28*open,f*(.21*j-.61)*rib,f*(-.2+rib),1+.24*open+.35*cosmos,1,1)
  }
  for(let j=0;j<4;j++){
   let unfold=parts(.8+.31*j),w=.043+.96*unfold+.34*cosmos
   pose['Horn'+f+'.'+j]=child([f*.41,.15,.64-j*.15],.11*sin(T+j),f*(.45*j-.48+.28*cos(T*1.72+j)+.53*force),f*.29*sin(T*1.81+j),w,w,w)
  }
  for(let j=0;j<3;j++){
   const key=f+'.'+j,lift=parts([0,.74,1.33][j]),reach=lift*(.81+sky*.13+.19*cosmos),th=.28*T+f*2+j*1.57
   const A=transform(shell,[f*.49,.06,.69-.26*j])
   let B=[f*(1.51+.28*sin(2*T+j)+.19*sky),.06+.42*sin(T*1.8+j),1.31-1.14*j+.44*cos(T*2+f+j)+.46*cast]
   let C=[f*(2.38+.25*cos(2*T+j)+.63*cosmos),-.37+.52*sin(2*T+f+j),1.54-j*1.5+.61*sin(T*1.7+j*2.2+f*.5)+.92*cast]
   if(n===2&&live){B=transform(shell,B);C=transform(shell,C)}
   if(n===1&&j===0){
    B[2]+=f*.54+.61*sin(T*4+f);C[2]+=.79*f+.58*sin(3.6*T+f)
    C[0]+=f*(.47+cast);B[0]+=f*.6*cast
   }
   if(n===3||n===4){
    let recoil=sin(T*2.3+j*.8+f)+.64*cos(T*3.1-j)
    B[0]+=f*.63*sky;B[2]+=sky*(recoil*.37+.5*cast)
    C[0]+=sky*f*(1.4+.46*recoil);C[2]+=sky*(.51*recoil+.82*cast)
   }
   C[2]+=j===2?1.46*sky:0;B[2]+=j===2?.81*sky:0
   let attack=0,goal
   const aim=p=>[(p.x-x)/S,(y-p.y)/S,-s.height/S]
   if(n===1&&j===0&&(live||held)){
    attack=held?1:ease(u/.29)-ease((u-.82)/.18)
    goal=aim(held?s.p:s.mark,held?26+6*sin(T*11):21);goal[0]+=f*(held?.44:2.95-2.51*ease((u-.39)/.31))
   }else if(n===2&&live){
    let w=u-s.beats[j]
    attack=ease((w+.19)/.19)-ease((w-.024)/.17)
    goal=aim(s.trio[j],5);goal[0]+=f*.46
   }else if(n===3&&live){
    attack=ease((u-.16)/.2)-.62*ease((u-.39)/.14)+.62*ease((u-.63)/.18)-ease((u-.84)/.16)
    goal=aim(s.trio[u<.55?0:1]);goal[0]+=f*(j+.19)
   }
   if(goal){
    C=interpolate(C,goal,attack)
    let mid=interpolate(A,goal,.46);mid[0]+=f*(1.08+j*.18);mid[2]+=1.22+.39*j
    B=interpolate(B,mid,attack)
   }
   B=interpolate(A,B,reach);C=interpolate(A,C,reach)
   const length=(v,b,c)=>compose(pointBone([f*v,0,0],b,c),matrix([0,0,0],0,0,0,1,lift,lift))
   pose['Humerus'+key]=length(1.35,A,B)
   pose['Radius'+key]=length(1.56,B,C)
   const hand=pose['Palm'+key]=matrix(C,.56*sin(3*T+j),f*(.55*j-.25+.35*sin(T*2+j)+.94*attack),f*(-.34+.33*sin(T*3+j)-.93*attack),reach,reach,reach)
   for(let k=-1;k<=1;k++){
    pose['Phalanx'+key+'.'+k]=compose(hand,matrix([f*.28,0,.14*k],.12*cos(3*T),-f*(.39*k+.24*sin(T*5+j+k)),f*(.12-.21*k*k-.61*attack+.24*sin(3*T+k)),1+.37*cosmos,1,1))
   }
  }
 }
 if(end){
  let k=0
  for(let [name,M] of Object.entries(pose)){
   k++;let f=ease((d-(name==='Carrier'||name==='Scarf'?.46:.22*(.5+.5*sin(k*43))))/.41)
   let v=k*2.399+d*4,tilt=matrix([sin(v)*f*1.92,cos(v)*f*.75,f*f*3.94],f*k*.36,f*3,f*4)
   let a=compose(tilt,M),h=1-ease((f-.45)/.55)
   for(let b=0;b<12;b++)if(b%4!==3)a[b]*=h
   pose[name]=a
  }
 }
 if(pass){
  const hide=matrix([0,0,0],0,0,0,0,0,0)
  for(const key of Object.keys(pose)){
   let arm=/^(Humerus|Radius|Palm|Phalanx)/.test(key)
   if(pass===1?arm:!arm)pose[key]=hide
  }
 }
 return pose
}
function collapseAt(a){return ease((a-3.05)/.54)}
function anatomy(g,s,x,y,S,open,d,front=false){
 const T=s.t,actor=g,pose={},live=s.phase==='strike',q=live?s.age/s.active:0
 const sung=s.phase==='wind'?ease(s.age/s.tel):live?1-ease(q/.24):0
 const waves=(s.beats).map(h=>live?Math.exp(-(((q-h)/.052)**2)):0),pressure=waves.reduce((a,b)=>a+b,0)
 const turn=-.24+.09*cos(T*.92)+.24*sin(T*.66)+.52*sung-.46*pressure+2.94*ease(d/.7)
 const lift=ease(open),width=(1.43-.22*sung+.38*pressure)*lift,height=(.88+.18*sin(T*1.62)+.27*sung-.29*pressure)*lift
 const root=matrix([0,0,0],-.52+.12*sin(T),turn,.12*cos(1.6*T))
 pose[actor.joints[0][0]]=root
 let index=0
 for(const [name] of actor.joints.slice(1)){
  const j=Number(name.match(/[0-9]+/)[0]);index++
  let M

  if(name.startsWith('Hook')){
   const which=j%3,sign=j%2?1:-1
   const u=live?q:0
   let r=(j/12)*TAU+.32*sin(T*.8),a=transform(root,[cos(r)*width*2.06,.37,sin(r)*height*2.11])
   let c=[((j<6?-1:1)*(.96+abs(j-5.5)*.71)+.36*sin(T+j)),.31+.35*cos(T*.87+j),1.67+.84*sin(T*2+j*4)]
   c=interpolate(a,c,open)
   let spike=0
   if(live){
    let b=waves.indexOf(Math.max(...waves)),v=q-s.beats[b],aim=s.trio[b]
    spike=ease((v+.111)/.109)*(1-ease((v-.025)/.108))
    let hit=[(aim.x-x)/S+sign*.24,(y-aim.y)/S,-s.height/S]
    if(b===2)hit[0]+=cos(j*2.4)*.54
    c=interpolate(c,hit,spike)
   }
   M=compose(pointBone([0,0,-3.42],a,c),matrix([0,0,0],0,0,.8*sin(j+T*2),(.67+spike*.54)*open,(.65+spike*.53)*open,1))
  }else{
   const big=name.startsWith('Mantle'),R=big?2.35:1.42
   const v=j*TAU/(big?16:30)+(big?-1:1)*(T*.39+sung*.65+q*TAU+1.84*(1-open))+.15*sin(T+j*.51)
   const ripple=1+.094*sin(v*5+T*2.15)+.07*sin(T*5+v*3)+.13*pressure
   const offset=[R*cos(v)*width*ripple,(big?.62:0)+.29*sin(v*3+T*1.31),R*sin(v)*height*ripple]
   let l=(big?1.14:1)*open*(1+.15*cos(j*13+T*2))
   M=compose(root,matrix(offset,.68*sin(v*3+T*2)+.9*pressure,-v+(big?-.26:.18)+.31*sin(2*T+v*4),.44*cos(j*1.33-T*2)+sung*.49,l,l,l))
  }
  if(d>0){
   const v=ease((d-.23*(.5+.5*sin(index*3.79)))/.47),spin=2.4*index+7*v
   const m=compose(matrix([v*4*sin(spin),v*3*cos(spin),v*(3.1+sin(index*31)*4)],v*6,spin-2.4*index,v*3),M)
   for(let i=0;i<12;i++)if(i%4!==3)m[i]*=1-ease((v-.21)/.78)
   M=m
  }
  pose[name]=M
 }
 return pose
}

export function poseFor(kind,actor,s,scale){
 const pose={}
 if(kind===9)return skyRig(actor,s,s.e.x,s.e.y,scale,s.form)
 if(kind===10)return anatomy(actor,s,s.e.x,s.e.y,scale,1,s.phase==='unmake'?s.age/s.endTime:0)
 ninthPose(s,actor,pose,scale)
 return pose
}
