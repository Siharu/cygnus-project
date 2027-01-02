import {layout as tide} from '../../../src/station/tide/layout.js';import {layout as drift} from '../../../src/station/drift/layout.js';import {surface} from '../../../src/station/tide/banks.js';import {buildings,fixtures} from '../../../src/station/tide/native.js';
function block(ax,az,bx,bz,x,z,w,d){let lo=.001,hi=.999;for(const [p,v,min,max] of [[ax,bx-ax,x-w,x+w],[az,bz-az,z-d,z+d]]){if(Math.abs(v)<1e-8){if(p<min||p>max)return false;continue}let a=(min-p)/v,b=(max-p)/v;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return false}return true}
const out={}
for(const id of [12,13,16,17]){
 const L=id<14?tide(id):drift(id);let e=[],overlaps=[];
 for(const key of L.props){
 const [k,x,z]=key;const r=fixtures[k]?.[3]||0,[rx,rz]=k==='lw_bench'?[.35,1.02]:[r,k==='bench_wood_se'&&id<14?.9:r];
 for(const [b,u,v] of L.structures){let [w,d]=buildings[b],dx=Math.min(x+rx,u+w)-Math.max(x-rx,u-w),dz=Math.min(z+rz,v+d)-Math.max(z-rz,v-d);const center=Math.abs(x-u)<w&&Math.abs(z-v)<d;if(center||dx>.03&&dz>.03)overlaps.push({k,x,z,b,u,v,center,dx:+dx.toFixed(3),dz:+dz.toFixed(3),r})}
 if(k!=='street_lamp')continue;
 const lx=x-.72,lz=z+.72;
 for(let X=lx-7;X<=lx+7;X+=.25)for(let Z=lz-7;Z<=lz+7;Z+=.25){
 let d=(X-lx)**2+(Z-lz)**2,a=d<50?Math.max(0,.84/(1+.21*d)-.07):0;
 if(a<=.03||surface(L,X,Z).edge>.407||L.distance(X,Z)>-.4)continue;
 if(L.structures.some(([k,u,v])=>Math.abs(X-u)<=buildings[k][0]+.4&&Math.abs(Z-v)<=buildings[k][1]+.4))continue;
 const b=L.structures.find(([k,u,v])=>block(lx,lz,X,Z,u,v,...buildings[k].slice(0,2)));
 if(b)e.push({pole:[x,z],receiver:[X,Z],a,b});
 }}
 e.sort((a,b)=>b.a-a.a);out[id]={count:e.length,examples:e.slice(0,10),overlaps}
}
console.log(JSON.stringify(out,null,2))
