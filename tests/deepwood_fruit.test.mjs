import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {planDeepwoodFruit,planDeepwoodFruitCrownParts,createAppleLeafRegionGeometry} from '../src/station/deepwood_fruit.js';
import T from '../lib/three-r187/bootstrap.js';
import {DEEPWOOD_APPLE_ATLAS} from '../src/station/deepwood_apple_atlas.js';
import {planSolidTree} from '../src/station/deepwood_tree_mesh.js';
import {DEEPWOOD_FRUIT_TYPES,DEEPWOOD_FRUIT_IDS,DEEPWOOD_FRUIT_SITES,deepwoodForageType} from '../src/station/deepwood_fruit_data.js';
import {dwNearest,dwLakeDistance,dwElevation,dwClampLocal,dwRand,DW_PATHS} from '../src/station/deepwood_layout.js';
import {hasArt,kindOf} from '../src/station/story/items.js';
const asset=new URL('../assets/game/',import.meta.url);
test('wild fruit is distributed in natural trail-side habitats with clear interaction reach',()=>{
 const plans=planDeepwoodFruit();
 assert.equal(plans.length,DEEPWOOD_FRUIT_SITES.length);
 assert.deepEqual(plans,planDeepwoodFruit());
 assert.equal(new Set(plans.map(p=>p.species)).size,3);
 for(const p of plans){
  const n=dwNearest(p.x,p.z),a=dwClampLocal({x:p.ix,z:p.iz},.41);
  assert.ok(n.d>n.path.width+p.r+.28,p.id);
  assert.ok(dwLakeDistance(p.x,p.z)>p.r+1.69,p.id);
  assert.ok(Math.hypot(a.x-p.ix,a.z-p.iz)<.026,p.id);
  assert.ok(Math.hypot(p.x-p.ix,p.z-p.iz)>.8,p.id);
  assert.equal(p.gy,dwElevation(p.x,p.z));
  for(const q of plans)if(q!==p)assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>p.r+q.r+.64);
 }
 assert.ok(plans.some(p=>p.species==='apple'&&p.path==='lake'));
});
test('placement searches around existing tree and rock footprints even with dense wood',()=>{
 // Approximate crowding around the actual authored route, reserving the
 // centreline for travel. This is higher edge density than most normal glades.
 const r=dwRand(0x93dc),trees=[],rockSites=[];
 for(const path of DW_PATHS)for(let i=1;i<path.points.length;i++){
  const [ax,az]=path.points[i-1],[bx,bz]=path.points[i],dx=bx-ax,dz=bz-az,L=Math.hypot(dx,dz);
  for(let u=2;u<L;u+=3.8+3*r()){
   const a=ax+dx*u/L,b=az+dz*u/L;
   for(const side of [-1,1])if(r()<.78){
    const off=path.width+1.5+2.1*r(),q={x:a-dz/L*off*side,z:b+dx/L*off*side,r:.3+.35*r()};
    (r()<.17?rockSites:trees).push(q);
   }
  }
 }
 const sites=planDeepwoodFruit({trees,rockSites});
 assert.ok(sites.length>=9,sites.length+' reachable sites with crowding');
 assert.deepEqual(sites,planDeepwoodFruit({trees,rockSites}));
 for(const p of sites){
  for(const t of [...trees,...rockSites]){
    assert.ok(Math.hypot(p.x-t.x,p.z-t.z)>p.r+t.r+.25,p.id);
    assert.ok(Math.hypot(p.ix-t.x,p.iz-t.z)>.41+t.r+.25,p.id);
  }
 }
});
test('fruit defs are independent food items with native icons and silent species-specific regrowth',()=>{
 assert.equal(DEEPWOOD_FRUIT_IDS.length,3);
 for(const type of Object.values(DEEPWOOD_FRUIT_TYPES)){
  assert.ok(type.days>=2&&type.days<=4);
  assert.equal(kindOf(type.def),'Food');assert.equal(type.def.use.water,0);assert.ok(hasArt(type.id));
  const p=fs.readFileSync(new URL('props/'+type.id+'.png',asset));
  assert.equal(p.readUInt32BE(16),48);assert.equal(p.readUInt32BE(20),48);assert.equal(p[25],6);
 }
 assert.equal(deepwoodForageType('dw-apple-entry'),DEEPWOOD_FRUIT_TYPES.apple);assert.equal(deepwoodForageType('bad-id'),null);
 for(const def of DEEPWOOD_FRUIT_SITES)assert.equal(deepwoodForageType(def.id),DEEPWOOD_FRUIT_TYPES[def.species]);
 const manifest=JSON.parse(fs.readFileSync(new URL('deepwood_art/deepwood_fruit_manifest.json',asset),'utf8'));
 for(const row of manifest.rows){
  const [w,h]=row.size;assert.ok(row.fruitClusters>=12);
  for(const name of row.files){const p=fs.readFileSync(new URL('deepwood_art/'+name,asset));assert.equal(p.readUInt32BE(16),w);assert.equal(p.readUInt32BE(20),h);assert.equal(p[25],6);}
 }
});

test('each apple retains one interaction site/crown record and uses four different integrated scaffold-fed fruit parts',()=>{
 const sites=planDeepwoodFruit(),apples=sites.filter(p=>p.species==='apple');
 let siteCount=0;
 for(let i=0;i<apples.length;i++){
  const p=apples[i],tree=planSolidTree({...p,type:'sapling'},i);
  assert.equal(tree.crowns.length,1);
  const parts=planDeepwoodFruitCrownParts(p,tree.crowns[0]);assert.equal(parts.length,4);siteCount++;
  for(let j=1;j<4;j++){
   const l=tree.crowns[0].fruitLobes[j-1];assert.equal(parts[j].x,l.x);assert.equal(parts[j].h,l.h);assert.equal(parts[j].atlasCell,j);
   assert.ok(tree.branches.some(b=>b.cover===l));
  }
 }
 assert.equal(siteCount,apples.length);
 assert.ok(sites.filter(p=>p.species!=='apple').every(p=>planDeepwoodFruitCrownParts(p,null).length===1));
 const source=fs.readFileSync(new URL('../src/station/deepwood_fruit.js',import.meta.url),'utf8');
 // Every visual part receives the SAME material; the single record changes
 // the map on harvesting/regrowth, never spawning a new interaction.
 assert.match(source,/for\(const part of parts\)for\(let j=0;j<3;j\+\+\)/);
 assert.match(source,/new T.Mesh\(apple\?appleGeos\[part.atlasCell\]:geo,mat\)/);
 assert.match(source,/records.push\(\{site:p,mat,ripe:true\}\)/);
 assert.match(source,/r.mat.map=maps\[r.site.species\+\(ripe\?'-ripe':'-bare'\)\]/);
});

test('wild apple has a four-cell ripe/bare native atlas with isolated UV rectangles and sparse fruit',()=>{
 const m=JSON.parse(fs.readFileSync(new URL('deepwood_art/deepwood_fruit_manifest.json',asset),'utf8')).orchardAtlas;
 assert.deepEqual(m.size,DEEPWOOD_APPLE_ATLAS.size);
 assert.deepEqual(m.cells.map(c=>c.rect),DEEPWOOD_APPLE_ATLAS.cells);
 assert.equal(new Set(m.cells.map(c=>c.source)).size,4);
 assert.ok(m.cells.reduce((a,c)=>a+c.fruitClusters,0)<20);
 for(const file of m.files){const p=fs.readFileSync(new URL('deepwood_art/'+file,asset));assert.equal(p.readUInt32BE(16),m.size[0]);assert.equal(p.readUInt32BE(20),m.size[1]);assert.equal(p[25],6);}
 for(let i=0;i<4;i++){
  const [x,y,w,h]=m.cells[i].rect,[W,H]=m.size,g=createAppleLeafRegionGeometry(T,i),uv=g.attributes.uv;
  for(let j=0;j<uv.count;j++){assert.ok(uv.getX(j)>x/W&&uv.getX(j)<(x+w)/W);assert.ok(uv.getY(j)>1-(y+h)/H&&uv.getY(j)<1-y/H);}
  for(let j=i+1;j<4;j++){const [X,Y,U,V]=m.cells[j].rect;assert.ok(x+w+8<X||X+U+8<x||y+h+8<Y||Y+V+8<y,'transparent atlas gutters');}
 }
});
