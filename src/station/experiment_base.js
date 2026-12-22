// Isolated experimental destination beyond map 6. Native GLB location kit,
// weather-driven yard surface, no story state or external assets.
import {loadLocations} from './locations.js';

export const BASE_ORIGIN=6000;
export const BASE_BOUNDS={x0:5971,x1:6029,z0:5971,z1:6027};
const O=BASE_ORIGIN, BACK_Z=23;
const hash=(i)=>{let x=Math.imul(i^0x12345,1664525);x=Math.imul(x^(x>>>16),0x85ebca6b);return ((x^(x>>>13))>>>0)/4294967296;};
const yard=(x,z)=>Math.abs(x)<4.2 || (Math.abs(x)<19 && z>-13 && z<11);

export async function buildExperimentBase({T,sc,IM},progress=()=>{}){
  progress(.13,'Following the broken perimeter…');
  const source=await loadLocations(T), group=new T.Group();
  group.position.set(O,0,O);group.visible=false;
  const solids=[];
  const collider=(x,z,rx,rz)=>solids.push({x,z,rx,rz});
  const put=(key,x,z,turn=0,solid=true,scale=1)=>{
    const obj=source.model(key);obj.position.set(x,0,z);obj.rotation.y=turn*Math.PI/2;
    obj.scale.setScalar(scale);group.add(obj);
    if(solid){
      const box=new T.Box3().setFromObject(obj),c=box.getCenter(new T.Vector3()),d=box.getSize(new T.Vector3());
      collider(c.x,c.z,Math.max(.12,d.x*.47),Math.max(.12,d.z*.47));
    }
    return obj;
  };
  // Low buildings to either side let the player discover the yard as they
  // come through the gap, with the command post offset beyond the crossroads.
  put('command_post',-9,-14);
  put('mess_hut',12,1,1);
  put('ridge_tent',16,-15,1);
  put('ridge_tent',21,-16,1);
  put('sandbags',-4,17,1);put('sandbags',4,17,1);
  put('sandbags',-12,-7);put('sandbags',-9,-7);put('sandbags',-6,-7);
  put('fuel_drums',16,5);put('fuel_drums',17,5);
  put('fuel_drums',19,-8);
  put('log_bench',-15,6);put('log_bench',-12,6);put('fire_ring',-13.5,4);
  put('kit_lockers',-17,-9,1);put('camp_cot',21,-18,1);
  // A separate stores shed and a half-cleared unloading area.
  put('mess_hut',-15,11,2,true,.78);
  put('fuel_drums',-19,9);put('fuel_drums',-20,9.6);
  put('sandbags',-20,12,1);put('sandbags',-20,14,1);
  put('aid_chest',-18,8,1);put('munitions_case',-17,8,3);
  put('kit_lockers',17,-3,2);put('munitions_case',18,-3,1);
  put('sandbags',19,-6,1);put('sandbags',20,-7,2);
  // A broken timber-and-wire perimeter. Rails stop at visible breaks;
  // the ground collider tracks the visible stretches, not a hidden gate.
  const rusty=new T.MeshStandardMaterial({color:0x42382c,roughness:.93});
  const wire=new T.MeshStandardMaterial({color:0x50504a,roughness:.62,metalness:.35});
  const box=(x,y,z,w,h,d,mat)=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);group.add(m);return m;
  };
  const fence=(x,z,steps,dx,dz,skip=[])=>{
    for(let i=0;i<=steps;i++){
      const a=x+i*dx,b=z+i*dz,lean=(hash(97+i*31+x*7)-.5)*.24;
      if(skip.includes(i))continue;
      box(a,.81,b,.18,1.62,.18,rusty).rotation.z=lean;
      if(i===steps || skip.includes(i+1))continue;
      const mx=a+dx*.5,mz=b+dz*.5;
      for(const h of [.46,1.08]){
        const rail=box(mx,h,mz,Math.hypot(dx,dz),.036,.040,wire);
        rail.rotation.y=-Math.atan2(dz,dx);
        rail.rotation.z=(hash(i*53+x)-.5)*.045;
      }
      collider(mx,mz,Math.abs(dx)*.5+.15,Math.abs(dz)*.5+.15);
    }
  };
  fence(-23,19,10,0,-3,[5]);fence(24,19,12,0,-3,[7,8]);
  fence(-23,-20,15,3,0,[6,7]);fence(-23,19,6,3,0,[5]);
  fence(6,19,6,3,0,[3]);
  progress(.57,'Crossing the flooded motor yard…');
  const u={time:{value:0},wet:{value:0},rain:{value:0},day:{value:.65},flash:{value:0}};
  const ground=new T.Mesh(new T.PlaneGeometry(120,120).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:u,
    vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
uniform float wet,rain,time,day,flash;varying vec2 p;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){
 vec2 q=floor(p*14.)/14.;
 float sh=n(q*.21),grain=h(floor(q*14.));
 float edge=abs(q.x)+.9*(sh-.5);
 float road=1.-smoothstep(3.4,4.9,edge);
 float slab=(1.-smoothstep(17.2,20.,abs(q.x)))*(1.-smoothstep(10.,13.,abs(q.y+1.)));
 float concrete=max(road,slab);
 float field=n(q*.075+31.);
 float broken=smoothstep(.47,.69,n(q*.31)*.39+field*.61);
 float wornPatch=concrete*broken;
 float apron=slab*(1.-road);
 float crumble=smoothstep(.42,.77,broken*(.52+.48*apron))*apron;
 vec3 grass=mix(vec3(.085,.117,.073),vec3(.25,.29,.151),sh);
 vec3 stone=mix(vec3(.23,.235,.21),vec3(.39,.39,.33),n(q*.7));
 stone=mix(stone,vec3(.215,.222,.19),wornPatch*.51);
 vec3 c=mix(grass,stone,concrete*(1.-crumble*.80))*(.80+grain*.29);
 vec2 warped=q+vec2(n(q*.27)-.5,n(q*.38+3.)-.5)*.44;
 float joints=min(abs(fract(warped.x/4.7+.5)-.5),abs(fract(warped.y/6.3+.5)-.5));
 float fiss=(1.-smoothstep(.006,.037,joints))*smoothstep(.39,.66,n(q*.39+7.))*apron;
 float moss=(1.-smoothstep(.008,.13,joints))*broken*apron;
 c=mix(c,grass*.84,moss*.73);
 c*=1.-fiss*(.26+.26*sh);
 float drains=(1.-smoothstep(.09,.31,abs(abs(q.x)-4.58)))*smoothstep(.08,.31,abs(q.y+1.));
 c*=1.-drains*.31;
 float basin=n(q*vec2(.41,.23)+4.)*.69+sh*.31;
 float pool=wet*smoothstep(.57,.74,basin+drains*.13)*(.38+.62*concrete);
 float shore=smoothstep(.50,.67,basin)*wet;
 vec2 cell=q*2.4;float life=fract(time*1.35+h(floor(cell)));
 float ring=sin((length(fract(cell)-.5)-life*.39)*90.)*exp(-34.*abs(length(fract(cell)-.5)-life*.39))*(1.-life);
 vec3 water=mix(vec3(.073,.090,.093),vec3(.29,.315,.307),n(q*vec2(.29,.62)+time*.045)*.66+sh*.22)+(ring*.055*rain);
 c=mix(c*(1.-wet*.27-shore*.16),water,pool*.82);
 float verge=smoothstep(19.,42.,max(abs(q.x),abs(q.y)));
 c=mix(c,vec3(.096,.13,.136),verge*.62);
 c*=mix(vec3(.36,.46,.59),vec3(1.),day);
 gl_FragColor=vec4(c+flash*.13,1.);
}`}));
  ground.position.y=-.025;group.add(ground);
  const foliage=[];
  const cache={};
  function plant(key,x,z,height){
    const img=IM[key];if(!img)return;
    const tex=cache[key]||(cache[key]=new T.Texture(img));
    tex.needsUpdate=true;tex.magFilter=T.NearestFilter;tex.minFilter=T.LinearFilter;
    const mat=new T.SpriteMaterial({map:tex,alphaTest:.48,transparent:false,color:0xa7b2a0});
    const s=new T.Sprite(mat);s.position.set(x,height*.46,z);s.scale.set(height*img.width/img.height,height,1);
    group.add(s);foliage.push(s);
  }
  for(let i=0;i<280;i++){
    const x=(hash(i*3+1)-.5)*87,z=(hash(i*3+2)-.5)*89;
    if(Math.abs(x)<3.8 && z>12)continue;
    const outer=Math.abs(x)>22||z<-20||z>24;
    if(outer && i%3===0){plant(i%2?'fol_banyan_tree':'fol_round_canopy_tree',x,z,5+hash(i*53)*6);continue;}
    if(yard(x,z)&& hash(i*77)>.17)continue;
    if(solids.some(b=>Math.abs(x-b.x)<b.rx+.4&&Math.abs(z-b.z)<b.rz+.4))continue;
    plant(i%4===0?'fol_marsh_reeds':i%5===0?'fol_fern_clump':'fol_tall_wild_grass',x,z,.24+hash(i+900)*1.02);
  }
  // Self-seeded vegetation follows drainage and long-neglected slabs rather
  // than an even scatter; keep the entry track and alleyways readable.
  for(let i=0;i<135;i++){
    const z=-19+hash(4100+i)*40, side=i%2 ? 1 : -1;
    const verge=i%3!==0;
    const x=side*(verge?4.8+hash(i+3190)*1.28:17+hash(i+3190)*4.2);
    if(solids.some(b=>Math.abs(x-b.x)<b.rx+.35&&Math.abs(z-b.z)<b.rz+.35))continue;
    const k=i%11===0?'fol_low_wide_bush':i%4===0?'fol_marsh_reeds':i%7===0?'fol_fern_clump':'fol_tall_wild_grass';
    plant(k,x,z,.26+hash(i+722)*.88);
  }
  for(let i=0;i<34;i++){
    const z=-27+hash(i+880)*52,x=(i%2?1:-1)*(24+hash(i+150)*17);
    plant(i%7===0?'fol_banyan_tree':i%3===0?'fol_slim_canopy_tree':'fol_round_canopy_tree',x,z,4.5+hash(i+980)*6);
  }
  // Rusted orange marker from the old base, no intact power or personnel.
  box(-2.7,1.2,16.1,.13,2.4,.13,rusty);
  const sign=box(-2.7,2.18,16.1,1.45,.74,.09,rusty);
  sign.rotation.z=-.10;
  const board=box(-2.7,2.18,16.155,1.25,.55,.021,new T.MeshStandardMaterial({color:0x67533a,roughness:.96}));
  board.rotation.z=-.10;
  sc.add(group);progress(1,'The yard lies silent.');
  const objects=[
    {x:O,z:O+BACK_Z,n:'Return to the embankment',t:'f',to:6},
    {x:O-9,z:O-7.6,n:'Command post',note:'The windows are dark. The old boards have swollen in their frames.'},
    {x:O+8,z:O+1,n:'Mess hut',note:'Rain drips from the broken gutter onto the empty step.'},
    {x:O-13.5,z:O+3,n:'Fire ring',note:'The ash is grey mud now.'},
  ];
  return {objects,spawn:{x:O,z:O+20},bounds:BASE_BOUNDS,
    amb:[.84,.96,1.08],fog:0x4b5859,fogD:.012,shadowCasters:[],
    setVisible(v){group.visible=v;},
    surfaceAt(x,z){return yard(x-O,z-O)?'stone':'earth';},
    col(o,r=.4){
      let x=o.x-O,z=o.z-O;
      for(const b of solids){
        const dx=x-b.x,dz=z-b.z,ox=b.rx+r-Math.abs(dx),oz=b.rz+r-Math.abs(dz);
        if(ox<=0||oz<=0)continue;
        if(ox<oz)x=b.x+(dx<0?-1:1)*(b.rx+r);
        else z=b.z+(dz<0?-1:1)*(b.rz+r);
      }
      o.x=x+O;o.z=z+O;
    },
    update(t,cam,W,tod){
      u.time.value=t;u.wet.value=W.wet??W.rain??0;u.rain.value=W.rain??0;
      u.day.value=(tod?.daylight??.75)*(1-.33*(W.cloud??0));
      u.flash.value=W.flash??0;
      const light=.48+.44*u.day.value+.22*u.flash.value;
      for(const s of foliage)s.material.color.setRGB(light*.89,light,light*1.01);
    },
  };
}
