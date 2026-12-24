// The existing painted shore and deck are left alone. Match physical
// foot contacts to their authored extents; damp sand remembers footsteps
// until waves wash them away. The GPU foam has finer noise than this broad
// contact envelope, which is intentionally not a second water simulation.
// Shared by the existing visual deck and this contact envelope: deck begins
// nine metres inland of mean water level. Never estimate it from the foam.
export const CITY_PIER_INLAND_METERS=9;
export function cityShoreContact(x,z,shore,origin={x:0,z:0}) {
 const lx=x-origin.x,lz=z-origin.z;
 const onPier=Math.abs(lx)<=shore.pierW+1e-7&&lz>=shore.water-CITY_PIER_INLAND_METERS&&lz<=shore.pierEnd;
 if(onPier)return {surface:'board',wetness:0,wash:0,submerged:false};
 if(lz<shore.sand)return {surface:lz<-230?'earth':'asphalt',wetness:0,wash:0,submerged:false};
 const coast=shore.water+.9+Math.sin(x*.13)*.75+Math.sin(x*.047+2)*.55;
 const dist=coast-lz,clamp=v=>Math.max(0,Math.min(1,v));
 if(dist<-.65)return {surface:'wet',wetness:1,wash:1,submerged:true};
 return {surface:'sand',wetness:clamp((4.5-dist)/4.5),wash:clamp((2.8-dist)/2.8),submerged:false};
}
