import {layout as tide} from '../../../src/station/tide/layout.js';import {layout as drift} from '../../../src/station/drift/layout.js';import {surface} from '../../../src/station/tide/banks.js';
import * as T from '../../../lib/three-r187/build/three.module.js';import {vessel,beam} from '../../../src/station/drift/vessel.js';import {SHIP_DECKS} from '../../../src/station/drift/decks.js'
const rounded=v=>+v.toFixed(3),out={maps:{}};
for(const id of [12,13,16,17]){
 const L=id<14?tide(id):drift(id),O=L.O,{x0,x1,z0,z1}=L.bounds,counts={n:0,logicalDry:0,visualDry:0,dryButBlocked:0,dryPast0_5:0,dryPast1:0,dryPast2:0,wetButStandable:0},examples=[],step=.5;
 let grid=[]
 for(let x=x0-O;x<=x1-O;x+=step)for(let z=z0-O;z<=z1-O;z+=step){const s=surface(L,x,z),logical=s.shore<=-.4,visual=s.edge<=.33/.81;counts.n++;counts.logicalDry+=+logical;counts.visualDry+=+visual;counts.dryButBlocked+=+(visual&&!logical);counts.dryPast0_5+=+(visual&&s.shore>.5);counts.dryPast1+=+(visual&&s.shore>1);counts.dryPast2+=+(visual&&s.shore>2);counts.wetButStandable+=+(logical&&!visual);if(visual&&!logical&&s.shore>2&&examples.length<4)examples.push({x,z,shore:rounded(s.shore),edge:rounded(s.edge)})
 if(id===12||id===16)grid.push(+logical+(visual?2:0))
 }
 out.maps[id]={counts,examples,bounds:[x0-O,x1-O,z0-O,z1-O],step,grid: id===12||id===16?grid:undefined,segments:id===12?L.segments:undefined}
 if(id===16){out.rails=[];for(const [a,b,z]of[[-75,74,0],[-58,-8,-5.9],[15,49,-5.9]]){let n=0,wet=0,below=0,maxGap=0,ex=[],samples=[];for(let x=a;x<=b;x+=.1)for(const dz of[-.82,.82]){let s=surface(L,x,z+dz),ground=s.edge>0?Math.max(-1.6,-s.edge*.81):-.034;const rail=-.016+(b-a>2?.009:0),gap=rail-ground;n++;if(s.edge>.33/.81)wet++;if(gap>.1){below++;if(ex.length<5)ex.push({x:rounded(x),z:rounded(z+dz),edge:rounded(s.edge),gap:rounded(gap)})}maxGap=Math.max(maxGap,gap);samples.push([rounded(x),rounded(z+dz),rounded(gap),s.edge>.33/.81])}out.rails.push({a,b,z,n,wet,below,maxGap:rounded(maxGap),ex,samples})}}
}
const V=vessel(T,false,null,new T.Texture(),new T.Texture(),new T.Texture());
const legal=(x,z,r=.4)=>Math.abs(z)<=beam(x)-r&&x>=-58+r&&x<=58-r&&!V.solid.some(([u,v,a,b])=>Math.abs(x-u)<a+r&&Math.abs(z-v)<b+r)
out.hatches=[]
for(const [cx,cz,w,d,label] of [[-14,0,12,8.5,'west cargo hatch'],[13,0,12,8.5,'east cargo hatch'],[-21.4,1.95,1.45,1.1,'open personnel hatch visual']]){
 let n=0,ok=0,first=null;for(let x=cx-w/2+.3;x<cx+w/2-.3;x+=.25)for(let z=cz-d/2+.3;z<cz+d/2-.3;z+=.25){n++;if(legal(x,z)){ok++;first??=[x,z]}}
 out.hatches.push({label,n,ok,first,centerLegal:legal(cx,cz)})
}
const roof=vessel(T,true,null,new T.Texture(),new T.Texture(),new T.Texture(),SHIP_DECKS[20])
out.roofMast={point:[-30,-1.1],solid:roof.solid,blocked:roof.solid.some(([u,v,a,b])=>Math.abs(-30-u)<a+.4&&Math.abs(-1.1-v)<b+.4)}
console.log(JSON.stringify(out,null,2))
