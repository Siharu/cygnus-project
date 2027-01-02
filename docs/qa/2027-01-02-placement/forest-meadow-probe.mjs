import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createSilvanTerrain,createSilvanBankCollision} from '../../../src/station/silvan_layout.js';
import {CABIN,cabinClamp,cabinDeckContains,isCabinKeepClear} from '../../../src/station/rain_cabin.js';
import {roadX as embRoad,groundY,channelW,channelHalfWidth,channelX,channelShoreDistance,meadowUnderstory} from '../../../src/station/embankment.js';
import {CAVE_LAYOUT,CAVE_FUNGI,CAVE_DISCOVERIES,CAVE_SOLIDS,caveWalkable,caveCanStand,caveRouteToExit} from '../../../src/station/cave_layout.js';
import {caveFloorHeight} from '../../../src/station/cave_terrain.js';
// Reuse exact private constants/function definitions, no DOM nor rendering required.
const field=readFileSync(new URL('../../../src/station/field.js',import.meta.url),'utf8');
const f=field.slice(field.indexOf('function mulberry('),field.indexOf('export async function buildField'));
const fieldData=Function(f+';return {mulberry,trailX,half,zFront,inField,hill};')();
const {mulberry,trailX,half,zFront,inField,hill}=fieldData;
const R=mulberry(0x6A55F1),rr=(a,b)=>a+R()*(b-a),pick=a=>a[R()*a.length|0];
// Exact RNG consumed in three pine canvases (loops include rr, pick calls).
for(let j=0;j<3;j++)for(let i=0;i<15;i++){rr(-4,4);pick([0,1,2]);for(let s=0;s<=10;s++){rr(-2,2);if(s%2)rr(-8,-2);else rr(0,7);}}
const woods=Array.from({length:8},()=>[]);
for(let z=50;z>-340;z-=3.4)for(let x=-175;x<175;x+=4.6){
 const px=x+rr(-2.2,2.2),pz=z+rr(-1.7,1.7);
 if(inField(px,pz)||R()<.05)continue;
 if(pz<-96&&Math.abs(px-trailX(pz))<3.6)continue;
 const dep=Math.max(Math.abs(px)-half(pz),zFront(px)-pz,0);
 const k=R()<.4?5+(R()*3|0):R()*5|0;
 const hh=rr(8.5,14)*(k===3?.75:1)*(k>=5?1.25:1)*(1+dep*.0055)*(R()<.04?1.5:1);
 woods[k].push([px,pz,hh]);rr(.65,1.15);
}
const gate=[-1,1].map(s=>[trailX(-103)+s*7.5,-103+rr(-1,1),19]);woods[4].push(...gate);
const lone=[];
for(let i=0,tries=0;i<16&&tries<400;tries++){
 const x=rr(-34,34),z=rr(-92,18);
 if(Math.abs(x)<9||Math.abs(x-trailX(z))<7||!inField(x,z))continue;
 const k=pick([0,1,2,3,5,6]),h=rr(9,15)*(k===3?.75:1)*(k>=5?1.2:1);rr(.7,1.05);
 woods[k].push([x,z,h]);lone.push({x,z,h,k});i++;
}
console.log('Meadow lone scenery trees',lone.length,'within playable bounds',lone.filter(o=>Math.abs(o.x)<=26&&o.z>=-102&&o.z<=34));
console.log('Meadow all tree centers within walkable bounds',woods.flat().filter(([x,z])=>Math.abs(x)<=26&&z>=-102&&z<=34).length);
const roadX=z=>9*Math.sin(z*.05+.4)+3.6*Math.sin(z*.12+2),roadY=z=>{const t=Math.min(1,Math.max(0,(30-z)/110));return 13*t*t*(3-2*t)+.7*Math.sin(z*.09)*t};
console.log('RainRoad pole offsets (inside WALK 5.6)',Array.from({length:7},(_,i)=>20-i*19).filter(z=>z>-100).map(z=>{const x=4000+roadX(z)-5.3,o={x,z:4000+z};cabinClamp(o,4000+roadX(z),5.6);return {z,x,after:o.x,centerUnblocked:Math.abs(o.x-x)<1e-8}}));
const lamp={x:4000+roadX(12)-4.8,z:4012};let l={...lamp};cabinClamp(l,4000+roadX(12),5.6);console.log('RainRoad lamp center',lamp,l);
let ch=[];for(let z=CABIN.walk.z0;z<=CABIN.walk.z1;z+=.25){let o={x:CABIN.walk.x1-.1,z};cabinClamp(o,4000+roadX(z-4000),5.6);ch.push({z,rawX:CABIN.walk.x1-.1,after:o.x,dz:o.z-z})}
console.log('cabin approach clamp',ch);console.log('cabin road center/deck height discontinuity near end',[-31.25,-30,-28.75].map(z=>({z,roadY:roadY(z),deckY:roadY(-30)+.02,delta:roadY(-30)+.02-roadY(z),walkEndOffset:CABIN.walk.x1-(4000+roadX(z))})));
const terrain=createSilvanTerrain(),{trail,BR,riverD,onDeck}=terrain;
let ci=0;trail.forEach((p,i)=>{if(Math.abs(p[0]+112)<Math.abs(trail[ci][0]+112))ci=i});let left=4;const lamps=[];
for(let i=0;i<trail.length-1;i++){const[ax,az]=trail[i],[bx,bz]=trail[i+1],len=Math.hypot(bx-ax,bz-az);
 for(;left<len;left+=9){const x=ax+(bx-ax)*left/len,z=az+(bz-az)*left/len;if(x<trail[ci][0]||x>118||onDeck(x,z,1))continue;const lx=x-(bz-az)/len*1.2,lz=z+(bx-ax)/len*1.2;lamps.push({x:lx,z:lz,riverD:riverD(lx,lz),deck:!!onDeck(lx,lz)});}
 left-=len;
}
console.log('Silvan trail luminaire centers',lamps.length,'water centers',lamps.filter(o=>o.riverD<0),'walkable',lamps.filter(o=>o.riverD>=-.2&&!o.deck).length);
const bridge=BR.map(b=>{
 const deckTop=.27+.10;
 // visual plank box receives y parent + h/2 -> top=.37; actor elev=.30 exactly
 const first=-b.half+.2;let last=first;for(let z=first;z<b.half;z+=.44)last=z;
 return {bridge:b.bx,deckTop,actorElev:.3,firstPlankMin:first-.2-.02,lastPlankMax:last+.2+.02,nominalHalf:b.half,railX:1.5,legalCenter:1.499};
});console.log('Silvan bridge deck vs actor',bridge);
console.log('Wetland explicit tree center shoreline signed afstand',[-146,-164,-186,-205,-232,-249,-266].map((z,i)=>{const x=embRoad(z)+[-12,-18,-14,-10,13,-15,-26][i];return {z,x,shore:channelShoreDistance(x,z),y:groundY(x,z),waterY:-.12}}));
const plants=meadowUnderstory();console.log('Embankment understory',plants.length,'wet centers',plants.filter(p=>channelW(p.z)>.001&&channelShoreDistance(p.x,p.z)<0).length,'centers within WALK',plants.filter(p=>Math.abs(p.x-embRoad(p.z))<4.4).length);
const gateZ=-263;console.log('Embankment gate foot overlap playable width',4.4-(4.6-.425),'player radius .38');console.log('Flood gauge center',embRoad(-38)+3.85,'WALK4.4');
console.log('Cave interact spawn/approaches',CAVE_FUNGI.map(o=>({id:o.id,stand:caveCanStand(o.inspect.x,o.inspect.z,.4),route:!!caveRouteToExit(o.inspect.x,o.inspect.z),y:caveFloorHeight(o.inspect.x,o.inspect.z)})),CAVE_DISCOVERIES.map(o=>({id:o.id,stand:caveCanStand(o.x,o.z,.4),route:!!caveRouteToExit(o.x,o.z)})));
let dif=0,where=null;
for(const [x,z] of CAVE_LAYOUT.tiles)for(let i=0;i<4;i++)for(let j=0;j<4;j++){const a=x-1+.5*i,b=z-1+.5*j,py=caveFloorHeight(a+.25,b+.25),meshY=(caveFloorHeight(a,b)+caveFloorHeight(a+.5,b+.5))/2;const d=Math.abs(py-meshY);if(d>dif){dif=d;where=[a+.25,b+.25,py,meshY]}}
console.log('cave continuous floor vs .5m grid diagonal midpoint max |delta|',dif,where);
let maxStand=0,maxAt=null,over05=0,over10=0,nStand=0;
for(const [x,z] of CAVE_LAYOUT.tiles)for(let i=0;i<4;i++)for(let j=0;j<4;j++){
 const a=x-1+.5*i,b=z-1+.5*j,mx=a+.25,mz=b+.25;
 if(!caveCanStand(mx,mz,.4))continue;
 const h=caveFloorHeight(mx,mz),mesh=(caveFloorHeight(a,b)+caveFloorHeight(a+.5,b+.5))/2,d=Math.abs(h-mesh);nStand++;
 if(d>.05)over05++;if(d>.10)over10++;if(d>maxStand){maxStand=d;maxAt={mx,mz,h,mesh};}
}
console.log('Cave WALKABLE midpoint samples',nStand,'>5cm',over05,'>10cm',over10,'max',maxStand,maxAt);
const maxRoadY=Math.max(...Array.from({length:143},(_,i)=>roadY(30-i)));
console.log('WetRoad crest max ground',maxRoadY,'lamp Y2 burial',maxRoadY-2,'dike roadY',groundY(embRoad(0),0));
