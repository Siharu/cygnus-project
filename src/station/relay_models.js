// The relay art was painted for the fixed isometric camera. Project its pixels
// onto individual solids, so a dial or seam stays exactly where it was drawn.
// Dimensions below are in half-resolution source pixels. Each part specifies
// its top centre, projected half-spans along X and Z, drop and world elevation
// expressed in vertical screen pixels. Overlap the edges under painted outlines.
// Both server cabinets have the same folded shell and raised end caps.
function rack(cx,halfWidth){
  const shell=[cx,24,27,halfWidth-25];
  return [
    [...shell,175,183,.46,.39],
    [...shell,9,191,.46,.39],
    [cx,199,27,halfWidth-27,11,11,.46,.39]
  ];
}

const parts = {
  desk_corner: [
    // Two wings meet under the monitor bezels.
    [59,68,24,40,16,65,.74,.29],[125,71,33,24,15,65,.5,.38],
    ...[[14,76],[44,103],[99,73],[132,110],[169,95]].map(([x,y])=>[x,y,7,6,63,63]),
    [56,95,11,34,45,46,.6,.29],[132,107,21,14,35,45,.5,.42],
    [62,7,5,34,54,119,.52,.21],[128,11,28,5,52,117,.39,.52],
    [43,67,7,12,15,80],[26,44,6,5,24,89],[116,77,10,9,5,70],[157,68,7,6,20,85]
  ],
  desk_monitors: [
    [149,80,26,127,15,73,.76,.25],
    ...[[15,113],[49,137],[281,77]].map(([x,y])=>[x,y,8,7,67,67]),
    [31,146,20,7,19,20,.7,.25],
    [151,100,17,119,39,57,.7,.25],
    ...[[72,41],[142,23],[213,6]].flatMap(([x,y])=>[
      [x,y,5,33,51,130,.6,.25],[x,y+47,7,18,15,86,.7,.25]
    ]),
    [34,77,6,7,24,99],[47,97,9,19,16,89,.7,.25],[44,109,8,7,20,93],
    [152,93,9,27,6,79,.72,.25],[259,40,7,6,19,92]
  ],
  rack_open: [
    ...rack(56,60),
    // Hinged door, latch and extended trays
    [138,43,26,4,160,171,.37,.42],[162,122,4,3,21,94],
    ...[46,62,78,103,142,192].map(y=>[80,y,9,23,15,213-y,.44,.38]),
    [109,126,15,4,14,85,.44,.4]
  ],
  rack_closed: [
    ...rack(60,63),
    ...Array.from({length:10},(_,i)=>[86,44+i*16,4,27,14,171-i*16,.45,.37]),
    [119,115,3,3,24,94]
  ],
  battery_rack: [
    // Shelves and uprights surround two banks of cells.
    ...[44,105,160].map(y=>[83,y,21,62,11,171-y,.51,.32]),
    [11,42,5,4,132,132],[41,65,5,4,131,131],[155,20,5,4,139,139],
    ...[0,1].flatMap(row=>[0,1,2].map(i=>
      [59+i*34,89+row*53-i*11,10,15,34,71-row*35,.55,.32])),
    [123,13,19,21,39,169,.56,.31],[72,28,16,39,21,148,.48,.31],
    [18,49,10,14,116,133],[30,76,7,6,89,100],[145,45,6,6,31,130]
  ],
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
    // Apply the same affine correction as fitTexture (notably desk_monitors).
    if(def.fit){
      const [sx,shear,,sy,,offset]=def.fit;
      y=shear*x+sy*y+offset/2;
      x*=sx;
      h*=sy;
    }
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
