// Keep the authored painted depot and its original geometry. Only the stretched
// shell panels are resampled at a local metre scale; other details (shutters,
// warning paint, lamps and roofs) remain the original atlas pixels. The damp
// foot of the wall uses actual small green clusters from that same painting.
export function installDepotFinish(material,flipY=true) {
  const before=material.onBeforeCompile;
  material.customProgramCacheKey=()=> 'depot-native-finish-v3-'+(flipY?1:0);
  material.onBeforeCompile=function(shader,renderer) {
    before.call(this,shader,renderer);
    shader.vertexShader='varying vec3 vDepotLocal;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvDepotLocal=position;');
    shader.fragmentShader='varying vec3 vDepotLocal;\n'+shader.fragmentShader.replace('#include <map_pars_fragment>',`#include <map_pars_fragment>
    #ifdef USE_MAP
      float depotMirror(float v) { return 1.-abs(mod(v,2.)-1.); }
      vec4 depotPigment(vec2 px) {
        // Pixel centers preserve the fine painted texture rather than
        // magnifying it into a blurry rectangle across a five metre panel.
        vec2 uv=(floor(px)+.5)/vec2(394.,211.);
        ${flipY?'uv.y=1.-uv.y;':''}
        return texture2D(map,uv);
      }
    #endif
    `).replace('#include <map_fragment>',`
      #include <map_fragment>
      #ifdef USE_MAP
        vec3 p=vDepotLocal;
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        float wall=1.-smoothstep(.08,.32,abs(n.y));
        float along=abs(n.x)>.7?p.z:p.x;
        // The shell itself, underneath independently modelled shutters and
        // trim; never replace the separate door/fitting/roof face artwork.
        float broad=wall*(1.-step(.012,abs(abs(p.z)-3.05)))*
          (1.-smoothstep(3.93,4.315,p.y));
        vec2 strip=vec2(195.+12.*depotMirror(along*2.1+.11*sin(p.y*.85)),
          106.+40.*depotMirror(p.y*.72+.16+along*.11));
        vec4 iron=depotPigment(strip);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*iron.rgb*.83,broad*iron.a*.92);
        // Restrained contact stain, on vertical bodies only. Clusters are
        // broken by native olive/lichen pixels, not a generic green gradient.
        // Mirrored sampling keeps repeated patch boundaries continuous.
        float damp=wall*(1.-smoothstep(.07,.84,p.y));
        vec2 mossUV=vec2(158.+28.*depotMirror(along*.68+p.z*.11),
          187.+10.*depotMirror(p.y*.91+along*.14));
        vec4 moss=depotPigment(mossUV);
        float leaf=smoothstep(.005,.095,moss.g-.83*moss.r);
        float pigment=damp*leaf*moss.a*.84;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*moss.rgb*1.10,pigment);
        diffuseColor.rgb*=1.-.13*damp*(1.-leaf*.45);
        // Painted light has the same day/night tint as before. A small
        // dimensional split gives the otherwise flat basic material a
        // discernible edge, without replacing the scene's dynamic shadows.
        float faceTone=mix(.87,1.,abs(n.z));
        diffuseColor.rgb*=mix(1.,faceTone,wall);
      #endif
    `);
  };
}

// Locally rooted native creeping plants, on the old foundation rather than
// scattered over the approach or behind a shutter. Two crossing planes per
// cluster make genuine local volume in both isometric and eye-level views.
// All are batched into one small static draw sharing the building's day tint.
export const DEPOT_GROWTH=[
  [-4.74,3.31,.88,.57,.08], [4.52,3.27,1.04,.68,-.11],
  [4.96,2.68,.82,.58,1.44], [5.26,-2.89,.92,.67,1.61],
  [4.56,-3.21,.80,.52,.06], [-4.65,-3.26,1.03,.69,-.04],
  [-5.13,1.92,.81,.59,1.50],[-5.13,-2.03,.92,.61,1.67]
];
export function buildDepotGrowth(T,plantMap,tint){
  const position=[],uv=[],colors=[],index=[];
  for(const [x,z,w,h,angle] of DEPOT_GROWTH){
    for(const a of [angle,angle+Math.PI*.50]){
      const dx=Math.cos(a)*w*.5,dz=Math.sin(a)*w*.5;
      const start=position.length/3;
      position.push(x-dx,.025,z-dz,x+dx,.025,z+dz,
        x+dx,h,z+dz,x-dx,h,z-dz);
      uv.push(0,0,1,0,1,1,0,1);
      for(const shade of [.68,.68,.95,.95])colors.push(shade,shade,shade);
      index.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(index);geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const material=new T.MeshBasicMaterial({map:plantMap,side:T.DoubleSide,alphaTest:.45,
    vertexColors:true,fog:true,stencilWrite:true,stencilRef:1,stencilZPass:T.ReplaceStencilOp});
  material.color=tint;
  const mesh=new T.Mesh(geometry,material);mesh.name='native rooted depot flora';
  return mesh;
}
