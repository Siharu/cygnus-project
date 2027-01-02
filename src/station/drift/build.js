import {shorePlates,shoreDepth,shoreNormalData,cutPlate} from './littoral.js'
import {REEF_ID,ISLAND_REEF_GATE,ISLAND_REEF_RETURN} from './reef_layout.js'
import {buildShip} from './ship.js'
import {isShipDeck} from './decks.js'
import {layout,generator} from './layout.js'
import {paintArt} from './art.js'
import {banks,surface} from '../tide/banks.js'
import {scenery} from '../tide/scenery.js'
import {shoreYaw,syncShoreLight} from '../tide/lighting.js'
import {syncSkyUniforms,createSkyUniforms} from '../city_sea.js'

function rail(T,group){
 const points=[],colors=[]
 function strip(x,z,w,h,c){
  for(const [u,v] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
   points.push(x+w*u,-.016+(w>2?.009:0),z+h*v);colors.push(...c)
  }
 }
 const rng=generator(195)
 for(const [left,right,z] of [[-75,74,0],[-58,-8,-5.9],[15,49,-5.9]]){
  for(let i=left;i<right;i+=.84){
   let k=.12+rng()*.12
   strip(i,z-1.24+rng()*.17,.26,2.43,[k,k*.74,k*.56])
  }
  for(let r of [-.82,.82]){
   strip(left,z+r-.08,right-left,.17,[.34,.2,.12])
   strip(left,z+r-.08,right-left,.052,[.69,.55,.36])
  }
 }
 const geo=new T.BufferGeometry()
 for(const [k,data] of [['position',points],['color',colors]])geo.setAttribute(k,new T.Float32BufferAttribute(data,3))
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
 const tracks=new T.Mesh(geo,mat)
 tracks.name='Switch rails';group.add(tracks)
 return mat
}
// All connected decks reuse texture objects. A rejected decode clears the
// promise so a later entry can retry; test canvases remain isolated.
let shipTexturePromise=null
function shipTextures(T){
 if(!shipTexturePromise){
  const loader=new T.TextureLoader()
  shipTexturePromise=Promise.all(['ship_panels_native.png','ship_5d_atlas.png','ship_maritime_atlas.png'].map(k=>loader.loadAsync(new URL('../../../assets/game/drift/'+k,import.meta.url).href))).catch(e=>{shipTexturePromise=null;throw e})
 }
 return shipTexturePromise
}
export async function buildDrift({T,sc,IM,META={},id,api,makeCanvas,qualityTier=1}){
 if(id===REEF_ID){const {buildReef}=await import('./reef_native.js');return buildReef({T,sc,IM,api,makeCanvas,qualityTier});}
 if(id===14||isShipDeck(id)){
  const [atlas,fitted,marine]=makeCanvas?[null,new T.Texture(),new T.Texture()]:await shipTextures(T);
  return buildShip({T,sc,IM,id,api,makeCanvas,atlas,fitted,marine});
 }
 const L=layout(id),{O,isle}=L,group=new T.Group(),images={...IM}
 // Import Codex's 64-view original art; retain the existing physical
 // placement, collision and shared light receiver path. Each world prop
 // selects its orientation once; no view-dependent relocation.
 if(isle){
  const [plates,depth,normalData]=await Promise.all([shorePlates(T,IM,makeCanvas),shoreDepth(T,IM,makeCanvas),shoreNormalData(T,IM,makeCanvas)]),seen={}
  images.shore_shapes=normalData.shapes
  const kinds={arch:0,pier:1,violet:2,coral:3,wreck:4,bell:5,vent:6,reel:7}
  for(const row of L.decor){
   const key=row[0],k=kinds[key];if(k==null)continue
   const face=((seen[key]??0)*3)%8;seen[key]=(seen[key]??0)+1
   row[0]=key+'_'+face;row[4]=.2625;row[8]=false
   images['drift_'+row[0]]??=cutPlate(plates,k,makeCanvas,face)
   images['drift_'+row[0]+'_depth']??=cutPlate(depth,k,makeCanvas,face)
   if(normalData.normals)images['drift_'+row[0]+'_normal']??=cutPlate(normalData.normals,k,makeCanvas,face)
  }
 }
 for(const [name] of L.decor)images['drift_'+name]??=paintArt(name,makeCanvas)
 if(!isle&&!images.whiteboard){
  const loader=new T.TextureLoader()
  await Promise.all(['whiteboard','transmitter_cabinet'].map(async k=>{
   const tex=await loader.loadAsync(new URL('../../../assets/game/interior/'+k+'.png',import.meta.url).href)
   images[k]=tex.image;tex.dispose()
  }))
 }
 group.position.set(O,0,O);group.visible=false
 const sky=createSkyUniforms(T),{ground,water,uniforms,motion}=banks(T,group,L,images,sky,api.surfaceShadowUniforms)
 const sprites=scenery(T,group,L,images,META,generator(id-4+941),uniforms,makeCanvas)
 const tracks=isle?null:rail(T,group)
 const flags=()=>api.flags()
 const power=()=>flags().railNorth&&flags().railSouth
 const objects=[{x:O+L.entry[0],z:O+L.entry[1],t:'f',to:isle?14:2,n:isle?'Return to the ship':'Follow the rails back to the city'}]
 if(id===17)objects.push({...ISLAND_REEF_GATE,t:'f',to:REEF_ID,n:'Dive into Lantern Reef'});
 for(const [x,z,n,text,key] of L.nodes)objects.push({x:x+O,z:z+O,n,t:'x',fn(){
  if(key==='railSignal'&&!power()){api.notify(text);return}
  api.save(key)
  const aligned=flags().glassEast&&flags().glassWest
  api.notify(key==='railSignal'?'The signal is green. Something across the water flashed back.':
   key==='glassFault'&&aligned?'Both seams lead here. There’s a third sound below us.':
   key==='railNorth'||key==='railSouth'?power()?'Both circuits are live. Try the end signal to the east.':text:text)
 }})
 const light=new T.Mesh(new T.PlaneGeometry(.39,.39),new T.MeshBasicMaterial({color:0x79ffd2,depthTest:true,transparent:true,depthWrite:false}))
 if(!isle){light.position.set(72,3.6,2.7);light.rotation.set(-Math.atan(Math.SQRT1_2),Math.PI/4,0,'YXZ');group.add(light)}
 const dust=new Float32Array(480*3),rnd=generator(119)
 const flecks=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(dust,3)),new T.PointsMaterial({color:0xb5e8f9,size:.062,transparent:true,depthWrite:false}))
 if(isle){for(let i=0;i<480;i++){
  const [,x,z,h]=L.decor[1+Math.floor(rnd()*(L.decor.length-1))]
  dust[3*i]=x+rnd()*6-3;dust[3*i+1]=(L.elevation?.(x,z)??0)+rnd()*h;dust[3*i+2]=z+rnd()*6-3
 }group.add(flecks)}
 const area={...L,...(id===17?{arrivals:{...L.arrivals,[REEF_ID]:ISLAND_REEF_RETURN}}:{}),ground,water,objects,group,groundingFootprints:sprites.groundingFootprints,skyYaw:shoreYaw,skyMode:0,
  amb:[.94,1,1.08],fog:isle?0x586f84:0x746c61,fogD:.009,air:{shelter:.06,hiss:1,patter:.97,roar:isle?1.2:.5,wind:1},
  elev:(x,z)=>L.elevation?.(x-O,z-O)??0,surfaceAt:(x,z)=>!isle&&Math.abs(z-O)<2?'asphalt':L.road(x-O,z-O)<2?'earth':isle&&L.elevation(x-O,z-O)>.2?'rock':'grass',
  waterAt:(x,z)=>surface(L,x-O,z-O).edge>.41?-.33:null,
  setVisible(v){group.visible=v},
  update(t,cam,weather,tod,fog,P,dt,evade,shadows=true,reducedMotion=false,worldLight=null){
   syncSkyUniforms(sky,tod,weather,t,fog);motion.update(weather,t)
   syncShoreLight(uniforms,tod,weather,cam,L,shadows,worldLight)
   const shade=uniforms.shade.value
   sprites(t,P,shade,weather)
   if(isle){
    flecks.material.opacity=.56+.25*Math.sin(t*.93)
    flecks.position.y=.6+.45*Math.sin(t*.55)
   }else{
    tracks.color.copy(shade);light.visible=!!flags().railSignal
   }
  }}
 sc.add(group);return area
}
