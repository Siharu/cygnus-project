// The first key is a layout slot. Only Low Water substitutes the art.
// Coordinates are measured on the trimmed ISO image, from the upper left.
export const waterfront = [
 // slot, sprite, height, horizontal pivot, pivot above base, lit windows
 ['bld_checkpoint_booth','lw_ferry_office',7.6,.50,.273,[[.302,.452]]],
 ['bld_utility_shed','lw_net_house',8.65,.50,.247,[[.384,.47]]],
 ['bld_maintenance_depot','lw_boatworks',9.85,.49,.32,[[.445,.612]]],
 ['bld_ruined_building','lw_terminal_ruin',10.75,.49,.29,[]],
 ['bld_water_tower','lw_brine_tank',11.9,.50,.161,[]],
 ['bld_watchtower','lw_harbour_beacon',13.5,.50,.126,[[.505,.263]]]
]
export async function loadWaterfront(T,images,meta){
 const local={...meta}
 const loader=new T.TextureLoader()
 await Promise.all(waterfront.map(async ([slot,name,height,ax,base,glows])=>{
  const key='bld_'+name
  if(!images[key]){
   const url=new URL('../../../assets/game/architecture/'+name+'/iso.png',import.meta.url)
   const tex=await loader.loadAsync(url.href)
   images[key]=tex.image
   tex.dispose()
  }
  const {width:w,height:h}=images[key]
  if(!(w>1&&h>1))throw new Error('Invalid Low Water image: '+name)
  local[slot]={key,height,base,w,h,ax,glows}
 }))
 return local
}
