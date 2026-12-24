// Physical, one-time relic left after the optional encounter. Legacy
// specimen notes remain intact; the new claim flag is independent so an
// old experimental save can return to collect the actual weapon.
import {SECRET_BOUNDS} from './secret_access.js';
import {CROWN_PROFILE,CROWN_SHARD_CLAIMED} from './secret_weapon.js';
export const SECRET_SPECIMEN=CROWN_SHARD_CLAIMED;
export const SECRET_SPECIMEN_POS='optionalFieldSpecimenPosition';

export function specimenPosition(raw,arena){
 const fallback=arena?.center||{x:8000,z:8000};
 const valid=raw&&Number.isFinite(raw.x)&&Number.isFinite(raw.z)&&
  raw.x>=SECRET_BOUNDS.x0&&raw.x<=SECRET_BOUNDS.x1&&raw.z>=SECRET_BOUNDS.z0&&raw.z<=SECRET_BOUNDS.z1;
 const p=valid?{x:raw.x,z:raw.z}:{x:fallback.x,z:fallback.z};
 arena?.col?.(p,.55);return p;
}

export function createSecretSpecimen(T,sc,arena){
 const group=new T.Group(),fragment=new T.Group();group.visible=false;group.add(fragment);
 const geometries=[],materials=[];
 const shell=new T.MeshStandardMaterial({color:0xffffff,roughness:.96,metalness:0,vertexColors:true,flatShading:true});
 const tissue=new T.MeshStandardMaterial({color:0x5b2931,roughness:1,flatShading:true});
 const dark=new T.MeshBasicMaterial({color:0x17151d,opacity:.3,transparent:true,depthWrite:false});
 materials.push(shell,tissue,dark);
 // Same organic crescent silhouette as the carried pixel art. Low layered
 // relief and limited palette distinguish it from an ordinary metal tool.
 const shape=new T.Shape();
 CROWN_PROFILE.forEach(([x,y],i)=>{const px=(x-.40)*1.65,py=y*1.65;i===0?shape.moveTo(px,py):shape.lineTo(px,py);});
 shape.closePath();
 const g=new T.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:true,bevelSize:.022,bevelThickness:.02,bevelSegments:1,steps:1,curveSegments:1});
 const pos=g.attributes.position,col=[];
 for(let i=0;i<pos.count;i++){
  const t=pos.getX(i)/1.65+.40,r=pos.getY(i)/1.65;
  const key=(Math.abs(Math.floor(pos.getX(i)*67)+Math.floor(pos.getY(i)*43))%5);
  let h=t<.10?0x483438:r<-.10?(key===1?0x8c8472:0xada18a):r>-.035?0x6b353c:0x655f5b;
  if(pos.getZ(i)<.02)h=0x372a2d;
  const c=new T.Color(h);col.push(c.r,c.g,c.b);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));geometries.push(g);
 const body=new T.Mesh(g,shell);body.rotation.x=-Math.PI/2;body.position.y=.075;fragment.add(body);
 const joint=new T.IcosahedronGeometry(1,0);geometries.push(joint);
 for(let i=0;i<4;i++){
  const x=(.24+i*.11-.40)*1.65,y=(.02+Math.sin(i*.9)*.026)*1.65;
  const m=new T.Mesh(joint,tissue);m.position.set(x,.155,-y);m.scale.set(.075,.032,.047);fragment.add(m);
 }
 const shadowGeo=new T.CircleGeometry(.65,16);geometries.push(shadowGeo);
 const shadow=new T.Mesh(shadowGeo,dark);shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.50,.46,1);shadow.position.y=.012;shadow.renderOrder=1;group.add(shadow);
 fragment.rotation.y=.35;sc.add(group);
 const point={...arena.center};
 function place(raw){Object.assign(point,specimenPosition(raw,arena));group.position.set(point.x,arena.elev?.(point.x,point.z)||0,point.z);return point;}
 place(point);
 return {point,setVisible(v){group.visible=!!v;},get visible(){return group.visible;},place,dispose(){group.removeFromParent();materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());},group};
}
