// The authored Codex offshore loop is a compatible expansion of map 17,
// not a replacement of the original landing. Keep this module pure so the
// environment, collision and renderer share exactly one survey envelope.
export const ISLAND_ORIGIN=18000
export const ISLAND_HALF=186
export const ISLAND_SPAN=420
export const ISLAND_BOUNDS=Object.freeze({x0:ISLAND_ORIGIN-ISLAND_HALF,x1:ISLAND_ORIGIN+ISLAND_HALF,z0:ISLAND_ORIGIN-ISLAND_HALF,z1:ISLAND_ORIGIN+ISLAND_HALF})

export const ISLAND_OUTER_PATHS=[
 [[-84,11],[-133,27],[-159,-15],[-142,-87],[-99,-127],[-32,-133],[0,-165],[67,-148],[141,-94],[161,-42],[143,3],[90,19]],
 [[-142,-87],[-76,-65]],[[-32,-133],[6,-98]],[[72,-63],[141,-94]],
 [[-49,31],[-101,80],[-117,120],[-69,151],[-14,143],[0,110]],
 [[-133,27],[-101,80]],[[0,110],[51,142],[105,106],[132,67],[90,19]],[[38,44],[79,81],[105,106]]
]
export const ISLAND_OUTER_LOBES=[
 [-124,-24,48,84],[-91,-105,68,37],[-8,-134,98,42],[99,-90,64,56],
 [142,-24,31,59],[-81,106,49,56],[-23,134,42,27],[80,102,49,53],[113,55,43,39]
]
// Native painted landforms recovered from the offshore candidate. No new
// story flags or interactable evidence; these are physical scenic landmarks.
export const ISLAND_OUTER_SIGHTS=[
 ['wreck',-6,-173,21],['rib',-128,113,23],['wreck',-102,72,17],['husk',-148,-42,18],
 ['bell',132,-100,17],['rib',106,96,18],['spindle',-151,-91,20],
 ['rib',-108,-129,21],['spindle',78,-154,21],['wreck',48,133,14],
 ['bell',-65,142,20],['husk',152,-51,17],['rib',-29,-143,17]
]
// These are authored approach reservations, NOT unlocked exits. The future
// cave/reef integration may reuse these positions without changing legacy
// observations, the tender or this island's route graph.
export const ISLAND_RESERVED_APPROACHES=Object.freeze([
 {x:0,z:101,to:26}, {x:-15,z:62,to:24}, {x:-142,z:-87,to:24}, {x:141,z:-94,to:24}
].map(Object.freeze))
export const ISLAND_VISTAS=Object.freeze([
 {x:-117,z:120,name:'Western rib flats'}, {x:-142,z:-87,name:'Bell sink approach'},
 {x:0,z:-165,name:'Northern wreck crown'}, {x:141,z:-94,name:'Split chimney approach'},
 {x:105,z:106,name:'Eastern tide shelf'}
].map(Object.freeze))
const sat=x=>Math.min(1,Math.max(0,x))
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const bump=(x,z,u,v,w,h)=>Math.exp(-(((x-u)/w)**2+((z-v)/h)**2))
// Only the newly emerged shelves rise. Fade across both the original
// coastline and the new shoreline; preserve old-save ground exactly. All
// character contacts and cutout feet consume this analytic height.
export function islandElevation(x,z,shore,legacyShore){
 const newLand=smooth(0,17,legacyShore)*smooth(.5,20,-shore)
 if(newLand===0)return 0
 const west=bump(x,z,-137,-51,30,64)*(3.6+1.4*Math.cos(z*.065))
 const crown=bump(x,z,-7,-146,67,31)*4.3
 const east=bump(x,z,127,-53,41,57)*(3.8+.9*Math.sin(z*.077))
 const flats=bump(x,z,-82,110,58,38)*1.05+bump(x,z,99,90,45,49)*1.3
 const ripple=.24*(1+Math.sin(x*.12+z*.09)*Math.cos(z*.10-x*.06))
 return newLand*Math.max(0,west+crown+east+flats+ripple)
}
// Keep narrow corridors clear around future passage arrivals. Spatial
// bucket cells contain expanded footprints, so lookup remains local even in
// a large island with hundreds of collidable boulders.
export function indexIslandSolids(solids,step=10){
 const bins=new Map()
 for(const s of solids){
  const [x,z,rx,rz]=s
  for(let i=Math.floor((x-rx-2)/step);i<=Math.floor((x+rx+2)/step);i++)
   for(let j=Math.floor((z-rz-2)/step);j<=Math.floor((z+rz+2)/step);j++){
    const k=i+','+j
    if(!bins.has(k))bins.set(k,[])
    bins.get(k).push(s)
   }
 }
 return(x,z,r=.4)=>r>2?solids:bins.get(Math.floor(x/step)+','+Math.floor(z/step))||[]
}
