import { stationPaint, paintProjection, paintGLSL } from './field_paint.js';
// Local coordinates in metres. +Z is the entrance side. Turns are quarter turns.
// Each placement is [model,x,z,turns?,height?]. Raised items sit on furniture.
export const locations={
  army:{name:'Army base',room:'Signal barracks',size:[5,4],shell:'command_post',
    yard:[['fuel_drums',-6,2],['sandbags',-3,5.2],['sandbags',3,5.2],['munitions_case',6,2],['ridge_tent',9,-2]],
    inside:[['bunk',-5,-3],['bunk',-3,-3],['bunk',-5,1],['kit_lockers',-1,-4.5],['kit_lockers',.26,-4.5],['field_radio',3.4,-4.2],['chair',3.2,-3,2],['munitions_case',-3,2],['mess_table',1.4,.1],['fieldkit',1.4,.1,0,.89],['chair',.7,1.2,2],['chair',2.3,1,1],['fuel_drums',5,3]]},
  camp:{name:'Abandoned camp',room:'Mess hut',size:[3,3],shell:'mess_hut',
    yard:[['ridge_tent',-6,-1],['ridge_tent',6,-2],['fire_ring',-3,5],['log_bench',-3,6.4],['log_bench',-4.5,5,1],['fuel_drums',4,2]],
    inside:[['camp_cot',-2.7,-1.9],['camp_cot',-1.25,-1.9],['aid_chest',-2.5,.14],['mess_table',1.5,-.45],['log_bench',1.5,.57],['log_bench',1.5,-1.48],['field_radio',1.82,-3.08],['oat_crackers',1.45,-.44,0,.89],['munitions_case',-2,2.2]]},
  hospital:{name:'General hospital',room:'Intake ward',size:[6,4],shell:'hospital_block',
    yard:[['triage_cart',-3,6],['sandbags',3,6],['sandbags',5.45,6],['aid_chest',-5,5.75],['ward_bed',-7.2,6.2,1]],
    inside:[['corridor_lockers',-6.6,-4.4],['triage_cart',-5.4,-4.25],['aid_chest',-6.6,2],['triage_cart',5.8,.87,1],
      ...[-4,-1.5,1.5,4].flatMap(x=>[['ward_bed',x,-3.57],['iv_pole',x+.95,-3.8]]),
      ['ward_bed',-3,1.8,1],['ward_bed',3,1.8,1],['iv_pole',-4.4,1.8],['chair',4.6,1.8,-1]]},
  school:{name:'District school',room:'Classroom',size:[5,4],shell:'school_block',
    yard:[['log_bench',-4,5],['log_bench',4,5],['corridor_lockers',-8,2],['chair',6,5,1]],
    inside:[['class_board',0,-4.67],['bookcase',-4.6,-4.57],['corridor_lockers',4.74,-4.56],['pupil_desk',-1.75,-3],['chair',-1.9,-3.76],
      ...[-3.8,-1.32,1.32,3.8].flatMap(x=>[-1,1.35].flatMap(z=>[['pupil_desk',x,z,2],['chair',x+(x>3 && z>0 ? .62 : 0),z+.81,x>3&&z>0?1:2]]))]}
};

export function layout(key,interior){
  const {size:[w,d],shell,inside,yard}=locations[key];
  if(!interior)return [[shell,0,0],...yard];
  const cells=[];
  for(let i=0;i<w;i++){
    const x=(i-(w-1)/2)*2.5;
    for(let j=0;j<d;j++)cells.push([key+'_floor',x,(j-(d-1)/2)*2.5]);
    cells.push([key+(i%2?'_window':'_wall'),x,-d*1.25]);
  }
  for(let j=0;j<d;j++)cells.push([key+(j===d-1?'_door':j%2?'_window':'_wall'),-w*1.25,(j-(d-1)/2)*2.5,1]);
  return [...cells,...inside];
}

export async function loadLocations(T){
  const {scene}=await new T.GLTFLoader().loadAsync(new URL('../../assets/game/locations/field.glb',import.meta.url).href);
  // Local metre-scale grain stays pinned to the mesh through rotations and camera pans.
  // Apply once per shared material, with no additional textures or render passes.
  const atlas=await stationPaint(T);
  const finishes=new Set();
  for(const root of scene.children)root.traverse(o=>{
    if(!o.isMesh)return;
    paintProjection(T,o,root.name);
    finishes.add(o.material);
  });
  for(const material of finishes){
    const wood=['473530','694938','946944','b88c56'].includes(material.name.slice(6));
    material.customProgramCacheKey=()=> 'field-weathering-3-'+wood;
    material.onBeforeCompile=shader=>{
      shader.uniforms.stationAtlas={value:atlas};
      shader.vertexShader='attribute vec3 paintUV; varying vec3 vPaint; varying vec3 surfacePos;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nsurfacePos=position; vPaint=paintUV;');
      shader.fragmentShader=`
        uniform sampler2D stationAtlas; varying vec3 vPaint; varying vec3 surfacePos;
        float fleck(vec3 v){
          vec3 q=fract(floor(v)*vec3(.1031,.1030,.0973));
          q+=dot(q,q.yxz+33.33);
          return fract((q.x+q.y)*q.z);
        }
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float grain=fleck(surfacePos*30.);
        float streak=fleck(surfacePos*vec3(9.,1.3,9.));
        ${paintGLSL}
        float damp=1.-smoothstep(.04,.66,abs(surfacePos.y)+.19*grain);
        float mottling=fleck(surfacePos*4.);
        float fiber=fleck(surfacePos*vec3(2.,45.,42.));
        diffuseColor.rgb*=.62+.33*grain+.12*streak+.18*mottling;
        ${wood ? 'diffuseColor.rgb*=.67+.54*fiber;' : ''}
        if (streak<.14 && grain<.58) diffuseColor.rgb*=vec3(.84,.67,.58);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.64,.62),damp*streak);
        if (grain>.96 && streak<.28) diffuseColor.rgb*=.51;
      `);
    };
  }
  function model(id){
    const source=scene.getObjectByName(id);
    if(!source)throw Error('Missing field model '+id);
    const obj=source.clone();
    obj.position.set(0,0,0);
    return obj;
  }
  function build(key,interior=true){
    const group=new T.Group(), boxes=[];
    for(const [id,x,z,turn=0,y=0] of layout(key,interior)){
      const obj=model(id);
      obj.position.set(x,y,z);obj.rotation.y=turn*Math.PI/2;
      group.add(obj);
      if(y||id.endsWith('_floor'))continue;
      if(id.endsWith('_door')){
        for(const sign of [-1,1])boxes.push({x,z:z+sign*.95,rx:.11,rz:.30});
      }else{
        const box=new T.Box3().setFromObject(obj), c=box.getCenter(new T.Vector3()), size=box.getSize(new T.Vector3());
        boxes.push({x:c.x,z:c.z,rx:size.x/2,rz:size.z/2});
      }
    }
    return {group,boxes};
  }
  return {model,build};
}
