// Original periodic stroke atlas for the painted marine finish. Each texel is
// pigment coverage, not a photograph; strokes are assembled from tapered, curved
// bristle-shaped dabs with scalloped contours and broken dry edges. World-space
// advection in the shader preserves the paint character without a static screen
// overlay. The physical height/gradient remain the independent marine swell.
const SIZE=256;
function randomSource(seed){
 let s=seed>>>0;
 return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
}
const wrap=(x,n)=>(x%n+n)%n;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function paintedOceanData(size=SIZE){
 if(!Number.isInteger(size)||size<32||size>1024||(size&(size-1)))throw new RangeError('Paint texture requires a power of two from 32 to 1024.');
 const dat=new Uint8Array(size*size*4),rnd=randomSource(0x370b24c3);
 const k=size/SIZE;
 for(let i=0;i<dat.length;i+=4){dat[i]=128;dat[i+3]=114;}
 // Length/width refer to a 256px master painting; texel-center evaluation is
 // independent of the output raster resolution. Wrap the actual stroke geometry.
 function dab(x,y,length,width,curve,tilt,channel,pigment,opacity,grain){
  const rx=length*.5+3,ry=width*.5+Math.abs(curve)+Math.abs(tilt)+3;
  const phase=rnd()*6.28,phase2=rnd()*6.28;
  for(let j=Math.floor((y-ry)*k);j<Math.ceil((y+ry)*k);j++)for(let i=Math.floor((x-rx)*k);i<Math.ceil((x+rx)*k);i++){
   const u=((i+.5)/k-x)/(length*.5),a=Math.abs(u);
   if(a>=1)continue;
   // Uneven flat brush edge, rounded/tapered ends and subtle directional curl.
   const ctr=curve*(u*u-.42)+tilt*u+Math.sin(u*7+phase)*width*.085;
   const profile=Math.pow(Math.max(0,1-a),.38)*(1+.13*Math.sin(9*u+phase2)+.07*Math.sin(23*u-phase));
   const dy=(j+.5)/k-y-ctr;
   const v=Math.abs(dy)/(width*.5*profile+.04);
   const edge=clamp((1-v)*2.8,0,1);
   if(edge<=0)continue;
   const bristle=.72+.28*Math.sin((dy+.2*u)*2.3+phase);
   const g=1.-grain*(1.-bristle)*(.45+.55*a);
   const idx=(wrap(j,size)*size+wrap(i,size))*4+channel;
   const alpha=clamp(edge*opacity*g,0,1);
   dat[idx]=Math.round(dat[idx]*(1-alpha)+pigment*alpha);
  }
 }
 // Broad opaque overlapping pigment masses, with varying values and edge shapes
 // rather than a noise field at every pixel.
 for(let i=0;i<910;i++){
  const x=rnd()*256,y=rnd()*256,L=12+rnd()*37,W=3+rnd()*11;
  dab(x,y,L,W,(rnd()-.5)*W*.9,(rnd()-.5)*W*.85,0,54+rnd()*151,.52+rnd()*.46,.3);
 }
 // Distinct broken highlights and cool shadow slashes. Multiple joined brush
 // strokes are placed near one another; across the crests they look hand-laid.
 for(let i=0;i<460;i++){
  const x=rnd()*256,y=rnd()*256,L=7+rnd()*23,W=1.8+rnd()*4.2;
  dab(x,y,L,W,(rnd()-.5)*W*1.6,(rnd()-.5)*W*1.6,1,130+rnd()*125,.70+rnd()*.3,.78);
  if(rnd()>.45)dab(x+L*.61,y+(rnd()-.5)*2.5,L*(.27+rnd()*.28),W*.7,.25,-.13,1,86+rnd()*152,.86,.9);
  if(rnd()>.22)dab(x-1,y+W*1.2,L*.82,W*.8,-.4,.2,3,rnd()<.66?16:218,.92,.5);
 }
 // Thin bristle-like froth and tiny clusters, separate from wash and highlight
 // channels so physical crest coverage determines where actual foam is drawn.
 for(let i=0;i<670;i++){
  const x=rnd()*256,y=rnd()*256,L=3+rnd()*13,W=1.2+rnd()*2.8;
  dab(x,y,L,W,(rnd()-.5)*W*1.6,(rnd()-.5)*W,2,118+rnd()*137,.83+rnd()*.17,.9);
 }
 return dat;
}
const cache=new WeakMap();
export function createPaintedOceanUniforms(T,enabled=true){
 let texture=cache.get(T.DataTexture);
 if(!texture){
  texture=new T.DataTexture(paintedOceanData(),SIZE,SIZE,T.RGBAFormat,T.UnsignedByteType);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.generateMipmaps=true;
  // Near camera each stroke remains crisp, further out the mips suppress shimmer.
  texture.magFilter=T.NearestFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.name='Original painted sea brush atlas';texture.needsUpdate=true;
  cache.set(T.DataTexture,texture);
 }
 return {uPaintedOcean:{value:enabled?1:0},uOceanPigment:{value:texture}};
}
export const PAINTED_OCEAN_GLSL=`
uniform sampler2D uOceanPigment;
uniform float uPaintedOcean;
// x is across the wind, y along it: brush strokes run along wave crests. The
// independent small angled second layer breaks their periodicity. Both move
// in world-space with the ship course and local wind integration.
vec4 marinePigment(vec2 p,float t,float detail,float rough){
 vec2 d=normalize(uWaterWind+vec2(.00001,0.)),c=vec2(-d.y,d.x);
 vec2 advect=p+vec2(uSailing.x,0.)-uWaterDrift*.42-d*t*(.19+.22*rough);
 vec2 q=vec2(dot(advect,c),dot(advect,d));
 // Curl the stroke field itself with the large physical waves; do not sample
 // postprojection/screen UV. Larger brush marks and a short detail glaze.
 q.x+=.68*sin(q.y*.19+.4*t)+.4*sin(q.y*.53-q.x*.15);
 vec4 a=texture2D(uOceanPigment,q*.026);
 mat2 turn=mat2(.91,-.42,.42,.91);
 vec4 b=texture2D(uOceanPigment,(turn*q+vec2(3.2,-2.4))* .061+vec2(-.015,.017)*t);
 return vec4(mix(a.r,b.r,.27),max(a.g,b.g*.7*detail),
             mix(a.b,b.b,.37),mix(a.a,b.a,.34));
}
vec3 paintedMarineBody(vec3 original,vec4 pigment,vec4 swell,vec4 waves,
 vec3 normal,vec3 eye,float day,float twilight,float cloud,float rough,float shelfOff,float edge,
 float shadow,float cloudLight,float clearSky,vec3 sun,vec3 sunDir,vec3 moonDir,float lunar){
 // Restrained navy-green pigments. Broad physical facing is painted as softly
 // separated masses of dark wash, midtone and cerulean rather than a shiny lobe.
 vec3 deep=mix(vec3(.025,.044,.071),vec3(.042,.108,.169),day);
 vec3 mid=mix(vec3(.041,.075,.105),vec3(.104,.223,.292),day);
 vec3 upper=mix(vec3(.082,.128,.159),vec3(.226,.392,.465),day);
 float shoal=1.-smoothstep(.1,6.8,shelfOff);
 deep+=vec3(.005,.038,.040)*shoal*day;mid+=vec3(.022,.072,.060)*shoal*day;
 upper+=vec3(.043,.088,.045)*shoal*day;
 float physical=dot(normal,normalize(vec3(uWaterWind.x,.58,uWaterWind.y)));
 float body=clamp(.47+.37*(physical-.45)+.51*(pigment.r-.5)+
     .12*swell.x*edge+.14*(waves.z-.5),0.,1.);
 // Intrastroke gradients are subtle; two distinct pigment thresholds read as
 // planes of paint on the rolling surfaces, not a uniform monochrome gloss.
 float low=smoothstep(.22,.48,body),high=smoothstep(.57,.79,body);
 vec3 col=mix(mix(deep,mid,low),upper,high);
 col+=vec3(.042,.062,.068)*(pigment.r-.5)*(.43+.57*day);
 float brush=smoothstep(.13,.45,pigment.g)*smoothstep(.25,.69,body);
 float crest=smoothstep(.17,.63,swell.w)*(.44+.56*edge);
 float rim=mix(.41,.94,crest)*brush;
 vec3 paint=mix(vec3(.115,.183,.238),vec3(.48,.63,.65),day);
 paint=mix(paint,vec3(.57,.457,.34),twilight*.38*(1.-cloud));
 col=mix(col,paint,rim*.80);
 // The broad physical crests develop distinct broken pale crescents, with
 // pigment dashes trailing down the face like a hand-painted ocean animation.
 float crestBrush=smoothstep(.20,.58,swell.w)*smoothstep(.18,.66,pigment.g)*edge;
 col=mix(col,paint,crestBrush*(.56+.31*rough));
 col*=1.-.16*(1.-smoothstep(.12,.47,pigment.a));
 // Reflection is broad and fragmented by the brush pattern. Sunset/moon still
 // use actual world-locked body directions but never add pinpoint metallic glare.
 float glint=oceanSpecular(normal,eye,sunDir,rough,pigment.r);
 float moonGlint=oceanSpecular(normal,eye,moonDir,rough,pigment.r);
 float flare=smoothstep(.07,.27,glint)*smoothstep(.2,.63,pigment.g);
 col+=sun*clearSky*(.12*glint+.18*flare);
 col+=vec3(.30,.44,.67)*lunar*(1.-day)*(.11*moonGlint+.10*smoothstep(.07,.32,moonGlint)*brush);
 col*=mix(.79,1.,cloudLight)*(1.-.54*shadow)*mix(1.,.79,cloud*.68);
 // Lower light level at full night; clouds/weather and lightning remain in the
 // caller's physical path.
 col*=mix(.72+.18*lunar,1.,day);
 return col;
}
float paintedFoamCoverage(float foam,float crest,vec4 pigment,float rough){
 // Soft underwash, irregular upright froth clumps and sparse bristle tips. These
 // retain the original shore/bow/prop/crest envelope but break the opaque stripe.
 float nib=smoothstep(.10,.57,pigment.b);
 float stroke=smoothstep(.13,.60,pigment.g);
 float wash=foam*(.64+.43*stroke+.22*nib);
 float broken=crest*(.64+.64*nib+.31*stroke)*(.96+.20*rough);
 return clamp(max(wash,broken),0.,1.);
}
`;
