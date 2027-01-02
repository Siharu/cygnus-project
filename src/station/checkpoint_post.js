import {tagStaticShadow} from '../env/shadow_casters.js';

// Native geometry, replacing only the exterior checkpoint cabin. The game
// retains GEO's existing floor footprint, barrier pivot and interior route.
export const CHECKPOINT_POST=Object.freeze({width:3.02,depth:3.02,wallHeight:3.52,
 floor:0.18,windowSill:1.30,windowTop:2.88,roof:3.70,footprintHalf:2.4*.0125/.019,
 doorFacing:'+X',atlasTiles:16});
const atlasURL=new URL('../../assets/game/checkpoint_post/atlas.png',import.meta.url).href;

export function buildCheckpointPost(T,texture,x,z){
 const root=new T.Group();root.name='Station 01 checkpoint post';root.position.set(x,0,z);
 texture.magFilter=T.NearestFilter;texture.minFilter=T.NearestMipmapLinearFilter;texture.colorSpace=T.SRGBColorSpace;
 const P=[],N=[],UV=[];
 // Material atlas cells have extruded gutters. Every structural face is a
 // real surface; no painted window or facade is projected to the camera.
 function shape(g,at,tile,yaw=0){
   const m=new T.Matrix4().makeRotationY(yaw);m.setPosition(...at);
   const ng=new T.Matrix3().getNormalMatrix(m),b=g.index?g.toNonIndexed():g;
   const p=b.attributes.position,n=b.attributes.normal,u=b.attributes.uv,v=new T.Vector3();
   for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(m);P.push(v.x,v.y,v.z);
     v.fromBufferAttribute(n,i).applyMatrix3(ng).normalize();N.push(v.x,v.y,v.z);
     UV.push((128*(tile%4)+4+120*u.getX(i))/512,1-(128*Math.floor(tile/4)+4+120*(1-u.getY(i)))/512);
   }
   if(b!==g)b.dispose();g.dispose();
 }
 const box=(w,h,d,cx,y,cz,tile,yaw=0)=>shape(new T.BoxGeometry(w,h,d),[cx,y,cz],tile,yaw);
 // coordinate convention for all facades: u horizontal, n exterior normal.
 const sides=[
   {p:(u,y,n)=>[u,y,n],yaw:0},
   {p:(u,y,n)=>[n,y,-u],yaw:Math.PI/2},
   {p:(u,y,n)=>[-u,y,-n],yaw:Math.PI},
   {p:(u,y,n)=>[-n,y,u],yaw:-Math.PI/2}
 ];
 const F=(side,u,y,n,w,h,d,t)=>{let s=sides[side];box(w,h,d,...s.p(u,y,n),t,s.yaw)};
 const half=1.51,sill=1.30,top=2.88;
 box(3.14,.17,3.14,0,.085,0,5);
 box(2.99,.10,2.99,0,.19,0,10);
 // continuous corner pillars, lower and upper bands with true holes for panes.
 for(const ax of [-1,1])for(const az of [-1,1])
   box(.17,3.22,.17,ax*1.43,1.77,az*1.43,4);
 const panes=[];
 function frameWindow(side,u,w){
   const n=half,mid=(sill+top)/2,h=top-sill;
   // recessed lower and top rail, upright bars, real framing;
   // the gap through the wall remains open onto inset furniture.
   F(side,u,sill-.027,n+.025,w+.06,.12,.16,4);
   F(side,u,top+.026,n+.025,w+.06,.12,.16,4);
   for(const e of [-w/2,w/2])F(side,u+e,mid,n+.02,.095,h,.15,3);
   F(side,u,mid,n+.038,.065,h,.105,3);
   F(side,u,mid+.14,n+.04,w,.065,.10,3);
   F(side,u,sill+.015,n+.07,w+.10,.055,.23,4);
   for(const a of [-1,1]){
     const s=sides[side];const m=new T.Mesh(new T.PlaneGeometry(w*.5-.07,h-.1),
       new T.MeshLambertMaterial({color:0x7d9ba0,transparent:true,opacity:.21,side:T.DoubleSide,depthWrite:false}));
     m.position.set(...s.p(u+a*w*.25,mid,n-.028));m.rotation.y=s.yaw;m.renderOrder=2;m.name='Glass pane';
     panes.push(m);
   }
 }
 function bands(side){
   F(side,0,0.74,half,2.78,1.06,.13,0);
   F(side,0,3.20,half,2.78,.53,.13,1);
   F(side,0,.24,half,2.78,.09,.16,6);
 }
 // Road-facing +Z and yard-facing -X get two wide panes each.
 for(const side of [0,3]){
   bands(side);frameWindow(side,-.69,1.26);frameWindow(side,.69,1.26);
   F(side,0,2.09,half,.12,1.54,.14,4);
 }
 // Rear solid wall: removable service panels, breaker box and exhaust.
 F(2,0,1.86,half,2.78,3.14,.14,13);
 F(2,0,1.21,half+.085,2.65,.065,.04,6);
 F(2,-.94,1.99,half+.16,.47,.63,.19,4);
 F(2,-.94,2.16,half+.27,.36,.16,.03,11);
 F(2,-.94,.92,half+.06,.07,1.51,.07,6);
 F(2,.81,2.73,half+.12,.67,.48,.14,11);
 // +X entrance is aligned with the existing interaction approach (not a
 // new collider or portal). Raised threshold remains inside old footprint.
 F(1,-.64,1.54,half-.04,1.10,2.69,.12,8);
 F(1,-.64,1.55,half+.05,1.21,.10,.13,6);
 F(1,-.64,.23,half+.028,1.21,.11,.14,4);
 F(1,-.64,2.92,half+.025,1.21,.13,.17,4);
 for(const u of [-1.26,-.02])F(1,u,1.55,half+.025,.095,2.78,.13,4);
 F(1,.67,.74,half,1.36,1.06,.13,0);
 F(1,.67,3.20,half,1.36,.53,.13,1);
 F(1,-.62,3.2,half,1.30,.53,.13,1);
 frameWindow(1,.67,1.22);
 F(1,-.33,1.54,half+.092,.14,.055,.12,12);
 // Narrow rain lip, angled roof, seam ribs; small roof equipment retains a
 // recognizable silhouette without the old giant pasted-on roof tile.
 box(3.32,.15,3.32,0,3.55,0,3);
 box(3.27,.13,3.27,0,3.66,0,2);
 for(const a of [-1,1]){
   box(3.33,.19,.11,0,3.70,a*1.62,4);
   box(.11,.19,3.16,a*1.62,3.70,0,4);
 }
 for(const z0 of [-.80,0,.8])box(3.09,.036,.06,0,3.75,z0,3);
 box(.77,.48,.65,-.83,3.99,-.75,4);
 box(.63,.33,.04,-.83,4.0,-.406,11);
 box(.58,.055,.62,-.83,4.255,-.75,3);
 shape(new T.CylinderGeometry(.034,.042,1.46,8),[.98,4.46,-1.01],6);
 box(.22,.28,.19,.98,4.15,-1.01,4);
 // Plaque, entry light, bollard-free front, downspout and drain shoes.
 F(0,0,3.20,half+.09,1.24,.42,.045,9);
 F(1,-.64,3.18,half+.11,.47,.16,.16,3);
 F(1,-.64,3.35,half+.18,1.38,.095,.50,3); // projecting entrance rain lip
 for(const u of [-1.18,-.1])F(1,u,3.24,half+.13,.055,.19,.25,6);
 F(1,-1.38,1.94,half+.06,.065,3.27,.065,6);
 F(1,-1.25,.29,half+.06,.30,.065,.065,6);
 // Visible furniture under the windows is modest physical dressing, not the
 // separately loaded interactive room. Keep every surface within the shell.
 box(2.50,.105,.69,0,1.0,-.94,7);
 box(.095,.85,.54,-1.1,.56,-.94,3);
 box(.095,.85,.54,1.1,.56,-.94,3);
 box(.61,.73,.55,-.87,.57,-.94,0);
 box(.4,.22,.28,.44,1.17,-.92,3);
 box(.12,.038,.12,-.55,1.07,-.63,15);
 box(.33,.039,.25,-.30,1.07,-.88,15);
 box(.48,.08,.48,.25,.57,-.10,7);
 shape(new T.CylinderGeometry(.045,.07,.41,6),[.25,.34,-.10],3);
 box(.43,.60,.11,.25,.77,-.32,7);
 // Geometry batching: one opaque mesh, real translucent panes and one light.
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(P,3));
 geometry.setAttribute('normal',new T.Float32BufferAttribute(N,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(UV,2));
 geometry.computeBoundingSphere();
 const mat=new T.MeshLambertMaterial({map:texture,side:T.DoubleSide,fog:true});
 // The station sprites are painted with their own fill; preserve comparable
 // legibility while this geometry still follows real day/night lighting.
 mat.color.setRGB(1.6,1.6,1.6);
 mat.stencilWrite=true;mat.stencilRef=1;mat.stencilZPass=T.ReplaceStencilOp;
 const opaque=new T.Mesh(geometry,mat);opaque.name='Checkpoint weathered structural shell';
 root.add(opaque,...panes);tagStaticShadow(opaque,{solid:true,range:43,extent:4.5});
 const bulb=new T.Mesh(new T.BoxGeometry(.28,.08,.10),new T.MeshBasicMaterial({color:0xc5a067}));
 bulb.position.set(...sides[1].p(-.64,3.12,half+.18));bulb.rotation.y=Math.PI/2;bulb.name='Entry lamp';root.add(bulb);
 return {root,opaque,panes};
}
export async function loadCheckpointPost(T,x,z){
 const texture=await new T.TextureLoader().loadAsync(atlasURL);
 return buildCheckpointPost(T,texture,x,z);
}
