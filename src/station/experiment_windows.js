// Recesses cut into private clones of the two floodplain building meshes.
import {paintProjection} from './field_paint.js';
export function recessExperimentWindows(T,obj,key){
  if(key!=='command_post'&&key!=='mess_hut')return [];
  const hut=key==='mess_hut', w=hut?6:10, d=hut?6:8;
  const walls=['+z','-z','+x','-x'].map(id=>{
    const axial=id[1]==='x', sign=id[0]==='+'?1:-1;
    const u=axial?d/2:w/2, v=axial?w/2:d/2, holes=[];
    if(axial)for(let c=1-d/2;c<d/2;c+=2)holes.push({c,b:1.25,t:2.61,r:.675});
    else for(let c=1-w/2;c<w/2;c+=2)if(!(sign===1&&Math.abs(c)<1.8))holes.push({c,b:1.18,t:2.60,r:.715});
    if(id==='+z')holes.push({c:0,b:.30,t:2.47,r:1.02,door:true});
    return {id,axial,sign,u,v,holes};
  });
  const wallName=hut?'paint_946944':'paint_807261', baseName=hut?'paint_473530':'paint_3b4335',trimName=hut?'paint_694938':'paint_565f46';
  const glassColors=new Set(['paint_192b36','paint_314449','paint_365569','paint_eb9b45','paint_f8cf76']);
  let wallMat,baseMat,sidingMat;const parts=[];
  obj.traverse(m=>{if(m.isMesh&&m.geometry.attributes.position&&!Array.isArray(m.material))parts.push(m);});
  for(const m of parts){
    const name=m.material.name;
    if(name===wallName)wallMat=m.material;
    if(name===baseName)baseMat=m.material;
    if(name==='paint_312826')sidingMat=m.material;
    const g=m.geometry,p=g.attributes.position,idx=g.index;
    const count=idx?idx.count:p.count,out=[];
    const xyz=i=>[p.getX(i),p.getY(i),p.getZ(i)];
    const index=i=>idx?idx.getX(i):i;
    for(let i=0;i<count;i+=3){
      const ids=[index(i),index(i+1),index(i+2)], pts=ids.map(xyz);
      const lo=[0,1,2].map(a=>Math.min(...pts.map(q=>q[a]))),hi=[0,1,2].map(a=>Math.max(...pts.map(q=>q[a])));
      let remove=glassColors.has(name)&&hi[1]<2.57&&lo[1]>1.16;
      for(const f of walls){
        const ax=f.axial?0:2, ta=f.axial?2:0;
        const near=Math.min(lo[ax]*f.sign,hi[ax]*f.sign)-f.v;
        const far=Math.max(lo[ax]*f.sign,hi[ax]*f.sign)-f.v;
        if(name===wallName&&near>-.026&&far<.026&&hi[ta]-lo[ta]>f.u*1.7&&hi[1]-lo[1]>2.7&&lo[1]<.32&&hi[1]<3.23)remove=true;
        // Rebuild the main south plinth face either side of the real doorway.
        if(f.id==='+z'&&name===baseName&&near>.019&&far<.061&&hi[ta]-lo[ta]>f.u*1.7&&hi[1]-lo[1]>.70&&lo[1]<.32&&hi[1]<1.12)remove=true;
        if(near<-.027||far>.43||hi[1]>2.654||lo[1]<.26)continue;
        const long=hi[ta]-lo[ta];
        // Horizontal hut siding and narrow uprights must not cross cut-outs.
        if(hut&&name==='paint_312826'&&long>f.u*1.7&&hi[1]-lo[1]<.045&&near>.020&&far<.085){remove=true;continue;}
        if(hut&&name==='paint_473530'&&long<.14&&lo[1]<.27&&hi[1]>2.8)continue;
        if(long>1.8)continue;
        const c=(lo[ta]+hi[ta])*.5;
        for(const h of f.holes){
          if(Math.abs(c-h.c)>h.r+.28)continue;
          if(h.door){
            if(Math.abs(c)<=1.12&&near>-.01&&far<.36&&hi[1]<=2.5&&lo[1]>=.26&&[baseName,trimName,'paint_312826','paint_b6af95','paint_737973'].includes(name))remove=true;
          }else if(lo[1]>=h.b-.38&&hi[1]<=h.t+.045&&[baseName,'paint_312826','paint_737973','paint_694938'].includes(name))remove=true;
        }
      }
      if(!remove)out.push(...ids);
    }
    if(out.length!==count){const copy=g.clone();copy.setIndex(out);m.geometry=copy;}
  }
  if(!wallMat)return [];
  const frameMat=new T.MeshStandardMaterial({color:hut?0x28231e:0x293432,roughness:.87});
  const revealMat=new T.MeshStandardMaterial({color:hut?0x382d24:0x3c4339,roughness:.96});
  for(const mat of [frameMat,revealMat]){
    mat.onBeforeCompile=sh=>{
      sh.vertexShader='varying vec3 weatherP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nweatherP=position;');
      sh.fragmentShader='varying vec3 weatherP;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       vec3 q=floor(weatherP*29.);
       float dirt=fract(sin(dot(q,vec3(12.9898,78.233,45.164)))*43758.5453);
       float stains=fract(sin(dot(floor(weatherP*3.),vec3(24.34,51.21,12.7)))*43758.5453);
       diffuseColor.rgb*=.72+.33*dirt+.15*stains;
       diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.18,.89,.70),smoothstep(.72,.98,stains)*.44);`);
    };
    mat.customProgramCacheKey=()=> 'experimental_weathered_reveal';
  }
  const pane=new T.MeshStandardMaterial({color:0x17252b,roughness:.34,metalness:.16});
  const glass=[];
  for(const f of walls){
    const norm=new T.Vector3(f.axial?f.sign:0,0,f.axial?0:f.sign);
    const at=(u,y,s)=>f.axial?[s*f.sign,y,u]:[u,y,s*f.sign];
    const quad=(l,r,b,t,s,mat,paint=false)=>{
      const g=new T.PlaneGeometry(r-l,t-b);
      if(f.axial)g.rotateY(f.sign*Math.PI/2);
      else if(f.sign<0)g.rotateY(Math.PI);
      g.translate(...at((l+r)/2,(b+t)/2,s));
      const m=new T.Mesh(g,mat);if(paint)paintProjection(T,m,key);obj.add(m);return m;
    };
    function fill(b,t,s,mat,holes,span=f.u){
      const ys=[b,t,...holes.flatMap(h=>[Math.max(b,h.b),Math.min(t,h.t)]).filter(y=>y>b&&y<t)].sort((a,b)=>a-b);
      for(let i=1;i<ys.length;i++){
        const a=ys[i-1],z=ys[i];if(z-a<.0001)continue;
        const hh=holes.filter(h=>h.b<(a+z)/2&&h.t>(a+z)/2).sort((a,b)=>a.c-b.c);
        let l=-span;for(const h of hh){if(h.c-h.r>l)quad(l,h.c-h.r,a,z,s,mat,true);l=h.c+h.r;}
        if(l<span)quad(l,span,a,z,s,mat,true);
      }
    }
    fill(.28,3.20,f.v,wallMat,f.holes);
    // Restore the narrow brown siding lines where the original hut strips
    // crossed a newly cut opening. The fill operation stops at each reveal.
    if(hut&&sidingMat&&(f.id==='+z'||f.id==='+x'))for(let i=0;i<14;i++){
      const y=.32+i*.193;fill(y-.0125,y+.0125,f.v+.024,sidingMat,f.holes,f.u-.10);
    }
    if(f.id==='+z'&&baseMat)fill(.28,1.1,f.v+.04,baseMat,f.holes.filter(h=>h.door),f.u+.04);
    for(const h of f.holes){
      const {c,b,t,r}=h, depth=h.door?.24:.18, s=f.v-depth;
      const box=(u,y,n,a,b,d,mat)=>{
        const m=new T.Mesh(new T.BoxGeometry(f.axial?d:a,b,f.axial?a:d),mat);
        m.position.set(...at(u,y,n));obj.add(m);
      };
      // Lintels, side reveals and sills reach INTO the wall, not out of it.
      for(const e of [-1,1])box(c+e*(r-.036),(b+t)/2,(f.v+s)/2,.072,t-b,depth,revealMat);
      for(const y of [b+.036,t-.036])box(c,y,(f.v+s)/2,2*r-.13,.072,depth,revealMat);
      const sill=h.door?b+.78:b+.09;
      if(h.door)quad(c-r+.06,c+r-.06,b+.034,sill,s,frameMat);
      for(const x of [c-r+.095,c,c+r-.095])box(x,(sill+t)/2,s+.012,.055,t-sill-.05,.025,frameMat);
      for(const y of [sill+.045,t-.09,h.door?t-.54:(b+t)/2])box(c,y,s+.012,r*2-.14,.053,.024,frameMat);
      const m=quad(c-r+.12,c+r-.12,sill+.025,t-.091,s,pane);
      const position=new T.Vector3(...at(c,(sill+t)/2,s));
      m.userData={experimentGlass:true,windowNormal:norm.toArray(),windowPoint:position.toArray(),sheltered:!!h.door};
      glass.push(m);
    }
  }
  return glass;
}
