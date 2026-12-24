// Station-only hand-placed ground wear. All color/detail comes from the
// existing native tile art. This painter never changes surface classification,
// walkable geometry or collision: it only composites albedo into the atlas.
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};

// Patch widths in metres, anchored to the actual station buildings. These
// represent distinct use patterns, not random scatter: compacted footpaths,
// gravel working/loading shoulders, damp forgotten edges and two road repairs.
export function stationGroundDetailPlan(b) {
  const plan=[];
  const add=(id,x,z,rx,rz,angle,tile,surface,opacity=.84)=>{
    // Soil 2 is the original darker mineral/aggregate plate; soil 3 is
    // the more compact, lighter brown plate. Give these local material
    // families their own physical motif size, instead of cycling all four
    // soil paintings at exactly the same 7m interval.
    const tileSpan=surface==='soil'?(tile==='soil2'?7.7:tile==='soil3'?6.0:7):
      surface==='shoulder'?6.3:surface==='earth-edge'?6.5:7;
    plan.push({id,x,z,rx,rz,angle,tile,surface,opacity,tileSpan,phase:plan.length*1.618});
  };
  const on=(id,dx,dz,rx,rz,angle,tile,surface,opacity)=>{
    const [building]=id.split(':');const p=b[building];
    add(id,p.x+dx,p.z+dz,rx,rz,angle,tile,surface,opacity);
  };
  // Frequent footfall: naturally flatter native brown dirt, in linked areas
  // near entrances and cleared access. Original flagstones and muddy tracks
  // are subsequently painted over this layer by bakeStationApproaches.
  on('station:entry',4.4,-.3,2.5,1.2,-.2,'soil3','soil',.82);
  on('station:shed-path',7.6,2.1,3.2,1.25,.22,'soil1','soil',.78);
  on('shed:approach',2.15,4.05,1.55,2.15,.28,'soil3','soil',.93);
  on('shed:working-yard',-.5,4.1,2.0,1.15,-.12,'soil2','soil',.9);
  on('shed:side-gravel',3.8,-1.2,.88,2.25,-.10,'soil2','soil',.82);
  on('cottage:porch',1.65,5.4,1.75,1.85,-.08,'soil3','soil',.88);
  on('cottage:path',.9,9.15,1.32,2.7,.18,'soil1','soil',.82);
  on('cottage:damp-side',-4.1,.8,1.6,2.7,.22,'grass3','earth-edge',.65);
  on('wtower:ladder',1.55,4.35,1.75,2.4,-.42,'soil2','soil',.9);
  on('wtower:access',0,11.85,1.55,4.3,-.09,'soil3','soil',.86);
  on('wtch:access',.1,4.7,1.62,2.5,-.13,'soil1','soil',.87);
  // The maintenance yard carries coarse aggregate and a darker damp band
  // beside the solid shed; central access stays more compacted.
  on('depot:aggregate',-.5,4.72,4.45,1.64,.06,'soil2','soil',.96);
  on('depot:compacted',-1.2,7.1,2.4,2.15,-.16,'soil3','soil',.82);
  on('depot:drainage',5.7,2.6,1.25,2.3,.19,'soil1','soil',.78);
  on('depot:edge',-7,2.4,1.6,3.2,-.21,'grass3','earth-edge',.66);
  // Old slab perimeter: earth and moss break into the least-trafficked corners.
  // Never wallpaper the intact paver centre: the baked native joints are kept.
  add('courtyard:nw-joint',-21.75,-8.8,1.3,.92,.28,'grass3','paver-edge',.73);
  add('courtyard:west-edge',-21.9,-3.7,.87,2.7,.11,'soil2','paver-edge',.81);
  add('courtyard:sw-chipped',-20.5,4.92,2.15,.98,-.18,'soil2','paver-edge',.85);
  add('courtyard:east-moss',-1.85,-3.3,.98,2.55,-.09,'grass3','paver-edge',.69);
  add('courtyard:se-chipped',-4.1,4.96,1.8,1.05,.12,'soil2','paver-edge',.7);
  add('courtyard:relay-edge',-18.7,-16.7,.9,1.95,-.24,'grass3','paver-edge',.75);
  // Verge/drainage sediment and wear concentrated at the actual blocked ends.
  // Preserve the central road, painted dashes and checkpoint crosswalk.
  for(const side of [-1,1]){
    add('road:gravel-n-'+side,side*31.4,12.65,2.4,.83,side*.08,'soil2','shoulder',.86);
    add('road:gravel-s-'+side,side*32.2,20.65,2.6,1.04,side*.12,'soil2','shoulder',.88);
    add('road:repair-'+side,side*29.6,14.64,2.15,.87,.10,'asphalt1','asphalt',.88);
  }
  add('trail:silvan',-21.05,27.2,1.3,3.15,.04,'soil3','soil',.85);
  add('trail:unmarked',32.15,27,1.35,3.4,-.07,'soil1','soil',.82);
  add('ruin:weathered',28.5,-8,2.1,1.2,-.23,'soil2','paver-edge',.7);
  // Small transitions in the actual gaps around the outbuildings. These
  // reuse the existing grass3's native sparse leaf/soil artwork, not
  // uniform green scatter or random pixel noise. Keep the middle of
  // the paved yard/road and the water-tower evidence trail untouched.
  on('depot:west-dripline',-6.75,-.7,.55,1.75,.08,'grass3','earth-edge',.74);
  on('shed:east-reclaim',4.95,-.85,.83,1.38,-.14,'grass3','earth-edge',.71);
  on('wtch:back-verge',-1.8,-3.35,1.32,.77,.16,'grass3','earth-edge',.72);
  on('cottage:side-aggregate',4.65,3.05,.66,1.25,-.35,'soil2','soil',.85);
  return plan;
}

// Keep native paving variants spatially meaningful at the original shared
// 7m lattice. Center sees the visibly intact/brighter variant; unused edges
// favour the darker variants. Do not add another, conflicting slab grid.
export function stationPaveVariant(x,z,fallback) {
  if(x>-19&&x<-6&&z>-10&&z<3) return 1;
  if(x>-23&&x<-1&&z>-20&&z<6&&(x<-18||x>-6||z<-10))return ((Math.round(x+z)&1)?2:3);
  return fallback;
}

// Stable, irregular patch perimeter. A wide enough soft edge lets the worn
// material join the existing soil without a circular sticker or hard cut.
export function patchAlpha(p,x,z,zone) {
  const dx=x-p.x,dz=z-p.z,c=Math.cos(p.angle),s=Math.sin(p.angle);
  const u=(dx*c+dz*s)/p.rx,v=(-dx*s+dz*c)/p.rz,r=Math.hypot(u,v),a=Math.atan2(v,u);
  const edge=1+.12*Math.sin(3*a+p.phase)+.075*Math.sin(7*a-p.phase)+.045*Math.cos(11*a+p.phase);
  const w=1-smooth(edge-.22,edge+.055,r);
  if(w<=0)return 0;
  const [soil,asphalt,pave]=zone,grass=Math.max(0,1-soil-asphalt-pave);
  let material;
  if(p.surface==='soil')material=smooth(.20,.72,soil);
  else if(p.surface==='asphalt')material=smooth(.38,.88,asphalt);
  else if(p.surface==='shoulder')material=smooth(.13,.56,soil+grass)*(1-smooth(.05,.65,asphalt))*(1-smooth(.14,.5,pave));
  else if(p.surface==='earth-edge')material=smooth(.16,.65,soil+grass)*(1-smooth(.08,.55,asphalt+pave));
  else { // Paving corners only, not broad slabs or roadway.
    material=(1-smooth(.72,.97,pave))*smooth(.05,.33,pave+soil)*(1-smooth(.08,.4,asphalt));
  }
  return clamp(w*material*p.opacity);
}
// Isolate the original mineral pixels in the dark native gravel tile.
// Bright neutral stones gain a restrained lift while rust-brown earth and
// green growth stay unchanged. This is a local palette treatment in the
// existing aggregate patches, not sharpening, synthetic grain or a global
// colour filter.
export function nativeAggregatePigment(r,g,b) {
  if(g>r+3)return [r,g,b];
  const l=.299*r+.587*g+.114*b,w=(1-smooth(12,35,Math.max(r,g,b)-Math.min(r,g,b)))*smooth(35,78,l)*.48;
  if(w<=0)return [r,g,b];
  const neutral=l+12;
  return [Math.round(r+(neutral-r)*w),Math.round(g+(neutral-g)*w),Math.round(b+(neutral-b)*w)].map(v=>clamp(v,0,255));
}
export function paintStationGroundDetails(g,px,ppu,IM,b,zoneW) {
  for(const patch of stationGroundDetailPlan(b)){
    const tileSpan=patch.tileSpan;
    // A conservative rotated patch rectangle; mask tested in world coordinates.
    const c=Math.cos(patch.angle),s=Math.sin(patch.angle);
    const w=(Math.abs(c)*patch.rx+Math.abs(s)*patch.rz)*1.25,h=(Math.abs(s)*patch.rx+Math.abs(c)*patch.rz)*1.25;
    const x0=Math.floor(px(patch.x-w)),z0=Math.floor(px(patch.z-h));
    const W=Math.max(1,Math.ceil(px(patch.x+w))-x0),H=Math.max(1,Math.ceil(px(patch.z+h))-z0);
    const worldX=(x0-px(0))/ppu,worldZ=(z0-px(0))/ppu;
    const source=IM['tile_'+patch.tile];
    if(!source)throw new Error('Missing station detail tile: '+patch.tile);
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high';
    // Keep the base 7m tile lattice, but let the local aggregate and
    // compacted soil use slightly different source spacing. Offset each
    // patch deterministically so the same stone/grass pattern isn't repeated.
    const ox=(patch.phase*2.73)%tileSpan,oz=(patch.phase*4.13)%tileSpan;
    for(let z=Math.floor((worldZ-oz)/tileSpan)*tileSpan+oz;z<worldZ+H/ppu;z+=tileSpan)
      for(let x=Math.floor((worldX-ox)/tileSpan)*tileSpan+ox;x<worldX+W/ppu;x+=tileSpan)
        ctx.drawImage(source,(x-worldX)*ppu,(z-worldZ)*ppu,tileSpan*ppu+.5,tileSpan*ppu+.5);
    const pixels=ctx.getImageData(0,0,W,H);
    // Use the canonical zone field at 6 samples/m; smooth its interpolated
    // mask without touching full-resolution painted texture grains.
    const mx=Math.max(2,Math.ceil(W/ppu*6)+1),mz=Math.max(2,Math.ceil(H/ppu*6)+1);
    const field=new Float32Array(mx*mz);
    for(let j=0;j<mz;j++)for(let i=0;i<mx;i++){
      const x=worldX+i/(mx-1)*W/ppu,z=worldZ+j/(mz-1)*H/ppu;
      field[j*mx+i]=patchAlpha(patch,x,z,zoneW(x,z,1));
    }
    for(let y=0;y<H;y++){
      const my=(y+.5)/H*(mz-1),iy=Math.min(mz-2,Math.floor(my)),fy=my-iy;
      for(let x=0;x<W;x++){
        const m=(x+.5)/W*(mx-1),ix=Math.min(mx-2,Math.floor(m)),f=m-ix;
        const a=field[iy*mx+ix]*(1-f)+field[iy*mx+ix+1]*f;
        const b=field[(iy+1)*mx+ix]*(1-f)+field[(iy+1)*mx+ix+1]*f;
        const k=(y*W+x)*4+3,mask=a*(1-fy)+b*fy;
        if(mask>0&&patch.tile==='soil2'&&(patch.surface==='soil'||patch.surface==='shoulder')){
          const [r,g,b]=nativeAggregatePigment(pixels.data[k-3],pixels.data[k-2],pixels.data[k-1]);
          pixels.data[k-3]=r;pixels.data[k-2]=g;pixels.data[k-1]=b;
        }
        pixels.data[k]=Math.round(pixels.data[k]*mask);
      }
    }
    ctx.putImageData(pixels,0,0);
    g.drawImage(canvas,x0,z0);
  }
}

// Keep the native mineral/grit, little roots and leaf clusters instead of
// averaging every square metre into the same washed-brown compacted surface.
// The stoniest variant stays mostly intact; the footfall variant retains more
// of the fine dirt so that access paths have a distinct material.
export function stationSoilNativeWeight(variant) {
  return [.79,.83,.93,.68][variant&3];
}
function seeded(seed) {
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
// Slightly larger-than-texel material cues, anchored to real use and vegetation
// edges. Baked once, no added meshes, no animation, no impact on navigation.
// We deliberately avoid the narrative trail around the water tower and
// high-use central paved yard; surface residue is not an evidence marker.
export function stationSurfaceFeatures(b,zoneW){
  const rng=seeded(314010),features=[];
  const plot=(kind,x,z,rx,rz,angle,count)=> {
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let i=0;i<count;i++){
      const r=Math.sqrt(rng()),t=rng()*Math.PI*2;
      const u=Math.cos(t)*r*rx,v=Math.sin(t)*r*rz;
      const a=x+u*c-v*s,d=z+u*s+v*c;
      const [soil,asphalt,pave]=zoneW(a,d,1),grass=Math.max(0,1-soil-asphalt-pave);
      if(asphalt>.42||pave>.74)continue;
      if(kind==='leaf'&&(soil+grass<.4||grass<.18))continue;
      if(kind==='gravel'&&soil<.32)continue;
      if(Object.values(b).some(o=>o.rx&&Math.abs(a-o.x)<o.rx+.12&&Math.abs(d-o.z)<o.rz+.12))continue;
      features.push({kind,x:a,z:d,size:(kind==='gravel'?.08:.11)+rng()*(kind==='gravel'?.19:.19),rot:rng()*Math.PI*2,tone:Math.floor(rng()*3)});
    }
  };
  // Stony aprons where vehicles or tools have loosened aggregate.
  plot('gravel',b.shed.x+3.8,b.shed.z+4.5,1.7,3.1,.1,59);
  plot('gravel',b.shed.x-3.15,b.shed.z+4.05,1.85,1.4,-.2,39);
  plot('gravel',b.depot.x+1.1,b.depot.z+5.1,4.45,1.48,.06,95);
  plot('gravel',b.cottage.x+3.35,b.cottage.z+4.5,1.25,1.8,.16,29);
  plot('gravel',-21.8,4.25,1.4,2,.4,38);
  for (const side of [-1,1]) {
    plot('gravel',side*31.7,12.3,4.3,1.05,.04,84);
    plot('gravel',side*30.9,20.8,4.6,1.12,.04,80);
  }
  // Disconnected leaf mats around the forest edge, not artificial parallel rows.
  plot('leaf',-23.0,-6.0,1.5,3.3,.11,112);
  plot('leaf',-1.0,1.5,1.9,3.3,.22,91);
  plot('leaf',3.6,-7.2,1.6,2.4,.36,100);
  plot('leaf',19.7,4.0,1.7,2.0,-.5,64);
  plot('leaf',-20.4,25.9,1.55,3.25,.14,87);
  return features;
}
// Draw deliberately small clusters at the original 14–28px/m atlas scale.
// The darker adjacent pixels serve as contact and the broken top highlight
// matches the native painted rocks; no strokes/blur or global procedural grain.
export function paintStationSurfaceFeatures(g,px,ppu,b,zoneW){
  const tones={
    gravel:[['#433c33','#746e60','#9a9380'],['#3d3f39','#64665a','#929384'],['#4c3c30','#826b54','#a18a70']],
    leaf:[['#403729','#776244','#9b8454'],['#383b2b','#596043','#8a875a'],['#4a3928','#806040','#af905c']]
  };
  for(const p of stationSurfaceFeatures(b,zoneW)){
    const t=tones[p.kind][p.tone],s=Math.max(1,Math.round(p.size*ppu/3)),x=Math.round(px(p.x)),z=Math.round(px(p.z));
    // A tiny 4×3 footprint, rotated on the world pixel grid (not a smooth disc).
    const cs=Math.cos(p.rot),sn=Math.sin(p.rot);
    const dab=(u,v,w,h,col)=>{
      g.fillStyle=col;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const a=u+i,d=v+j;
        g.fillRect(Math.round(x+(a*cs-d*sn)*s),Math.round(z+(a*sn+d*cs)*s),s,s);
      }
    };
    g.globalAlpha=p.kind==='gravel'?.87:.83;
    if(p.kind==='gravel'){
      dab(-1,0,3,2,t[0]);dab(-2,-1,4,1,t[1]);dab(-1,-2,2,1,t[1]);dab(-1,-2,1,1,t[2]);dab(-2,-1,1,1,t[2]);
    }else{
      dab(-2,0,4,1,t[0]);dab(-1,-1,3,1,t[1]);dab(0,-2,1,1,t[2]);dab(-1,0,2,1,t[1]);dab(1,-1,1,1,t[2]);
    }
  }
  g.globalAlpha=1;
}
