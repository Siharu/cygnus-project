import {crossing} from './layout.js'
import {paintArt} from './art.js'
// Keep the rope and existing end-of-pier story note independent.
export function installCrossings(T,group,objects,x0,z0){
 for(const id of [16,14]){
  const q=crossing[id],isle=id===14
  objects.push({t:'f',to:id,n:q.label,x:x0+q.x,z:z0+q.z})
  const image=paintArt(isle?'skiff':'signal')
  const map=new T.CanvasTexture(image);map.magFilter=T.NearestFilter
  const material=new T.SpriteMaterial({map,alphaTest:.45,transparent:false})
  const s=new T.Sprite(material),h=isle?3.2:4.6
  s.scale.set(h*image.width/image.height,h,1)
  s.position.set(x0+(isle?6.8:q.x),h*(isle?.24:.46),z0+q.z+(isle?0:-1.3))
  group.add(s)
 }
}
