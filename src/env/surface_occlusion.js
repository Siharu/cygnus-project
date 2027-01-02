// Sample the same real light-space depth map on material surfaces. The
// aperture kernel increases at a low sun, with a small bias on true surfaces.
export function surfaceOcclusionUniforms(T,shared) {
 return {uSurfaceDepth:shared?.uFixedDepth??{value:null},uSurfaceVP:shared?.uFixedVP??{value:new T.Matrix4()},
   uSurfaceShadow:shared?.uObjectShade??{value:0},uSurfaceSoft:shared?.uGroundShadowSoft??{value:1}};
}
export const SURFACE_OCCLUSION_GLSL=`
uniform sampler2D uSurfaceDepth;
uniform mat4 uSurfaceVP;
uniform float uSurfaceShadow,uSurfaceSoft;
float surfaceCoverage(vec3 p){
 if(uSurfaceShadow<.005)return 0.;
 vec3 q=(uSurfaceVP*vec4(p,1.)).xyz*.5+.5;
 float border=max(abs(q.x-.5),abs(q.y-.5));
 if(q.z<=0.||q.z>=1.)return 0.;
 return (1.-smoothstep(.36,.49,border))*smoothstep(.005,.055,uSurfaceShadow);
}
float surfaceOcclusion(vec3 p,float softness){
 if(uSurfaceShadow<.005)return 0.;
 vec3 q=(uSurfaceVP*vec4(p,1.)).xyz*.5+.5;
 float border=max(abs(q.x-.5),abs(q.y-.5));
 if(border>.49||q.z<=0.||q.z>=1.)return 0.;
 float v=0.;float r=(1.9+uSurfaceSoft*1.1+softness*9.8)/1024.;
 for(int i=0;i<12;i++){
   float a=float(i)*2.39996323;vec2 o=vec2(cos(a),sin(a))*sqrt((float(i)+.5)/12.)*r;
   float gap=q.z-texture2D(uSurfaceDepth,q.xy+o).r;
   v+=smoothstep(.0014,.0035,gap);
 }
 return v/12.;
}
`;
