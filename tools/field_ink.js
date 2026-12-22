// Orthographic sprite bake. Depth differences are measured in output texels,
// so contact shadows and the pen width scale with the finished art.
export function inkPass(T,renderer,scene,camera,canvas,icon) {
  const {width:w,height:h}=canvas, ctx=canvas.getContext('2d');
  const frame=ctx.getImageData(0,0,w,h), pixels=frame.data;
  const target=new T.WebGLRenderTarget(w,h);
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  const bytes=new Uint8Array(w*h*4);
  scene.overrideMaterial=depth;
  renderer.setRenderTarget(target);
  renderer.render(scene,camera);
  renderer.readRenderTargetPixels(target,0,0,w,h,bytes);
  renderer.setRenderTarget(null);
  scene.overrideMaterial=null;
  target.dispose();depth.dispose();
  const z=new Float32Array(w*h), tone=new Float32Array(w*h);
  const scale=(camera.far-camera.near)*h/(camera.top-camera.bottom);
  for(let i=0;i<z.length;i++){
    const j=4*((h-1-Math.floor(i/w))*w+i%w);
    pixels[i*4+3]=pixels[i*4+3]>=128 ? 255 : 0;
    // r187 packs most-significant depth into red, not alpha (r128 order).
    z[i]=pixels[i*4+3] ? scale*(bytes[j]+bytes[j+1]/256+bytes[j+2]/65536+bytes[j+3]/16711680)/256 : Infinity;
    tone[i]=(pixels[4*i]+2*pixels[4*i+1]+pixels[4*i+2])/4;
  }
  const near=[-1,1,-w,w], around=[...near,-w-1,-w+1,w-1,w+1];
  for(let i=w+1;i<z.length-w-1;i++){
    const j=i*4;
    if(!isFinite(z[i])){
      if(near.some(k=>isFinite(z[i+k])))pixels.set([14,12,18,255],j);
      continue;
    }
    let contact=0, edge=0, rim=0;
    for(const k of around){
      const dz=z[i]-z[i+k];
      if(Math.abs(k)===1 || Math.abs(k)===w){
        if(dz>2.4)edge=Math.max(edge,.67);
        if(dz< -2.4 && k<0)rim=Math.max(rim,39);
        if(tone[i+k]-tone[i]>28)edge=Math.max(edge,.36);
      }
      for(const r of [2,4,7]){
        const d=(z[i]-z[i+r*k])/r;
        if(d>.55 && d<12)contact+=Math.min(1,(d-.55)*.8);
      }
    }
    const gain=(1-edge)*Math.max(.4,1-.036*contact);
    const light=tone[i];
    for(let c=0;c<3;c++){
      const v=pixels[j+c]*.82+light*.18;
      const value=(v*(icon ? 1.08 : 1.14)-(icon ? 17 : 26)+rim)*gain;
      pixels[j+c]=[6,5,10][c]+Math.round(Math.max(0,value)/5)*5;
    }
  }
  ctx.putImageData(frame,0,0);
}
