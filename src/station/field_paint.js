// Sample the same painted landmarks as the station. Each swatch is a
// parallelogram given by its origin and two edge vectors in source pixels.
const swatches=[
  ['bld_residential_cottage',113,42,109,-35,64,69],
  ['interior_hub/cottage_s_floor',154,6,140,76,-140,76],
  ['interior_hub/cottage_s_left_wall',14,80,141,-50,0,105],
  ['interior_hub/cottage_s_left_wall',12,207,130,-47,0,32],
  ['interior_hub/cottage_p_bed',131,87,108,44,-61,36],
  ['interior_hub/cottage_p_bed',200,44,69,27,-39,37],
  ['interior_hub/cottage_p_bed',61,122,108,45,-46,29],
  ['architecture/office/roof',10,9,195,0,0,111],
  ['interior_hub/depot_s_left_wall',56,112,109,-38,0,67],
  ['interior_hub/cottage_p_bed',131,87,108,44,-61,36],
];
export async function stationPaint(T){
  const tiles=document.createElement('canvas');
  tiles.width=tiles.height=512;
  const ctx=tiles.getContext('2d'), images=new Map();
  for(const [file] of swatches)if(!images.has(file)){
    const img=new Image();
    img.src=new URL('../../assets/game/'+file+'.png',import.meta.url).href;
    images.set(file,img);
  }
  await Promise.all([...images.values()].map(im=>im.decode()));
  ctx.imageSmoothingEnabled=false;
  swatches.forEach(([file,x,y,a,b,c,d],i)=>{
    ctx.save();
    ctx.translate(i%4*128,Math.floor(i/4)*128);
    ctx.beginPath();ctx.rect(0,0,128,128);ctx.clip();
    const k=128/(a*d-b*c);
    ctx.transform(k*d,-k*b,-k*c,k*a,0,0);
    ctx.drawImage(images.get(file),-x,-y);
    ctx.restore();
  });
  const tex=new T.CanvasTexture(tiles);
  tex.flipY=false;
  tex.generateMipmaps=false;
  tex.magFilter=tex.minFilter=T.NearestFilter;
  return tex;
}

// Local projections stay fixed when a prop is turned or moved.
export function paintProjection(T,mesh,id){
  const {position:p,normal:n}=mesh.geometry.attributes;
  const coord=new Float32Array(3*p.count);
  const bed=['camp_cot','ward_bed','bunk'].includes(id);
  const hut=id==='mess_hut', school=id==='school_block';
  const institutional=['command_post','hospital_block'].includes(id);
  const plaster=/^(hospital|army)_(wall|window|door)$/.test(id);
  const trim=mesh.material.name.slice(6);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const up=Math.abs(n.getY(i)), u=Math.abs(n.getX(i))>.7 ? z : x;
    let tile=-1,s=0,t=0;
    if((hut||school) && y>=(hut?3.23:6.15) && up>.75){
      tile=0;s=x/3.45;t=Math.abs(z)/(hut?3.48:4.48);
    }else if(institutional && up>.92 && y>(id==='command_post'?3.2:11.94)){
      tile=7;s=x/6+.5;t=z/5+.5;
    }else if(institutional && up<.2 && ['807261','b6af95','496862','3b4335'].includes(trim)){
      tile=8;s=u/3.5;t=-y/2.92;
    }else if(bed && up>.6 && y>.5 && Math.abs(x)<.51){
      tile=z<-.45?5:z>.45?6:4;
      s=x+.5;t=tile===5?(z+.95)/.48:tile===6?(z-.45)/.55:(z+.45)/.9;
      if(id!=='camp_cot' && tile!==5){tile=9;t=z+.39;}
    }else if(id==='camp_floor'||id==='mess_table'||id==='pupil_desk'){
      tile=1;s=x/2.5+.5;t=z/2.5+.5;
    }else if(/_(wall|window|door)$/.test(id) && up<.2){
      tile=plaster?8:y<.97?3:2;s=x/2.5+.5;t=tile===3?1-y:(2.97-y)/2;
    }else if(hut && up<.25 && mesh.material.name.includes('946944')){
      tile=3;s=u/2;t=-y/1.5;
    }
    coord[i*3]=s;coord[i*3+1]=t;coord[i*3+2]=tile;
  }
  // Never interpolate a swatch number across a boundary. Keep the original
  // finish on bevels and narrow trim that cross two painted regions.
  const idx=mesh.geometry.index;
  const count=idx ? idx.count : p.count;
  const at=i=>3*(idx ? idx.getX(i) : i)+2;
  for(let i=0;i<count;i+=3){
    const a=at(i),b=at(i+1),c=at(i+2);
    if(coord[a]!==coord[b] || coord[b]!==coord[c])coord[a]=coord[b]=coord[c]=-1;
  }
  mesh.geometry.setAttribute('paintUV',new T.BufferAttribute(coord,3));
}

export const paintGLSL=`
  float tile=floor(vPaint.z+.5);
  if(tile>=0.){
    vec2 cell=vec2(mod(tile,4.),floor(tile/4.));
    vec2 st=1.-abs(mod(vPaint.xy,2.)-1.);
    vec4 texel=texture2D(stationAtlas,(cell+.01+.98*st)*.25);
    vec3 pigment=pow(texel.rgb,vec3(2.2));
    float luma=dot(pigment,vec3(.28,.60,.12));
    vec3 tinted=diffuseColor.rgb*clamp(luma*9.,.26,2.9);
    vec3 paint=tile==0. ? pigment*1.05 : mix(tinted,pigment,.68);
    if(tile>=7.)paint=diffuseColor.rgb*clamp(.43+5.*luma,.48,1.65);
    if(tile==5.)paint*=.68;
    if(tile==4. || tile==6.)paint=mix(diffuseColor.rgb,paint,.63);
    diffuseColor.rgb=mix(diffuseColor.rgb,paint,texel.a*.94);
  }
`;
