// The relay art was painted for the fixed isometric camera. Project its pixels
// onto individual solids, so a dial or seam stays exactly where it was drawn.
// Dimensions below are in half-resolution source pixels. Each part specifies
// its top centre, projected half-spans along X and Z, drop and world elevation
// expressed in vertical screen pixels. Overlap the edges under painted outlines.
const parts = {
  desk_radio: [
    // Plank, apron and open frame
    [100,65,75,30,13,72,.39,.64],
    [99,76,68,21,9,61,.39,.64],
    ...[[12,64],[43,47],[145,113],[184,92]].flatMap(([x,y])=>[
      [x,y,6,5,55,55],[x,y+50,8,7,10,10]
    ]),
    [29,82,6,17,23,28],[164,116,6,19,30,35],
    // Under-desk power unit, cable loom
    [116,112,17,13,38,42,.4,.55],[78,93,17,9,33,49],
    // Receiver, valve caps, tuning controls, log and mug
    [68,23,28,17,32,104,.34,.58],
    [64,4,5,4,13,117],[74,8,5,4,12,116],
    [55,38,24,5,13,91,.34,.58],
    [121,82,15,9,3,75,.39,.64],[167,75,8,6,18,90],
    // Microphone base, neck and head
    [157,63,8,7,8,80],[155,30,4,3,34,114],
    [148,16,7,5,13,127]
  ],
  office_chair: [
    // Upholstered back, seat and swivel stem
    [101,16,38,13,118,188,.45,.6],
    [66,124,44,32,28,79,.47,.55],
    [68,155,12,11,46,55],
    ...[[25,81],[108,112]].flatMap(([x,y])=>[
      [x,y,10,23,13,105,.5,.55],[x,y+8,5,5,38,97]
    ]),
    // Five spokes and casters
    ...[[16,184],[40,224],[103,224],[120,181],[77,178]].flatMap(([x,y])=>[
      [(x+68)/2,(y+174)/2,Math.abs(x-68)/2+7,12,23,25,
        (y-174)/(x-68),.5],
      [x,y-5,9,9,25,25]
    ])
  ],
  transmitter_cabinet: [
    [62,34,33,36,104,107,.5,.49],
    [62,132,32,36,14,14,.5,.49],
    // Fan housing, rack ears and proud instrument panels
    [62,19,24,22,15,122,.5,.5],
    [57,62,4,3,102,104],[118,34,3,3,101,104],
    ...[0,1,2,3,4].map(i=>[87,52+i*17,3,25,14,98-i*17,.5,.48])
  ]
};

export function relayGeometry(T, name, def, flip=false) {
  const boxes=parts[name];
  if(!boxes) return null;
  const positions=[], colors=[], uvs=[], indices=[];
  const scale=2*def.W/def.w, anchor=def.h*(1-def.c)/2;
  const sign=flip ? -1 : 1;
  function vertex(x,y,h,shade){
    const right=(x-def.w/4)*sign/Math.SQRT2;
    const along=(y-anchor+h)*Math.sqrt(1.5);
    positions.push((along+right)*scale,h*scale*Math.sqrt(1.5),(along-right)*scale);
    uvs.push(flip ? 1-2*x/def.w : 2*x/def.w,1-2*y/def.h);
    colors.push(shade,shade,shade);
  }
  for(const [x,y,a,b,drop,height,sx=.577,sz=.577] of boxes){
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
      [x+i*a-j*b,y+i*a*sx+j*b*sz]);
    function face(ids,shade){
      const start=positions.length/3;
      for(const id of ids){
        const [u,v]=corners[id%4], down=id>=4 ? drop : 0;
        vertex(u,v+down,height-down,shade);
      }
      if ((sx+sz)*sign<0) indices.push(start,start+2,start+1,start,start+3,start+2);
      else indices.push(start,start+1,start+2,start,start+2,start+3);
    }
    face([0,3,2,1],1.015);
    face([4,5,6,7],.76);
    for(let j=0;j<4;j++){
      const next=(j+1)%4;
      face([j,next,next+4,j+4],j===1 ? .89 : .93);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Preserve the painted ambient shading. Add only a small directional response
// from the room lights, evaluated at the vertices of the rigid, unscaled mesh.
export function relayMaterial(T,map,color,keyPos,keyPower,accentPos,accentPower){
  const mat=new T.MeshBasicMaterial({map,color,vertexColors:true,alphaTest:.4,fog:false,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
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
