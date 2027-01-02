// The accessibility setting magnifies the actual isometric projection; it
// never changes perspective FOV, screen UI scale or the authored cinematics.
export const WORLD_ZOOM_MIN=1, WORLD_ZOOM_MAX=1.5;
export function clampWorldZoom(v){
 return Number.isFinite(v)?Math.max(WORLD_ZOOM_MIN,Math.min(WORLD_ZOOM_MAX,v)):WORLD_ZOOM_MIN;
}
export function shipExplorationZoom(map,covered){
 if(map===14||map===20)return 1.48;
 if([15,18,19,21,22,23].includes(map))return covered?1.90:1.48;
 return 1;
}
export function worldZoomForView(v,{perspective=false,cinematic=false,shipScale=1}={}){
 return perspective||cinematic?1:Math.min(2.35,clampWorldZoom(v)*shipScale);
}
// At default the fixed cutaway and mast composition are unchanged. As the
// visible area shrinks, follow the Drifter instead of a room-centred crop.
export function worldZoomFocus(baseX,baseZ,player,zoom){
 const weight=Math.min(1,Math.max(0,(clampWorldZoom(zoom)-1)/.5));
 return {x:baseX+(player.x-baseX)*weight,z:baseZ+(player.z-baseZ)*weight,weight};
}
export function worldZoomCompose(base,{meeting=1,caveReveal=0,portrait=false,ship=false}={}){
 base=ship?Math.max(1,Math.min(2.35,Number.isFinite(base)?base:1)):clampWorldZoom(base);
 if(caveReveal>0){
   const r=Math.min(1,Math.max(0,caveReveal));
   // The panoramic wide view is authored; magnification applies in normal
   // cave exploration and eases away only as the panorama fully opens.
   return (1+(base-1)*(1-r))*(1-(portrait?.28:.48)*r);
 }
 // An authored close-up must not multiply the accessibility crop and cut
 // an animal or dialogue partner out of the scene.
 return Math.max(base,meeting);
}
export function updateOrthographicZoom(cam,zoom){
 if(Math.abs(cam.zoom-zoom)<1e-7)return false;
 cam.zoom=zoom;cam.updateProjectionMatrix();return true;
}
