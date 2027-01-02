// Shared by the game and review build. The base game's sprites use 45° yaw and
// atan(1/sqrt(2)) elevation. Keep their painted ground anchors in that plane.
export const isoYaw=Math.PI/4,isoElevation=Math.atan(Math.SQRT1_2)
export function isoFacing(x,z){
 return (8+Math.round(Math.atan2(x-z,-(x+z)/Math.sqrt(3))*4/Math.PI))%8
}
export function isoMove(right,down){
 const d=Math.hypot(right,down)
 return d?{x:(right+down)*Math.SQRT1_2/d,z:(down-right)*Math.SQRT1_2/d}:{x:0,z:0}
}
export function isoRotation(T){
 return new T.Quaternion().setFromEuler(new T.Euler(-isoElevation,isoYaw,0,'YXZ'))
}
// Assets already in the boot image bank. Only the four small items from
// the relay interior kit load on the first visit to the branch.
export const gear=['transmitter_cabinet','cable_bundle','whiteboard','desk_radio']
export const buildings={
 bld_checkpoint_booth:[3,3,8.2],bld_utility_shed:[3,3,7.4],
 bld_water_tower:[2.4,2.4,15.5],bld_watchtower:[2.2,2.2,13.5],
 bld_maintenance_depot:[6,3.2,9.2],bld_ruined_building:[5,4.5,10.5],
 bld_relay_station:[3.2,3.2,24]
}
// Place each footprint off the through route. The terrain and collision
// functions read the same positions as the sprite batch.
export function landmarks(id,open){
 return id===12?[
  ['bld_checkpoint_booth',-6.6,37],['bld_water_tower',-29,-37],
  ['bld_utility_shed',29,26],['bld_maintenance_depot',-25,14],
  ['bld_ruined_building',25,-11],['bld_watchtower',-5.9,-44]
 ]:[
  ['bld_utility_shed',-6.9,33],['bld_watchtower',9.1,32],
  ['bld_relay_station',-35.6,-32.5],['bld_relay_station',26,-33.7],
  ['bld_ruined_building',-30,3],['bld_maintenance_depot',29,11],
  open?['bld_checkpoint_booth',-6,-47]:['bld_checkpoint_booth',-.7,-15.8]
 ]
}
import {portFixtures} from './low_water_plan.js'
export const fixtures={...portFixtures,
 street_lamp:[4.3*69/135,50.5/69,.08,.22],crate_stack:[1.55,.498,.3113,.56],
 crate_wood_closed:[1.25,.3902,.2884,.47],barrel_metal_rust:[.85,.5,.1621,.31],
 bench_wood_se:[2.15,.5022,.2797,.52],pallet:[1.55,.5,.4236,0],
 transmitter_cabinet:[1.95,.5,.16,.66],whiteboard:[2.65,.5,.2832,.65],
 desk_radio:[2.8,.5,.24,.75],cable_bundle:[1.65,.5,.5,0]
}
export function furnishings(id,nodes,open){
 const f=id===12?[
  ['crate_stack',-3.4,41],['barrel_metal_rust',-2.3,41.5],['pallet',-3,42.5],
  ['crate_wood_closed',-4.8,33],['bench_wood_se',3,39],['crate_stack',28.5,31],
  ['barrel_metal_rust',30,30.5],['pallet',29,32],['crate_stack',-21.8,18.5],
  ['barrel_metal_rust',-23,18.8],['barrel_metal_rust',-28,-31],
  ['crate_stack',-3,-40],['pallet',-2.5,-38.7],['crate_wood_closed',2.9,-45]
 ]:[
  ['bench_wood_se',-3.4,37],['pallet',-2.8,35],['crate_wood_closed',-3.9,35.5],
  ['barrel_metal_rust',-4,36.6],['crate_stack',-34,-27],['pallet',29,-29],
  ['barrel_metal_rust',32.8,-29],['bench_wood_se',3,4.6],['crate_stack',23,8],
  ['barrel_metal_rust',22,8.6],open?['desk_radio',0,-47.7]:['crate_stack',-3.9,-12.4]
 ]
 const lamps=id===12?[[2.8,43],[-3.1,34],[11,30],[29,34],[-16,22],[-20,-12],[-34,-29],[17,-18],[2.9,-30],[2.9,-45],[-6,2],[8,-3]]:[[3.1,43],[-3,31],[-17,24],[20,19],[-28,-13],[27,-18],[-33.5,-25.8],[33,-26],[2.6,1],open?[2.9,-46]:[3.2,-11.9],[-15,7],[14,8]]
 for(const [x,z] of lamps)f.push(['street_lamp',x,z])
 for(const [x,z,,,k] of nodes){
  f.push([k==='tideFerry'?'whiteboard':k==='tideLog'?'desk_radio':'transmitter_cabinet',x,z-.84])
  if(k!=='tideFerry')f.push(['cable_bundle',x+1.22,z-.44])
 }
 return f
}

// The original freighter lies beyond the exposed west bank, in open water.
export const mooring={x:-43,z:6,yaw:1.25}
