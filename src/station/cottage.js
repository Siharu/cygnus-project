import {tagStaticShadow} from '../env/shadow_casters.js';
// The old cottage painting doubles as an atlas. UV landmarks are in its
// original 333 x 237 pixels. Local +Z is the front, +X the barrel shelter.
export function buildCottage(T, building, glass) {
  const pos = [], uv = [], rgb = [];
  function face(points, pixels, light = 1) {
    for (let i=2; i<points.length; i++) {
      for (const j of [0,i-1,i]) {
        pos.push(...points[j]);
        uv.push(pixels[j*2]/333, 1-pixels[j*2+1]/237);
        rgb.push(light,light,light);
      }
    }
  }
  const front = (x,X,z,y,Y,p,l) => face([[x,Y,z],[X,Y,z],[X,y,z],[x,y,z]],p,l);
  const side = (x,z,Z,y,Y,p,l) => face([[x,Y,Z],[x,Y,z],[x,y,z],[x,y,Z]],p,l);
  const roof = (x,X,z,Z,y,Y,p,l) => face([[x,y,Z],[x,y,z],[X,Y,z],[X,Y,Z]],p,l);

  // Main timber shell, loft and pitched tin roof.
  const gable = [53,83,178,116,178,196,53,165];
  for (const z of [2.45,-3.45]) {
    front(-4,2,z,0,4.05,gable);
    face([[-4,4.05,z],[-1,6,z],[2,4.05,z]], [53,83,109,41,178,116]);
  }
  for (const x of [-4,2]) side(x,-3.45,2.45,0,4.05,[178,116,290,83,290,163,178,196],.91);
  roof(-1,2.3,-3.75,2.75,6.1,3.96,[109,40,224,2,297,80,181,114],1.08);
  roof(-1,-4.3,-3.75,2.75,6.1,3.96,[109,40,224,2,297,80,181,114],.8);
  side(2.3,-3.75,2.75,3.78,3.96,[181,114,297,80,295,85,181,120]);
  // Raised loft sash and the entry bay.
  front(-1.65,-.56,2.49,3.58,4.9,[106,70,130,76,130,106,106,100]);
  front(.26,1.92,2.49,.68,3.37,[134,116,175,125,175,190,134,180]);
  front(-4,.18,4.05,0,2.68,[19,131,97,151,97,212,19,190]);
  side(.18,2.45,4.05,0,2.68,[97,151,134,138,134,198,97,212]);
  side(-4,2.45,4.05,0,2.68,[97,151,134,138,134,198,97,212],.72);
  face([[-4.25,2.75,4.32],[-4.25,3.17,2.35],[.44,3.17,2.35],[.44,2.75,4.32]],
       [9,125,69,101,161,117,101,150]);
  front(-4.25,.44,4.32,2.61,2.75,[10,125,101,149,101,153,10,130]);

  // Walk-up, with independent risers and worn tread surfaces.
  for (let i=0; i<4; i++) {
    const z=2.5+i*.43, y=.8-i*.2;
    roof(.32,1.99,z,z+.44,y,y,[122,201,133,194,168,203,158,210]);
    front(.32,1.99,z+.44,0,y,[122,201,158,210,158,217,122,208],.83);
    side(1.99,z,z+.44,0,y,[158,210,168,203,168,212,158,217],.69);
  }
  // Lean-to, uprights and open gaps between the stored drums.
  roof(1.96,4.27,-3.43,1,3.16,2.44,[205,128,284,106,330,144,257,165]);
  side(4.27,-3.43,1,2.28,2.44,[257,165,330,144,329,149,257,170]);
  function post(x,z,h) {
    front(x-.09,x+.09,z+.09,0,h,[253,165,258,165,258,214,253,214]);
    side(x+.09,z-.09,z+.09,0,h,[258,165,261,165,261,214,258,214],.79);
  }
  for(const z of [-3.16,-1.15,.82]) post(4.08,z,2.5);
  post(-3.87,4.07,2.74); post(.12,4.07,2.74);
  function drum(x,z,r,h,u,v,w,height) {
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6, b=a+Math.PI/6;
      const rim=(angle,y)=>[x+r*Math.cos(angle),y,z+r*Math.sin(angle)];
      const edge=angle=>[u+w*Math.cos(angle),v+w*.36*Math.sin(angle)];
      face([[x,h,z],rim(a,h),rim(b,h)],[u,v,...edge(a),...edge(b)]);
      const strip=angle=>u+w*Math.cos(angle+Math.PI/4);
      face([rim(a,h),rim(b,h),rim(b,0),rim(a,0)],
           [strip(a),v+3,strip(b),v+3,strip(b),v+height,strip(a),v+height],.91+.13*Math.cos(a));
    }
  }
  drum(2.58,1.87,.48,1.4,202,182,11,27);
  drum(2.57,2.94,.41,.89,180,197,9,18);
  drum(3.58,1.58,.38,1,226,197,8,18);
  drum(3.42,-.63,.43,1.25,202,182,11,27);
  drum(-3.36,1.31,.35,6.3,103,13,8,26);

  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.computeVertexNormals();
  const source=building.s.material;
  const mat=new T.MeshBasicMaterial({map:source.map,vertexColors:true,side:T.DoubleSide,alphaTest:.4});
  mat.color=source.color; // shared with the station's weather and lamp tint
  mat.stencilWrite=true; mat.stencilRef=1; mat.stencilZPass=T.ReplaceStencilOp;
  glass(mat);
  const mesh=new T.Mesh(geo,mat);
  mesh.position.copy(building.s.position);
  mesh.name='Operator cottage';tagStaticShadow(mesh,{range:43,extent:10});building.s.shadowModel=mesh;
  return mesh;
}
