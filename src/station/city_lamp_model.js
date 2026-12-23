// One physical, native painted street lamp mesh. Its visible curved shaft,
// hood and lens cast directly through the common world mesh shadow pass.
const REGIONS={shaft:[0,0,16,64,48,29,55,92],socket:[16,0,16,32,48,95,56,117],
 arm:[32,0,16,32,35,12,44,17],housing:[32,32,32,24,10,10,26,17],
 lens:[16,32,16,16,10,19,20,21],plinth:[16,48,16,16,44,121,57,125]};
export function paintLampAtlas(T,source){
 const src=document.createElement('canvas');src.width=source.width;src.height=source.height;
 const sg=src.getContext('2d',{willReadFrequently:true});sg.drawImage(source,0,0);
 const pixels=sg.getImageData(0,0,src.width,src.height).data;
 const cv=document.createElement('canvas');cv.width=cv.height=64;
 const ctx=cv.getContext('2d'),out=ctx.createImageData(64,64);
 const ix=(x,y)=>(Math.max(0,Math.min(src.width-1,x))+Math.max(0,Math.min(src.height-1,y))*src.width)*4;
 const opaque=(x,y)=>{
  let i=ix(x,y);if(pixels[i+3]>128)return i;
  for(let r=1;r<=5;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
   i=ix(x+dx,y+dy);if(pixels[i+3]>128)return i;
  }return -1;
 };
 for(const [name,[x,y,w,h,sx,sy,ex,ey]] of Object.entries(REGIONS)){
  for(let v=0;v<h;v++)for(let u=0;u<w;u++){
   const t=(u+.5)/w,f=t<.5?t*2:(1-t)*2;
   const i=opaque(Math.round(sx+(ex-sx-1)*f),Math.round(sy+(ey-sy-1)*(v+.5)/h));
   const d=((y+v)*64+x+u)*4,fallback=name==='lens'?[161,132,69]:[75,69,78];
   for(let c=0;c<3;c++)out.data[d+c]=i>=0?pixels[i+c]:fallback[c];
   out.data[d+3]=255;
  }
 }
 ctx.putImageData(out,0,0);
 const tex=new T.CanvasTexture(cv);tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;return tex;
}
export function buildLampGeometry(T,reach,height){
 if(!Number.isFinite(reach+height)||reach<=0||height<=0)throw new RangeError('Invalid lamp dimensions');
 const positions=[],uvs=[],indices=[],colors=[];
 // Local +X points from foot toward the same authored head/light anchor.
 // Ring: [x,y,radius in bend plane, radius across the street].
 function surface(rings,region,segments=12){
  const [tx,ty,tw,th]=REGIONS[region],base=positions.length/3;
  let length=0;const lengths=[0];
  for(let i=1;i<rings.length;i++){length+=Math.hypot(rings[i][0]-rings[i-1][0],rings[i][1]-rings[i-1][1]);lengths.push(length);}
  for(let i=0;i<rings.length;i++){
   const [x,y,rad,wide]=rings[i],prev=rings[Math.max(0,i-1)],next=rings[Math.min(rings.length-1,i+1)];
   const dx=next[0]-prev[0],dy=next[1]-prev[1],len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
   for(let j=0;j<=segments;j++){
    const a=j/segments*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
    positions.push(x+nx*rad*c,y+ny*rad*c,wide*s);
    uvs.push((tx+.5+(tw-1)*j/segments)/64,1-(ty+.5+(th-1)*(1-lengths[i]/Math.max(length,.001)))/64);
    const shade=region==='lens'?1:.87+.13*(.5+.5*(-nx*c*.32+ny*c*.52+s*.68));colors.push(shade,shade,shade);
   }
  }
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<segments;j++){const a=base+i*(segments+1)+j,b=a+segments+1;indices.push(a,a+1,b,a+1,b+1,b);}
 }
 const h=height,t=reach;
 surface([[0,.005,.015,.015],[0,.012,.28,.28],[0,.07,.30,.30],[0,.17,.275,.275],[0,.23,.20,.20],[0,.235,.01,.01]],'plinth',10);
 surface([[0,.16,.18,.18],[0,h*.255,.18,.18],[0,h*.275,.205,.205],[0,h*.29,.18,.18],[0,h*.30,.135,.135]],'socket');
 surface([[0,h*.28,.135,.135],[0,h*.48,.13,.13],[0,h*.71,.115,.115],[0,h*.80,.115,.115]],'shaft');
 const arc=[];
 for(let i=0;i<=9;i++){const u=i/9,v=1-u;
  const x=t*(.79*u*u*u+3*.28*v*u*u);
  const y=h*.79*v*v*v+3*h*.954*v*v*u+3*(h+.26)*v*u*u+(h+.14)*u*u*u;
  const r=.115-.025*u;arc.push([x,y,r,r]);}
 surface(arc,'arm');
 surface([[t-.61,h+.12,.06,.07],[t-.39,h+.17,.15,.24],[t-.13,h+.19,.22,.35],
  [t+.18,h+.16,.215,.34],[t+.43,h+.12,.12,.23],[t+.51,h+.09,.015,.02]],'housing',16);
 surface([[t-.33,h-.065,.01,.015],[t-.24,h-.105,.065,.20],
  [t+.05,h-.13,.085,.25],[t+.29,h-.09,.05,.19],[t+.38,h-.055,.004,.015]],'lens',14);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
}
export function createCityLampFactory(T,source){
 const map=paintLampAtlas(T,source),geometries=new Map();
 return ({dx,dz,reach,height})=>{
  const key=[reach,height].map(n=>n.toFixed(5)).join(':');
  if(!geometries.has(key))geometries.set(key,buildLampGeometry(T,reach,height));
  const material=new T.MeshBasicMaterial({map,vertexColors:true,fog:true,side:T.FrontSide});
  const mesh=new T.Mesh(geometries.get(key),material);mesh.rotation.y=-Math.atan2(dz,dx);mesh.receiveShadow=true;return mesh;
 };
}
