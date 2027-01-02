import {BACKROOM_HATCH,BACKROOM_MAP} from '../backrooms_layout.js';
import {rects,size} from './ship_5d_atlas.js';
// Disused maintenance compartment at the far end of the lowest cargo deck.
// It has a real accessible doorway and solid walls. The hatch is hidden from
// chart and task systems; only close players see the ordinary interaction.
export function addBackroomsEntrance(T,group,solid,objects,origin,artPaint){
 const local={x:BACKROOM_HATCH.x-origin,z:BACKROOM_HATCH.z-origin},upper=[];
 const wall=new T.MeshBasicMaterial({map:artPaint?.map??null,color:0x8f8171,side:T.DoubleSide});
 const steel=new T.MeshBasicMaterial({color:0x4c4940});
 const bronze=new T.MeshBasicMaterial({color:0x8a7951});
 const black=new T.MeshBasicMaterial({color:0x1e211a});
 const glow=new T.MeshBasicMaterial({color:0xd7c781});
 function box(x,z,y,w,d,h,m,block=false,atlasKey=null,cut=false){
  const geo=new T.BoxGeometry(w,h,d);
  if(atlasKey&&wall.map){
   const r=rects[atlasKey],attr=geo.attributes.uv;
   for(let i=0;i<attr.count;i++)attr.setXY(i,(r[0]+.5+attr.getX(i)*(r[2]-1))/size,1-(r[1]+.5+(1-attr.getY(i))*(r[3]-1))/size);
  }
  const n=new T.Mesh(geo,m);n.position.set(x,y+h/2,z);group.add(n);
  if(block)solid.push([x,z,w/2,d/2]);if(cut)upper.push(n);return n;
 }
 // This bulkhead stands in the clear bow-end strip of the cargo hold.
 function bulkhead(x,z,w,d){
  box(x,z,0,w,d,.78,wall,true,'bulkhead_engine_front');
  box(x,z,.78,w,d,2.02,wall,false,'bulkhead_engine_front',true);
  box(x,z,.72,w+.03,d+.03,.06,bronze);
 }
 bulkhead(33.1,-5.35,.2,4.3);
 bulkhead(33.65,-3.2,1.1,.2);
 bulkhead(36.85,-3.2,1.35,.2);
 box(35.45,-3.2,2.18,2.55,.2,.62,wall,false,'bulkhead_engine_front',true);
 // A warped, unmarked panel with yellow light leaking around the seams.
 box(local.x,-7.37,.08,1.44,.12,2.35,black);
 box(local.x,-7.29,.12,1.28,.10,2.26,wall,false,'watertight_door_front');
 for(const x of [local.x-.675,local.x+.675])box(x,-7.18,.08,.031,.035,2.35,glow);
 box(local.x,-7.18,2.36,1.37,.035,.034,glow);
 box(local.x+.4,-7.15,1.13,.16,.07,.065,bronze);
 // It is a travel action, not a lore note, ordinary room exit or waypoint.
 objects.push({x:BACKROOM_HATCH.x,z:BACKROOM_HATCH.z,t:'f',to:BACKROOM_MAP,n:'Open the unmarked hatch',hiddenPassage:true});
 return {update(x,z){const cut=x>32.8&&z<-.9;for(const n of upper)n.visible=!cut;}};
}
