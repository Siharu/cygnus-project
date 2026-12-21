// Directional costume details baked once into the game texture cache.
export function raggedCoat(g,w,h,row) {
  const data=g.getImageData(0,0,w,h).data;
  const solid=(x,y)=>data[4*(x+y*w)+3]>128;
  const back=row===0||row===1||row===7;
  for(let y=27;y<62;y++){
    let l=0,r=w-1;
    while(l<w&&!solid(l,y)) l++;
    while(r>=0&&!solid(r,y)) r--;
    if(r-l<7) continue;
    const x=Math.floor((l+r)/2);
    // Slashes across the shoulder and a frayed, asymmetric hem.
    for(let i=l;i<=r;i++){
      if(!solid(i,y)) continue;
      const seam=y+Math.floor((i-x)*(back ? .44 : -.44));
      const hem=55+((i*13+row)%7);
      if(y>=hem && (i-l<3 || r-i<2)) g.clearRect(i,y,1,1);
      else if((seam===36||seam===40||seam===41)&&Math.abs(i-x)<7 || y===hem){
        g.fillStyle=seam===40?'#100f15':'#584944';
        g.fillRect(i,y,1,1);
      }
    }
  }
  // Threadbare cuff and drooping strips at the coat edge.
  for(let x=1;x<w-1;x++) if(solid(x,54)&&!solid(x-1,54)){
    g.fillStyle='#292531';g.fillRect(x,54,2,6+x%6);
    g.fillStyle='#63544a';g.fillRect(x,54,1,3+x%4);
  }
}

function pixelMap(T,w,h,paint) {
  const c=document.createElement('canvas'); c.width=w;c.height=h;
  paint(c.getContext('2d'));
  const map=new T.CanvasTexture(c);
  map.magFilter=map.minFilter=T.NearestFilter;
  map.generateMipmaps=false;
  return map;
}

// Mouth centres in the original 96px attack cells, frames 2–5.
// Left-facing rows mirror their right-facing counterparts.
const jaws = {
  attack_primary: [
    [[48,18],[48,29],[48,39],[48,33]],
    [[76,16],[76,32],[81,49],[81,31]],
    [[76,19],[73,46],[72,61],[73,48]],
    [[68,28],[61,57],[56,64],[68,56]],
    [[54,33],[51,57],[41,63],[44,60]]
  ],
  attack_secondary: [
    [[48,18],[48,27],[48,30],[48,25]],
    [[76,17],[76,28],[76,29],[76,24]],
    [[76,24],[74,41],[77,38],[76,31]],
    [[68,34],[67,49],[70,47],[69,45]],
    [[50,38],[49,50],[50,48],[50,45]]
  ],
  attack_tertiary: [
    [[48,18],[48,42],[48,22],[48,16]],
    [[76,18],[72,54],[76,23],[75,11]],
    [[76,24],[62,60],[74,31],[75,19]],
    [[68,35],[58,65],[70,40],[68,31]],
    [[50,38],[50,65],[50,42],[49,33]]
  ]
};

export function huskDetails(T,sc) {
  let jawMap, boneMap, chunkMap;
  function jaw(a,row,frame,fraction) {
    if(!a.jaw) {
      jawMap ??= pixelMap(T,104,32,g=>{
        for(let x=0;x<104;x++){
          const gap=Math.floor(5+Math.sin(x*.14)*1.5+5*(x/104)**3);
          for(const side of [-1,1]){
            const y=16+side*gap;
            g.fillStyle='#351c21'; g.fillRect(x,16,1,side*gap);
            g.fillStyle='#261720'; g.fillRect(x,y-4,1,9);
            g.fillStyle=x%7<3?'#854337':'#613035';g.fillRect(x,y-3,1,6);
            g.fillStyle='#b88b6b';g.fillRect(x,y+side*2,1,1);
            const tooth=(x>36?5:2)-(x+(side>0?3:0))%7;
            if(tooth>0){g.fillStyle='#dfd1a8';g.fillRect(x,y-side,1,-side*tooth)}
          }
        }
      });
      a.jaw=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:jawMap,side:T.DoubleSide,alphaTest:.45}));
      a.mesh.add(a.jaw);
    }
    const j=a.jaw;
    const angle=row*Math.PI/4, dx=Math.sin(angle), dy=Math.cos(angle)*.577;
    // The fully extended split mandible is four 26-pixel head lengths.
    const length=104*a.w/96*fraction;
    j.scale.set(length*Math.hypot(dx,dy),a.h*.32,1);
    j.rotation.z=Math.atan2(dy,dx);
    const [x,y]=jaws[a.atkClip][Math.min(row,8-row)][Math.max(0,frame-2)];
    // Tuck the root behind the cheek when the face is turned away.
    const centre = length/2 - (row===7 ? .49 : dy>.1 ? .24 : .06);
    j.position.set((row>4?48-x:x-48)*a.w/96+dx*centre,
      (48-y)*a.h/96+dy*centre,dy>.1?-.03:.03);
    j.visible=fraction>0;
  }
  function pieces(a,ctx) {
    if (!a.bones) a.bones=[];
    const parts=a.burst?.parts || [];
    for(let i=0;i<Math.max(parts.length,a.bones.length);i++){
      let mesh=a.bones[i];
      if(!mesh){
        boneMap ??=pixelMap(T,24,10,g=>{
          for(let x=0;x<24;x++){
            const r=Math.floor((24-x)/6);
            g.fillStyle=x<6?'#623131':'#937260';g.fillRect(x,5-r,1,1+2*r);
            g.fillStyle=x<3?'#a75947':'#e6d7b4';g.fillRect(x,5-r,1,r+1);
          }
        });
        chunkMap ??=pixelMap(T,24,16,g=>{
          g.fillStyle='#221b23';g.fillRect(1,5,16,8);g.fillRect(5,2,8,13);
          g.fillStyle='#59333a';g.fillRect(3,4,10,7);g.fillRect(7,3,4,10);
          g.fillStyle='#906254';g.fillRect(5,4,6,2);
          for(let y=4;y<13;y+=4){
            g.fillStyle='#ceb799';g.fillRect(12,y,8,2);g.fillRect(19,y-1,4,1);
          }
        });
        const chunk=i%3===1;
        mesh=new T.Sprite(new T.SpriteMaterial({map:chunk?chunkMap:boneMap,alphaTest:.4}));
        mesh.scale.set(chunk?1.04:.83,chunk ? .69 : .35,1);
        a.bones.push(mesh);
        sc.add(mesh);
      }
      const s=parts[i];
      mesh.visible=!!s;
      if(!s) continue;
      mesh.position.set(s.x,(ctx.elev?.(s.x,s.z)||0)+s.y,s.z);
      mesh.material.rotation=Math.atan2(-.577*(s.dx+s.dz),s.dx-s.dz);
    }
  }
  return {jaw,pieces};
}

// Match the Drifter's muted work clothes, warm light and deep ink shadows.
// Use neighbouring samples to keep isolated render noise out of the midtones.
const cloth=[0x100f15,0x1c2026,0x2c353c,0x384c54,0x51666a,0x768985,0xa9ada0,0xdac49a,0xedd7a9];
const hide=[0x110e13,0x211d20,0x332e30,0x48433e,0x605b4f,0x796e59,0x958367,0xc2a27b,0xe3c89a];
const wound=[0x160d13,0x31191c,0x522324,0x75322c,0x934438,0xaa5944,0xc67a56,0xd29b6f,0xdcb98f];
export function gradeHusk(image,kind) {
  const {data:d,width:w,height:h}=image;
  const src=new Uint8ClampedArray(d);
  const stride=w*4;
  for(let i=0;i<d.length;i+=4){
    if(src[i+3]<128)continue;
    const r=src[i],g=src[i+1],b=src[i+2];
    const red=r>g+12 && r>b+5;
    const palette=red?wound:kind==='skoth' && b>r?cloth:hide;
    let value=(r+2*g+b)/4, sum=value*3, weight=3;
    for(let j=0;j<4;j++){
      const n=i+(j===0?-4:j===1?4:j===2?-stride:stride);
      if(n<0||n>=w*h*4||src[n+3]<128)continue;
      const v=(src[n]+2*src[n+1]+src[n+2])/4;
      if(Math.abs(value-v)<36){sum+=v;weight++}
    }
    const tone=sum/weight;
    const level=Math.min(8,Math.round(tone/(kind==='skoth'?19:23)));
    const color=palette[level];
    for(let c=0;c<3;c++)d[i+c]=((color>>(16-c*8))&255)*.79+src[i+c]*.21;
  }
}
