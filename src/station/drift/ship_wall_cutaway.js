// Full-height bulkheads remain solid; only their upper visible portion is cut away.
// The local camera ray and player room determine the cut, independent of collision.
export const WALL_CUT_HEIGHT=.88
export function wallCutawayDecision(bounds,focus,dir,mode=1){
 if(mode===2)return true
 if(mode===0)return false
 const [x,z,hw,hd]=bounds,alongX=hw>=hd
 const d=alongX?dir.z:dir.x
 if(Math.abs(d)<.12)return false
 const t=((alongX?z:x)-(alongX?focus.z:focus.x))/d
 const other=alongX?focus.x+t*dir.x-x:focus.z+t*dir.z-z
 return t>.025&&t<29&&Math.abs(other)<(alongX?hw:hd)+5.3
}
export function createWallView(T){
 const focus=new T.Vector2(),direction=new T.Vector2(0,1),mode={value:1}
 const uniforms={uWallFocus:{value:focus},uWallDir:{value:direction},uWallMode:mode}
 function bind(material){
  material.customProgramCacheKey=()=> 'ship-wall-cutaway-v1'
  material.onBeforeCompile=s=>{
   Object.assign(s.uniforms,uniforms)
   s.vertexShader='attribute vec4 wallInfo;attribute float wallCap;varying vec4 vWallInfo;varying vec3 vWallPos;varying float vWallCap;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWallInfo=wallInfo;vWallPos=position;vWallCap=wallCap;')
   s.fragmentShader='uniform vec2 uWallFocus;uniform vec2 uWallDir;uniform float uWallMode;varying vec4 vWallInfo;varying vec3 vWallPos;varying float vWallCap;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
     bool alongX=vWallInfo.z>=vWallInfo.w;
     float den=alongX?uWallDir.y:uWallDir.x;
     float t=0.;float other=1000.;
     if(abs(den)>=.12){
      t=((alongX?vWallInfo.y:vWallInfo.x)-(alongX?uWallFocus.y:uWallFocus.x))/den;
      other=alongX?uWallFocus.x+t*uWallDir.x-vWallInfo.x:uWallFocus.y+t*uWallDir.y-vWallInfo.y;
     }
     bool cut=uWallMode>1.5||(uWallMode>.5&&abs(den)>=.12&&t>.025&&t<29.&&abs(other)<(alongX?vWallInfo.z:vWallInfo.w)+5.3);
     if(vWallCap>.5&&!cut)discard;
     if(vWallCap<.5&&cut&&vWallPos.y>.88)discard;
    `)
  }
 }
 return {bind,set(camera,target,how=1){
   focus.set(target.x,target.z)
   direction.set(camera.x-target.x,camera.z-target.z)
   if(direction.lengthSq()<.0001)direction.set(0,1);else direction.normalize()
   mode.value=how
 },uniforms}
}
