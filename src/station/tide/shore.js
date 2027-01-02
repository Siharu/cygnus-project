import {shoreActors} from '../enemy_light.js'
import {shoreYaw,syncShoreLight} from './lighting.js'
import {layout} from './layout.js'
import {loadPortProps} from './low_water_plan.js'
import {loadWaterfront} from './low_water_art.js'
import {syncSkyUniforms,createSkyUniforms} from '../city_sea.js'
import {encounters} from './encounter.js'
import {gear} from './native.js'
import {scenery} from './scenery.js'
import {banks,surface} from './banks.js'
import {skyState} from './sky.js'

function random(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
const {sin}=Math
export async function buildShore({T,sc,IM,META={},id,api,read,portrait,makeCanvas}){
 const L=layout(id),{O}=L,group=new T.Group(),rng=random((id-2)*101)
 L.look={amb:[0,0,0],fogT:[0,0,0]}
 const salt=id===12,images={...IM}
 group.position.set(O,0,O);group.visible=false
 if(!read){
  const loader=new T.TextureLoader()
  await Promise.all(gear.map(async key=>{
   if(images[key])return
   const sheet=await loader.loadAsync(new URL('../../../assets/game/interior/'+key+'.png',import.meta.url).href)
   images[key]=sheet.image;sheet.dispose()
  }))
 }
 // Real Low Water shell art ships with its own directional atlas and props.
 // The injected rig-reader path is a source-test fixture without DOM image IO.
 if(salt&&!read){
  const loader=new T.TextureLoader()
  const [meta,atlas]=await Promise.all([
   loadWaterfront(T,images,META),
   images.lw_shells?Promise.resolve(null):loader.loadAsync(new URL('../../../assets/game/low_water/shells.png',import.meta.url).href),
   loadPortProps(T,images)
  ])
  META=meta
  if(atlas){images.lw_shells=atlas.image;atlas.dispose()}
 }
 const u=createSkyUniforms(T),{ground,water,uniforms,motion}=banks(T,group,L,images,u,api.surfaceShadowUniforms)
 const updateScenery=scenery(T,group,L,images,META,rng,uniforms,makeCanvas)
 // Reverse rain at the spillway, spores rising around the receivers.
 const dust=new Float32Array(720*3)
 for(let j=0;j<dust.length;j+=3){dust[j]=rng()*92-46;dust[j+1]=rng()*16;dust[j+2]=rng()*105-52}
 const motes=new T.BufferGeometry();motes.setAttribute('position',new T.BufferAttribute(dust,3))
 const specks=new T.Points(motes,new T.PointsMaterial({size:.064,color:salt?0x99cadd:0xffc591,transparent:true,opacity:.71,depthWrite:false}))
 group.add(specks)
 const objects=[{x:O,z:O+48,n:salt?'Back to the Embankment':'Back to Low Water',t:'f',to:salt?6:12}]
 if(salt)objects.push({x:O,z:O-48,n:'Follow the cable to the Listening Field',t:'f',to:13})
 for(const [x,z,n,line,key] of L.nodes)objects.push({x:x+O,z:z+O,n,t:'x',fn(){
  api.save(key);api.fx(0)
  const synced=!salt&&api.flags().tideWest&&api.flags().tideEast
  api.notify(line+(synced?(L.locked?' Signal logged. The north gate is sealed.':!api.flags().tideWitness?' Follow the cable north.':''):''))
 }})
 if(L.locked)objects.push({x:O,z:O-11.2,t:'x',n:'Inspect the locked checkpoint',fn:()=>api.notify('The barrier is chained shut. No way through here.')})
 else if(!salt)objects.push({x:O,z:O-47,t:'x',n:'Read the final entry',fn:()=>api.notify(api.flags().tideWitness?'010. Return confirmed. No departure recorded.':api.flags().tideEast&&api.flags().tideWest?'There are two signatures. They’re both mine.':'Two receivers. One on either bank.')})

 const image=portrait||(!salt&&!L.locked?await new T.TextureLoader().loadAsync(new URL('../../../assets/game/drifter_b8/signature-idle.webp',import.meta.url).href).then(tex=>tex.image):null)
 const hunt=await encounters(T,group,L,api,read,image)
 const lightHunt=shoreActors(T,group,L,uniforms)
 const area={...L,objects,group,hunt,ground,water,groundingFootprints:updateScenery.groundingFootprints,environmentObjects:updateScenery.environmentObjects,amb:[1.02,1.07,1.2],fog:0x405264,fogD:.008,skyYaw:shoreYaw,
  air:{shelter:.12,hiss:1,patter:.96,roar:salt?1.2:.7,wind:1.1},
  elev:()=>0,surfaceAt:(x,z)=>surface(L,x-O,z-O).road<1.85?'earth':'grass',
  waterAt:(x,z)=>surface(L,x-O,z-O).edge>.4?-.33:null,
  get skyMode(){
   const f=api.flags()
   if(L.locked)return 2
   return hunt.style||(salt?(f.tideGauge?4:f.tideWire?2:1):f.tideWitness?3:f.tideEast&&f.tideWest?5:2)
  },

  reset(){hunt.reset()},
  renderActors(renderer,camera){lightHunt.render(renderer,camera)},
  actorLightingDiagnostics(){return lightHunt.inspect()},
  setVisible(v){group.visible=v},
  update(t,cam,weather,tod,fog,P,dt,evade,shadows=true,reducedMotion=false,worldLight=null){
   syncSkyUniforms(u,tod,weather,t,fog)
   hunt.update(P,dt,evade)
   const {mode,weight}=skyState
   u.uWrong.value.set(mode,weight,skyState.t,skyState.reduced?1:0)
   motion.update(weather,t)
   syncShoreLight(uniforms,tod,weather,cam,L,shadows,worldLight)
   const warm=mode===8?1.1:mode===6?-.35:mode>=4?.86:mode===1?.16:0
   const c=warm*weight,shade=uniforms.shade.value
   shade.setRGB(shade.r*(1+.29*c),shade.g*(1-.31*c),shade.b*(1-.43*c))
   updateScenery(t,P,shade,weather)
   lightHunt(tod,weather,shadows,worldLight)
   const up=area.skyMode===4
   specks.material.color.setHex(up?0x07080c:salt?0x99cadd:0xffc591)
   for(let i=1;i<dust.length;i+=3)dust[i]=(dust[i]+dt*(up?7:.43)*(1+.3*sin(i)))%16
   motes.attributes.position.needsUpdate=true
  }}
 sc.add(group);return area
}
