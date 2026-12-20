import { workshop } from './workshop_parts.js';
// Face order matches the modular city boxes. Batch each prop into one indexed mesh.
const names=[...Object.keys(workshop),'chair_ladder','chair_reader','chair_slat','desk_radio','desk_monitors','desk_corner','office_chair','rack_open','rack_closed','battery_rack','transmitter_cabinet'];
export const hasRelayModel=name=>names.includes(name);
const steel=[2,22,20,15,22,3], oak=[1,1,0,1,1,1], leather=[14,14,14,15,14,15];
const casing=(front,top=22)=>[2,23,top,15,front,3];

// Select by table side so reordering the room data cannot reshuffle chairs.
export function briefingChair(it){
  if(it.k!=='folding_chair') return null;
  if(it.z>-2) return 'chair_reader';
  return it.x<0 ? 'chair_ladder' : 'chair_slat';
}

const wornTiles={2:21,22:29,23:30,3:31,15:18};
export function relayGeometry(T,name,flip=false,equipment=false){
  if(!hasRelayModel(name)) return null;
  const positions=[], colors=[], uvs=[], indices=[];
  const cube=new T.BoxGeometry();
  const {position,uv}=cube.attributes;
  let yaw=0, ox=0, oz=0;
  // Dimensions use room units. Front faces local +Z, Y measures from the floor.
  function box(x,y,z,w,h,d,skin,angle=0){
    const start=positions.length/3;
    const c=Math.cos(yaw+angle),s=Math.sin(yaw+angle);
    const cx=ox+x*Math.cos(yaw)+z*Math.sin(yaw);
    const cz=oz+z*Math.cos(yaw)-x*Math.sin(yaw);
    for(let i=0;i<24;i++){
      const face=i>>2, source=typeof skin==='number'?skin:skin[face];
      const tile=equipment ? (wornTiles[source] ?? source) : source;
      const dx=w*position.getX(i),dz=d*position.getZ(i);
      positions.push(cx+dx*c+dz*s,y+h*position.getY(i),cz+dz*c-dx*s);
      // Half-pixel inset plus a guard pixel for the mip filter.
      uvs.push(((tile%8)*64+1.5+61*uv.getX(i))/512,1-((tile>>3)*64+1.5+61*(1-uv.getY(i)))/256);
      // Cooler recessed edges and dark feet. Keep glass and status lights bright.
      const floorFade=Math.min(1,Math.max(0,positions[positions.length-2]/.65));
      const shade=equipment ? [.67,.7,1.03,.52,.94,.67][face]*(.67+.33*floorFade)
                            : [.69,.72,1.04,.52,.94,.67][face];
      colors.push(shade,shade,shade);
    }
    for(const id of cube.index.array) indices.push(start+id);
  }
  const half=Math.PI/2;
  function desk(w,d){
    box(0,1.48,0,w,.19,d,oak);
    if(w>3.6)box(0,1.3,0,w-.16,.18,d-.18,1);
    for(const side of [-1,1]){
      const x=side*(w/2-.2);
      for(const z of [d/2-.2,.2-d/2]){
        box(x,.68,z,.18,1.36,.18,25);
        if(name==='desk_radio')box(x,.1,z,.23,.2,.23,15);
      }
      box(x,.33,0,.12,.14,d-.28,15);
    }
    box(0,.99,.25-d/2,w-.4,.46,.18,24);
  }
  function screen(x,z,w,art,angle=0){
    box(x,1.62,z,w*.52,.09,.44,15,angle);
    box(x,1.85,z,.17,.48,.14,22,angle);
    box(x,2.28,z,w,.91,.2,casing(art,2),angle);
  }
  function keys(x,z){box(x,1.62,z,1.08,.09,.43,[15,15,8,15,15,15])}
  function log(x,z){box(x,1.6,z,.55,.05,.6,[9,9,9,9,9,9],-.18)}
  if(workshop[name]){
    for(const part of workshop[name])box(...part);
  }else if(name==='desk_radio'){
    desk(3.85,1.62);
    box(-.76,2,-.14,1.64,.84,.87,casing(7,2));
    for(const x of [-1.23,-.41])box(x,1.88,.33,.22,.22,.1,17);
    box(-.76,2.47,-.14,.93,.12,.18,15);
    for(const x of [-1.17,-.35])box(x,2.46,-.14,.11,.19,.18,15);
    box(1.33,1.64,-.21,.46,.13,.44,15);
    box(1.33,2.14,-.21,.068,1,.068,17);
    box(1.33,2.66,-.21,.26,.38,.26,2);
    log(.63,.27);
    box(.95,.93,-.3,.91,.72,.8,casing(11));
  }else if(name==='desk_monitors'){
    yaw=half;
    desk(5.18,1.62);
    for(const i of [-1,0,1])screen(i*1.54,-.33,1.48,5+i,-i*.12);
    keys(0,.39);log(-1.6,.37);
    box(1.6,1.7,.37,.64,.24,.54,casing(10,8));
  }else if(name==='desk_corner'){
    // Perpendicular runs share the corner, with a clear knee space.
    for(let i=0;i<2;i++){
      yaw=i*half;ox=i?-.89:0;oz=i?.9:-.9;
      desk(i?1.78:3.56,1.78);
      screen(i?.25:-.05,-.38,1.48,4+i);
      if(i)keys(0,.3);else log(.84,.39);
    }
  }else if(name==='chair_ladder'){
    // Tall, narrow oak ladder back with a low foot rail.
    yaw=.24;
    for(const x of [-.49,.49]){
      box(x,1.26,-.46,.115,2.52,.12,25);
      box(x,.46,.45,.13,.92,.13,25);
      box(x,.38,0,.085,.085,.98,1);
    }
    for(const y of [1.48,1.89,2.3])box(0,y,-.46,.94,.21,.095,1);
    box(0,.96,0,1.21,.16,1.13,oak);
    box(0,.3,.45,.94,.08,.08,25);
  }else if(name==='chair_reader'){
    // Low leather armchair at the head of the table.
    yaw=half+.12;
    for(const x of [-.52,.52]){
      for(const z of [-.43,.43])box(x,.4,z,.15,.8,.15,25);
      box(x,1.13,.35,.115,.54,.115,25);
      box(x,1.41,0,.18,.105,1.14,1);
      box(x,1.4,.54,.19,.12,.08,17);
    }
    box(0,.79,0,1.22,.18,1.16,1);
    box(0,.95,.04,1.14,.2,1.06,leather);
    box(0,1.48,-.51,1.2,1.4,.18,25);
    box(0,1.62,-.4,1.07,.99,.15,leather);
    box(0,2.19,-.51,1.26,.12,.22,1);
  }else if(name==='chair_slat'){
    // Tubular steel sled frame, split back and separate timber seat slats.
    yaw=-.08;
    for(const x of [-.47,.47]){
      box(x,.05,0,.09,.1,1.04,22);
      box(x,.5,.47,.09,.96,.09,22);
      box(x,1.08,-.47,.09,2.08,.09,22);
      box(x,.89,0,.1,.1,1.04,22);
    }
    for(const z of [-.39,-.13,.13,.39])box(0,.99,z,1.12,.105,.224,1);
    for(const y of [1.64,1.97])box(0,y,-.45,1.09,.24,.12,1);
    box(.23,1.97,-.38,.23,.09,.025,17);
  }else if(name==='office_chair'){
    yaw=flip?-.19:half+.19;
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4,x=Math.sin(a)*.61,z=Math.cos(a)*.61;
      box(x/2,.25,z/2,.105,.105,.66,22,a);
      box(x,.105,z,.16,.21,.19,15,a);
    }
    box(0,.57,0,.23,.75,.23,steel);
    box(0,1,0,1.22,.25,1.17,leather);
    box(0,1.76,-.52,1.14,1.55,.24,[14,14,14,15,14,27]);
    box(0,2.31,-.38,.96,.38,.16,14);
    for(const x of [-.64,.64]){
      box(x,1.2,0,.085,.56,.13,22);
      box(x,1.5,.03,.17,.13,.91,14);
      box(x,1.49,.48,.18,.14,.08,17);
    }
  }else if(name==='battery_rack'){
    yaw=half;
    for(const x of [-1.16,1.16])for(const z of [-.57,.57])box(x,1.37,z,.11,2.74,.11,22);
    for(const y of [.18,1.36,2.55])box(0,y,0,2.39,.13,1.22,steel);
    for(const x of [-.75,0,.75])for(const y of [.7,1.88]){
      box(x,y,0,.68,.86,.98,casing(16,15));
      box(x,y+.49,.18,.58,.12,.16,26);
    }
    box(.68,2.93,0,.83,.64,.88,casing(19));
    box(-.51,2.71,0,1.26,.19,.7,24);
  }else{
    const open=name==='rack_open', tx=name==='transmitter_cabinet';
    const h=tx?2.83:4.15,w=tx?1.99:1.8;
    box(0,h/2,-.1,w,h,1.39,casing(open?24:15,tx?13:20));
    for(const x of [-1,1])box(x*(w/2-.07),h/2,.68,.14,h,.2,22);
    for(const y of [.11,h-.11])box(0,y,0,w+.09,.22,1.66,casing(22,tx?13:28));
    const n=tx?3:5,step=(h-.5)/n;
    for(let i=0;i<n;i++){
      if(open && i===2)continue;
      const depth=open && i===1?.77:.21;
      box(0,.25+(i+.5)*step,.58+depth/2,w-.31,step-.055,depth,casing(tx&&i===2?7:10+i%3,24));
    }
    if(open){
      const a=1.22;
      box(-.86-.8*Math.cos(a),h/2,.79+.8*Math.sin(a),1.6,h-.28,.11,casing(2),a);
    }
  }
  cube.dispose();
  const g=new T.BufferGeometry();
  for(const [key,data,size] of [['position',positions,3],['color',colors,3],['uv',uvs,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,size));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Preserve the painted ambient shading. Add only a small directional response
// from the room lights, evaluated at the vertices of the rigid, unscaled mesh.
export function relayMaterial(T,map,color,keyPos,keyPower,accentPos,accentPower,equipment=false){
  const mat=new T.MeshBasicMaterial({map,color,vertexColors:true,alphaTest:.4,fog:false});
  if(equipment) mat.extensions={derivatives:true};
  mat.customProgramCacheKey=()=>equipment?'relay-equipment':'relay-control';
  mat.onBeforeCompile=shader=>{
    if(equipment) shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Inset ink line and a chipped lit lip, measured in render pixels.
      // Thin legs and small controls should not collapse to solid black.
      vec2 tileUV=vUv*vec2(8.,4.);
      vec2 size=1./max(fwidth(tileUV),vec2(.0001));
      vec2 margin=(.5-abs(fract(tileUV)-.5)-1.5/64.)*size;
      float edge=min(margin.x,margin.y);
      float strength=smoothstep(2.,7.,min(size.x,size.y));
      vec2 cell=floor(tileUV*48.);
      float grain=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
      float ink=1.-smoothstep(.38,1.08,edge);
      float lip=step(1.,edge)*(1.-step(1.7,edge))*step(.49,grain);
      vec3 paint=diffuseColor.rgb;
      float body=1.-smoothstep(.31,.62,max(paint.r,max(paint.g,paint.b)));
      paint*=1.-strength*ink*.53;
      paint+=strength*lip*vec3(.11,.082,.049);
      vec3 stepped=floor(paint*32.+grain)/32.;
      diffuseColor.rgb=mix(paint,stepped,.78*body);
    `);
    Object.assign(shader.uniforms,{
      relayKey:{value:keyPos}, relayKeyPower:{value:keyPower},
      relayAccent:{value:accentPos}, relayAccentPower:{value:accentPower}
    });
    shader.vertexShader=`
      uniform vec3 relayKey, relayKeyPower, relayAccent, relayAccentPower;
      float incidence(vec3 delta,vec3 n){
        return max(0.,dot(n,normalize(delta)))/(1.+.04*dot(delta,delta));
      }
    `+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      vec3 worldPos=(modelMatrix*vec4(position,1.)).xyz;
      vec3 faceNormal=mat3(modelMatrix)*normal;
      vColor.rgb*=1.+.10*relayKeyPower*incidence(relayKey-worldPos,faceNormal)
                   +.09*relayAccentPower*incidence(relayAccent-worldPos,faceNormal);
    `);
  };
  return mat;
}
