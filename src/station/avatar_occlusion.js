// Draw only the part of the current player sprite hidden by depth-writing world
// geometry. Never alter prop opacity, depth, collisions, or gameplay state.
// The caller MUST invoke this after the ordinary world render, on its same
// depth-bearing target, and not from reflection/cinematic/map render paths.
const vertexShader=`
 uniform mat3 spriteUV;
 varying vec2 vSpriteUV;
 void main(){
   vSpriteUV=(spriteUV*vec3(uv,1.0)).xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
 }
`;
const fragmentShader=`
 uniform sampler2D spriteMap;
 uniform vec2 texel;
 uniform float cutoff;
 uniform vec3 tint;
 varying vec2 vSpriteUV;
 float solid(vec2 uv){return step(cutoff,texture2D(spriteMap,uv).a);}
 void main(){
   float center=solid(vSpriteUV);
   if(center<.5)discard;
   float inside=min(min(solid(vSpriteUV+vec2(texel.x,0.0)),solid(vSpriteUV-vec2(texel.x,0.0))),
                    min(solid(vSpriteUV+vec2(0.0,texel.y)),solid(vSpriteUV-vec2(0.0,texel.y))));
   // A single native-sprite texel rim and a quiet fill; no position marker.
   gl_FragColor=vec4(tint,mix(.56,.13,inside));
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`;
export function createAvatarOcclusion(T){
 const scene=new T.Scene();
 const material=new T.ShaderMaterial({
   uniforms:{spriteMap:{value:null},spriteUV:{value:new T.Matrix3()},texel:{value:new T.Vector2()},
     cutoff:{value:.5},tint:{value:new T.Color(0xd9c7a1)}},
   vertexShader,fragmentShader,
   transparent:true,depthWrite:false,depthTest:true,depthFunc:T.GreaterDepth,
   side:T.DoubleSide,stencilWrite:false,toneMapped:false,
   // Bias towards camera so ordinary visible sprite pixels cannot pass the
   // strict greater-than test due to rounding in raster depth.
   polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-2,
   fog:false
 });
 const mesh=new T.Mesh(undefined,material);
 mesh.frustumCulled=false;
 mesh.matrixAutoUpdate=false;
 scene.add(mesh);
 let disposed=false;
 return {
   render(renderer,camera,actor,target,enabled=true){
     if(disposed||!enabled||renderer.capabilities?.reversedDepthBuffer||renderer.capabilities?.logarithmicDepthBuffer||
        !target||target.depthBuffer!==true||
        renderer.getRenderTarget()!==target||!actor?.isMesh||!actor.visible||
        !camera.layers.test(actor.layers)||!actor.geometry)return false;
     for(let p=actor.parent;p;p=p.parent)if(!p.visible)return false;
     const src=actor.material,map=src?.map,image=map?.image;
     if(!map||!image||!(image.width>0&&image.height>0)||
        src.visible===false||src.depthWrite===false||!(src.alphaTest>0))return false;
     if(map.matrixAutoUpdate)map.updateMatrix();
     material.uniforms.spriteMap.value=map;
     material.uniforms.spriteUV.value.copy(map.matrix);
     material.uniforms.texel.value.set(1/image.width,1/image.height);
     material.uniforms.cutoff.value=src.alphaTest;
     mesh.geometry=actor.geometry;
     mesh.matrix.copy(actor.matrixWorld);mesh.matrixWorldNeedsUpdate=true;
     mesh.layers.mask=actor.layers.mask;
     const autoClear=renderer.autoClear;
     try{
       renderer.autoClear=false;
       renderer.render(scene,camera);
       return true;
     }finally{renderer.autoClear=autoClear;}
   },
   dispose(){
     if(disposed)return;
     disposed=true;
     material.uniforms.spriteMap.value=null;
     // The current sprite geometry and texture are owned by gameplay.
     scene.remove(mesh);material.dispose();
   }
 };
}
