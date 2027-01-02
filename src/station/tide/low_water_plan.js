// Local X east, Z south. Painted front walls face +Z. Keep approaches
// separate from the electrical leads that identify the main quest routes.
export const sites=[
 // layout slot, centre, usable frontage, road junction
 ['bld_checkpoint_booth',-6,35, -6,38.8, 0,41],
 ['bld_utility_shed',28,24, 27,27.8, 27,32],
 ['bld_maintenance_depot',-28,10, -28,14, -19,16],
 ['bld_ruined_building',25,-22, 25,-15.6, 18,-15.6],
 ['bld_water_tower',-28,-37, -28,-33.8, -32,-31],
 ['bld_watchtower',-6,-43, -6,-40, 0,-37]
]
export const portFixtures={
 lw_timetable:[1.84,.50,.10,.46],lw_bench:[2.28,.5,.20,.65],lw_scale:[1.18,.50,.19,.42],
 lw_rope:[1.08,.5,.35,0],lw_ring:[1.38,.5,.12,.37],lw_traps:[1.67,.5,.21,.49],
 lw_bollard:[.87,.5,.26,.31],lw_winch:[1.63,.5,.20,.52],lw_control:[1.32,.5,.12,.45]
}
const dressing=[
 // The scale, baggage and ticket window share the paved luggage drop.
 ['lw_scale',-8.45,38.85],['crate_wood_closed',-9.42,39.38],['pallet',-9.7,39.5],
 ['lw_timetable',-2.24,36.3],['lw_bench',-2.21,38.57],
 // A net-mending platform at the side of the hut. Clear steps to the west.
 ['lw_traps',30.4,28.25],['lw_traps',31.72,28.05],['lw_rope',30.22,29.22],
 ['lw_bollard',33.55,28.4],['lw_ring',33.35,27.31],['barrel_metal_rust',31.86,26.72],
 // Winch, fairlead and rope along one side of the haul-out. Keep the centre clear.
 ['lw_winch',-31.46,16.3],['lw_rope',-32.62,16.65],['barrel_metal_rust',-33.38,15.42],
 ['lw_bollard',-31.46,20.6],['lw_bollard',-24.54,20.6],['lw_ring',-32.39,19.67],
 // Waiting bays either side of the walk to the terminal. Timetable is a quest prop.
 ['lw_bench',21.1,-13.73],['lw_bench',21.1,-11.27],['lw_scale',28.7,-16.68],
 ['crate_stack',29.83,-16.58],['crate_wood_closed',29.4,-15.53],
 // Panel beside the tank, linked to the gauge. No loose coils by the lighthouse.
 ['lw_control',-25.3,-34.1],['barrel_metal_rust',-24.65,-35.36],
 ['lw_ring',-8.6,-40.25]
]
// Worn pads and paired slipway tracks use existing terrain textures and lighting.
const pads=[
 [-8.45,39.34,1.96,1.08],[-2.13,37.52,1.05,2.66],
 [31.8,28.05,2.53,1.69],[-31.98,16.24,2.19,1.22],
 [21.2,-13.45,1.34,2.28],[29.22,-16.29,1.82,1.37],
 [-25.24,-34.76,1.17,1.76],[-28,17.52,4.13,4.32]
]
export function portWear(x,z,weights){
 let w=0
 for(const [u,v,a,b] of pads){
  const edge=Math.max(Math.abs(x-u)-a,Math.abs(z-v)-b)
  if(edge<.65)w=Math.max(w,Math.min(1,.62-edge+.12*Math.sin(5*x+3*z)))
 }
 if(w<=0)return 1
 weights[weights.length-3]=Math.max(weights.at(-3),w)
 weights[weights.length-1]=Math.max(weights.at(-1),w*.82)
 const tracks=x>-32&&x<-24&&z>13&&z<22?Math.max(0,1-Math.abs(Math.abs(x+28)-1.45)*1.8):0
 return 1-w*(.065+.34*tracks)
}
// Ground-level links share the cable mesh, without extra draw calls.
export function portLines(wire,colors){
 function line(points,width,colour){
  for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[u,v]=points[i],l=Math.hypot(v-z,u-x)
   const a=width*(v-z)/l,b=width*(x-u)/l
   for(const [X,Z,k] of [[x,z,1],[x,z,-1],[u,v,1],[u,v,1],[x,z,-1],[u,v,-1]]){
    wire.push(X+a*k,-.008,Z+b*k);colors.push(...colour)
   }
  }
 }
 const iron=[.071,.061,.049],rope=[.31,.22,.13]
 line([[-31.46,16.3],[-31.4,17],[-31.5,18],[-31.46,20.6]],.045,rope)
 line([[30.22,29.22],[31,29.54],[32,29.61],[33.55,28.4]],.037,rope)
 line([[-25.3,-34.1],[-25.3,-33.23],[-27.8,-32.77],[-30.32,-33.05],[-32,-32.32]],.062,iron)
 for(const x of [-29.45,-26.55]){
  line([[x,13.27],[x,21.7]],.095,iron)
  line([[x+.042,13.27],[x+.042,21.7]],.024,[.42,.35,.25])
 }
}
export function planPort(structures,props,segments,zones){
 const leads=[[[0,48],[0,50]],[[0,-48],[0,-50]]]
 for(const [key,x,z,px,pz,jx,jz] of sites){
  const s=structures.find(q=>q[0]===key)
  if(!s)throw Error('Unrecognized Low Water layout: '+key)
  s[1]=x;s[2]=z
  leads.push([[px,pz],[px,jz],[jx,jz]])
 }
 // Short back lane for the staff door and a slipway to launch boats.
 leads.push([[0,31],[-6,31]], [[-28,16],[-28,20.6]],[[18,-15.6],[18,-16]])
 for(const line of leads)for(let i=1;i<line.length;i++){
  const [x,z]=line[i-1],dx=line[i][0]-x,dz=line[i][1]-z
  if(dx||dz)segments.push({x,z,dx,dz,inv:1/(dx*dx+dz*dz)})
 }
 // The walkable bank follows the rear walls as well as the forecourts.
 zones.push([-5,36,7.9],[-5,41,5.2],[28,24,6.9],[29,29,6.4],
  [-31,10,6.7],[-25,11,7.4],[-28,16,7.4],
  [23,-22,7.9],[27,-22,7.9],[25,-16,7.7],
  [-28,-36,6.6],[-6,-42,6.2])
 const keep=props.filter(([k])=>['street_lamp','whiteboard','transmitter_cabinet','cable_bundle'].includes(k))
 for(const p of keep)if(p[0]==='whiteboard'){p[0]='lw_timetable';p[2]-=.55}
 for(const p of keep)if(p[0]==='transmitter_cabinet')p[2]-=.48
 for(const p of keep)if(p[0]==='street_lamp'&&p[1]===-20&&p[2]===-12)p[1]=-18.25
 props.splice(0,props.length,...keep,...dressing.map(d=>d.slice()))
}
export async function loadPortProps(T,images){
 const loader=new T.TextureLoader()
 await Promise.all(Object.keys(portFixtures).map(async key=>{
  if(images[key])return
  const url=new URL('../../../assets/game/low_water/'+key.slice(3)+'.png',import.meta.url)
  const tex=await loader.loadAsync(url.href)
  images[key]=tex.image
  tex.dispose()
 }))
}
