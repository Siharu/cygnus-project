import {CAVERN_DRIPS,cavernRoofHeight,buildCavernFX,buildPassageSeeps} from './cave_cavern_fx.js';
// Carved limestone passage geometry. Collision follows cave_layout's walkable grid.
const hash=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n);};
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const field=(x,z)=>{const a=Math.floor(x),b=Math.floor(z),u=smooth(x-a),v=smooth(z-b);return lerp(lerp(hash(a,b),hash(a+1,b),u),lerp(hash(a,b+1),hash(a+1,b+1),u),v)};
export const CAVERN_OUTCROPS=[{x:58,z:-23,r:2.2,h:4.9},{x:90,z:13,r:2.3,h:5.5},{x:91,z:-21,r:1.7,h:4.1}];
export function caveFloorHeight(x,z){
 const old=-.032-.026*Math.sin(x*.7+z*.2)**2-.02*Math.sin(z*1.3-x*.35)**2;
 if(x<34)return old;
 const blend=smooth((x-34)/10),n=field(x*.13,z*.14),fine=field(x*.47,z*.48),crest=.25*Math.sin(x*.23+z*.13)*Math.cos(z*.27);
 let h=old+blend*((n-.44)*.65+crest+(fine-.5)*.18);
 h+=blend*.25*smooth((field(x*.07,z*.09)-.54)/.40);
 const apron=(1-smooth((Math.abs(z+7)-2.5)/5.5))*(1-smooth((x-57)/7));h*=1-.78*apron;
 for(const q of CAVERN_DRIPS){const d=Math.hypot(x-q.x,(z-q.z)/.83)/q.r;const wet=1-smooth((d-.62)/.62);h=lerp(h,-.24-.14*field(x*.6,z*.6),wet);}
 const stem=1-smooth((Math.hypot(x-69,z+7)-4.5)/3.5);const d=Math.hypot(x-69,z+7),a=Math.atan2(z+7,x-69),rootRidge=.14*Math.max(0,Math.cos(a*5+.4))*Math.exp(-((d-4.1)**2)/2.1);return lerp(h,0,stem)+rootRidge;
}
const k=(x,z)=>`${x},${z}`;
export function caveEdges(layout){const S=layout.cell||2,H=S/2,tiles=new Set(layout.tiles.map(q=>k(...q))),out=[];for(const[x,z]of layout.tiles){if(!tiles.has(k(x-S,z)))out.push([x-H,z-H,x-H,z+H,-1,0,x,z]);if(!tiles.has(k(x+S,z)))out.push([x+H,z-H,x+H,z+H,1,0,x,z]);if(!tiles.has(k(x,z-S)))out.push([x-H,z-H,x+H,z-H,0,-1,x,z]);if(!tiles.has(k(x,z+S)))out.push([x-H,z+H,x+H,z+H,0,1,x,z]);}return out;}
export function buildCaveTerrain(T,parent,layout,IM={}){
 const group=new T.Group();group.name='limestone cave';parent.add(group);const S=layout.cell||2,H=S/2,tiles=new Set(layout.tiles.map(q=>k(...q))),edges=caveEdges(layout);
 const tx0=Math.min(...layout.tiles.map(q=>q[0])),tz0=Math.min(...layout.tiles.map(q=>q[1])),W=1+Math.round((Math.max(...layout.tiles.map(q=>q[0]))-tx0)/S),D=1+Math.round((Math.max(...layout.tiles.map(q=>q[1]))-tz0)/S);
 const mask=new Uint8Array(W*D*4);mask.fill(255);
 const visTex=new T.DataTexture(mask,W,D,T.RGBAFormat);visTex.magFilter=visTex.minFilter=T.LinearFilter;visTex.needsUpdate=true;
 const cavernRange={value:0};const viewer={value:new T.Vector2(...layout.spawn)},fogTex={value:visTex},fogSize={value:new T.Vector4(tx0,tz0,W*S,D*S)};
 function shade(mat){mat.onBeforeCompile=sh=>{sh.uniforms.cavernRange=cavernRange;sh.uniforms.caveView=viewer;sh.uniforms.caveMask=fogTex;sh.uniforms.caveArea=fogSize;sh.vertexShader='attribute vec2 caveCell; varying vec2 caveCellV; varying vec2 cavePosV;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n caveCellV=caveCell; cavePosV=position.xz;');sh.fragmentShader='uniform float cavernRange; uniform vec2 caveView; uniform sampler2D caveMask; uniform vec4 caveArea; varying vec2 caveCellV; varying vec2 cavePosV;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`vec2 caveUV=(caveCellV-caveArea.xy+vec2(${H.toFixed(3)}))/caveArea.zw; float cavePath=texture2D(caveMask,caveUV).r*112.0; float caveFade=max(smoothstep(mix(13.,27.,cavernRange),mix(29.,66.,cavernRange),cavePath),smoothstep(mix(14.,30.,cavernRange),mix(25.,67.,cavernRange),length(cavePosV-caveView))); outgoingLight*=mix(1.0,.065,caveFade);\n#include <opaque_fragment>`);};return mat;}
 // Apply the same corridor-distance veil to separate batched fungi. Use the
 // cave-local transformed position (including spill mesh scaling/position).
 const origin={value:new T.Vector2(parent.position.x,parent.position.z)};
 function shadeFungi(mat){mat.onBeforeCompile=sh=>{sh.uniforms.caveCapFade=mat.userData.caveFade||{value:1};sh.uniforms.cavernRange=cavernRange;sh.uniforms.caveView=viewer;sh.uniforms.caveMask=fogTex;sh.uniforms.caveArea=fogSize;sh.uniforms.caveOrigin=origin;
  sh.vertexShader='uniform vec2 caveOrigin; varying vec2 caveFungiPos;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n caveFungiPos=(modelMatrix*vec4(position,1.)).xz-caveOrigin;');
  sh.fragmentShader='uniform float caveCapFade; uniform float cavernRange; uniform vec2 caveView; uniform sampler2D caveMask; uniform vec4 caveArea; varying vec2 caveFungiPos;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`vec2 caveUV=(caveFungiPos-caveArea.xy+vec2(${H.toFixed(3)}))/caveArea.zw;float w=texture2D(caveMask,caveUV).r*112.0;float distF=length(caveFungiPos-caveView);if(caveFungiPos.x>45.&&caveView.x>43.)w=min(w,distF+5.);float f=max(smoothstep(mix(13.,30.,cavernRange),mix(29.,58.,cavernRange),w),smoothstep(mix(14.,30.,cavernRange),mix(25.,58.,cavernRange),distF));outgoingLight*=mix(1.0,.035,f);if(caveCapFade<.999&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>caveCapFade)discard;\n#include <opaque_fragment>`);};mat.needsUpdate=true;}
 function pathDistance(x,z){const i=Math.round((x-tx0)/S),j=Math.round((z-tz0)/S);return i<0||j<0||i>=W||j>=D?112:mask[(i+j*W)*4]/255*112;}
 function native(key){const t=IM[key]?new T.Texture(IM[key]):new T.TextureLoader().load(new URL('../../assets/game/'+key+'.jpg',import.meta.url).href);t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.magFilter=T.NearestFilter;t.minFilter=T.LinearMipmapLinearFilter;if(IM[key])t.needsUpdate=true;return t;}
 const stone=native('tile_asphalt2'),soil=native('tile_soil0');
 let rockMap=stone;
 // A real rock-face atlas: preserve native painted mineral details, but
 // use several wavelengths of striation instead of repeating one harsh fleck.
 if(IM.rok_08&&IM.tile_asphalt2){
  const im=IM.rok_08,c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
  g.fillStyle='#414749';g.fillRect(0,0,128,128);g.globalAlpha=.67;g.drawImage(IM.tile_asphalt2,0,0,128,128);
  g.globalAlpha=.67;g.filter='contrast(.88) saturate(.65)';g.drawImage(im,im.width*.20,im.height*.40,im.width*.31,im.height*.27,0,0,128,128);g.filter='none';g.globalAlpha=1;
  for(let n=0;n<22;n++){const y=n*6+hash(n,71)*4;g.strokeStyle=n%3===0?'#171e2358':'#acb3aa25';g.lineWidth=n%3===0?1.6:1;g.beginPath();g.moveTo(0,y);for(let x=4;x<=128;x+=4)g.lineTo(x,y+Math.sin(x*.065+n*.8)*1.9+field(x*.032,n*.4)*4);g.stroke();}
  rockMap=new T.CanvasTexture(c);rockMap.wrapS=rockMap.wrapT=T.MirroredRepeatWrapping;rockMap.magFilter=T.NearestFilter;rockMap.minFilter=T.LinearMipmapLinearFilter;
 }

 const rockMat=(map,em=.34)=>shade(new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,emissive:0x898982,emissiveMap:map,emissiveIntensity:em,fog:false}));
 const fm=rockMat(stone,.40),sm=shade(new T.MeshStandardMaterial({map:stone,vertexColors:true,side:T.DoubleSide,roughness:.43,metalness:.07,emissive:0x777d7d,emissiveMap:stone,emissiveIntensity:.19,bumpMap:rockMap,bumpScale:.19,fog:false})),wm=shade(new T.MeshStandardMaterial({map:rockMap,vertexColors:true,side:T.DoubleSide,roughness:.83,bumpMap:rockMap,bumpScale:.23,emissive:0x777a83,emissiveMap:rockMap,emissiveIntensity:.23,fog:false}));
 const batch=()=>({p:[],uv:[],c:[],cell:[]});const floor=batch(),loam=batch(),wall=batch(),nearWall=batch(),wet=batch();
 function tri(B,a,b,c,cell){for(const q of[a,b,c]){B.p.push(q[0],q[1],q[2]);B.uv.push(q[3],q[4]);B.c.push(q[5],q[6],q[7]);B.cell.push(...(q[8]||cell));}}
 function quad(B,a,b,c,d,cell){tri(B,a,b,c,cell);tri(B,a,c,d,cell);}
 function mesh(B,mat,name){if(!B.p.length)return null;const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(B.p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(B.uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(B.c,3));geo.setAttribute('caveCell',new T.Float32BufferAttribute(B.cell,2));geo.computeVertexNormals();const m=new T.Mesh(geo,mat);m.name=name;group.add(m);return m;}
 const edgeDistance=(x,z)=>{let d=99;for(const [ax,az,bx,bz] of edges){const u=clamp(((x-ax)*(bx-ax)+(z-az)*(bz-az))/(S*S),0,1);d=Math.min(d,Math.hypot(x-lerp(ax,bx,u),z-lerp(az,bz,u)));}return d;};
 const floorY=caveFloorHeight;
 const finale=layout.chambers?.find(c=>c.id==='canopy')?.bounds;const inCavern=(x,z)=>!!finale&&x>=finale.x0&&x<=finale.x1&&z>=finale.z0&&z<=finale.z1;
 function fv(x,z){const d=edgeDistance(x,z),n=field(x*.95,z*.95),wet=inCavern(x,z)?(.32+.60*field(x*.36,z*.36)):0,v=(.56+.27*clamp(d/1.65,0,1))*(.86+.18*n)*(1-.15*wet);const soil=1-smooth((Math.hypot(x-69,z+7)-3.2)/6);return[x,floorY(x,z),z,x/3.7,z/3.7,v*(.91-.10*wet+.06*soil),v*(.99+.03*wet-.19*soil),v*(.98+.10*wet-.23*soil),[x,z]];}
 for(const[x,z]of layout.tiles){const B=inCavern(x,z)?loam:floor,n=inCavern(x,z)?3:4;for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=x-H+S*i/n,b=z-H+S*j/n,h=S/n;quad(B,fv(a,b),fv(a,b+h),fv(a+h,b+h),fv(a+h,b),[x,z]);}}
 const joined=new Map();for(const[a,b,c,d,nx,nz]of edges)for(const[x,z]of[[a,b],[c,d]]){const n=joined.get(k(x,z))||[0,0];n[0]+=nx;n[1]+=nz;joined.set(k(x,z),n);}
 const orient=(x,z,nx,nz,end)=>{if(!end)return[nx,nz];const n=joined.get(k(x,z));if(!n||Math.hypot(...n)<.1)return[nx,nz];const l=Math.hypot(...n);return[n[0]/l,n[1]/l];};
 function wallV(x,z,nx,nz,level,cell){const front=clamp((nx+nz+.30)/.95,0,1),r=.63*field(x*.42,z*.42)+.25*field(x*1.1,z*1.1)+.12*hash(x*.5,z*.5),big=inCavern(...cell)?smooth((x-26)/7):0,tall=lerp(2.6+r*1.8+big*(3.5+1.1*r),.27+r*.53+big*.25,front),h=[-.07,tall*.22,tall*.61,tall,tall*.58,-.40][level];const off=[-.025,-.18+r*.23,.05+r*.47,.32+r*.45,1.02+r*.25,1.35+r*.35][level];const v=[.43,.60,.73,.78,.38,.15][level]*(.82+.22*r);return[x+nx*off,h,z+nz*off,(x+z*.77)/2.65,h/2.1,v*.96,v*.99,v,[...cell]];}
 function vastWallV(x,z,nx,nz,L,cell){
  const a=field(x*.088,z*.083),b=field(x*.23,z*.22),c=field(x*.47,z*.44),top=cavernRoofHeight(x,z)+3.1*(a-.5)+1.2*(b-.5);
  const h=[-.55,1.55,top*.15,top*.29,top*.43,top*.59,top*.73,top*.86,top*.97,top,top*.73][L];
  const off=[-.03,.24,.65+b*.75,1.6+b*1.3,.8+2.1*c,-.85+3.1*a,-2.3+b*2.7,-4.7+2.6*a,-6.9+3.1*b,-5.4+3.6*c,2.7+1.2*b][L];
  const k=[.54,.67,.81,.73,.64,.56,.48,.39,.31,.25,.14][L]*(.79+.25*c),v=field(x*.4+h*.14,z*.4-h*.18);return[x+nx*off,h,z+nz*off,(x+z*.77)/5.2,h/3.7,k*(.88+.10*v),k*(.98+.06*v),k*(1.02+.06*v),[...cell]];
 }
 for(const[ax,az,bx,bz,nx,nz,cx,cz]of edges){const cells=[cx,cz];for(let j=0;j<4;j++){const u=j/4,v=(j+1)/4,a=lerp(ax,bx,u),b=lerp(az,bz,u),c=lerp(ax,bx,v),d=lerp(az,bz,v),n0=orient(a,b,nx,nz,j===0),n1=orient(c,d,nx,nz,j===3);
  if(inCavern(cx,cz)&&cx>=40){
   const V=(x,z,n,L)=>vastWallV(x,z,...n,L,cells),front=nx+nz>0 || (cx-69)+(cz+7)>4;
   quad(wall,V(a,b,n0,0),V(c,d,n1,0),V(c,d,n1,1),V(a,b,n0,1),cells);
   for(let l=1;l<10;l++)quad(front?nearWall:wall,V(a,b,n0,l),V(c,d,n1,l),V(c,d,n1,l+1),V(a,b,n0,l+1),cells);
  }else for(let l=0;l<5;l++)quad(wall,wallV(a,b,...n0,l,cells),wallV(c,d,...n1,l,cells),wallV(c,d,...n1,l+1,cells),wallV(a,b,...n0,l+1,cells),cells);
 }}
 function stoneForm(x,z,nx,nz,cx,cz,seed){const away=nx+nz<0,height=away?1.0+1.55*hash(seed,3):.22+.35*hash(seed,3),radius=.23+.42*hash(seed,5);const ox=x+nx*(radius*.62),oz=z+nz*(radius*.62);const ring=(i,l)=>{const a=i/9*Math.PI*2,r=radius*[1,.94,.73,.32][l]*(.83+.27*hash(i,seed));const y=height*[0,.32,.72,1][l];const v=(.56+.21*hash(i+3,l+seed))*(l===0?.72:1);return[ox+Math.cos(a)*r+.06*l,y,oz+Math.sin(a)*r,i/3,l*.4,v*.88,v*.99,v,[cx,cz]];};for(let i=0;i<9;i++)for(let l=0;l<3;l++)quad(wall,ring(i,l),ring(i+1,l),ring(i+1,l+1),ring(i,l+1),[cx,cz]);for(let i=0;i<9;i++)tri(wall,ring(i,3),ring(i+1,3),[ox+.18,height+.04,oz,1,1,.56,.59,.57],[cx,cz]);}
 edges.forEach(([a,b,c,d,nx,nz,cx,cz],i)=>{if(hash(i,71)>.43)stoneForm((a+c)/2,(b+d)/2,nx,nz,cx,cz,i);});
 for(const o of CAVERN_OUTCROPS){const y0=caveFloorHeight(o.x,o.z),N=14;const ring=(i,l)=>{const a=i/N*Math.PI*2,r=o.r*[.94,.89,.72,.43,.12][l]*(.84+.13*hash(i,o.x)),h=o.h*[0,.19,.47,.76,1][l],v=(.50+.28*field(i*.31,l*.65+o.z))*(l===0?.76:1);return[o.x+Math.cos(a)*r+.13*l,y0+h,o.z+Math.sin(a)*r+.055*l,i/4,h/2.8,v*.93,v*.99,v,[o.x,o.z]];};for(let i=0;i<N;i++)for(let l=0;l<4;l++)quad(wall,ring(i,l),ring(i+1,l),ring(i+1,l+1),ring(i,l+1),[o.x,o.z]);for(let i=0;i<N;i++)tri(wall,ring(i,4),ring(i+1,4),[o.x+.52,y0+o.h+.12,o.z+.22,1,1,.62,.67,.65,[o.x,o.z]],[o.x,o.z]);}
 for(const ch of layout.chambers||[]){if(!['wet','damp'].includes(ch.floor))continue;const local=layout.tiles.filter(([x,z])=>Math.hypot(x-ch.x,z-ch.z)<4&&edgeDistance(x,z)>.92).sort((a,b)=>hash(...a)-hash(...b)).slice(0,ch.floor==='wet'?4:2);for(const[x,z]of local){const r=.55+.42*hash(x,z+9),p=[x,.013,z,x*.3,z*.3,.85,.94,.93,[x,z]];for(let i=0;i<22;i++){const point=j=>{const a=j/22*Math.PI*2,rr=r*(.72+.28*hash(j,x+z)),xx=x+Math.cos(a)*rr,zz=z+Math.sin(a)*rr*.77;return[xx,.013,zz,xx*.3,zz*.3,.64,.76,.74,[x,z]];};tri(wet,p,point(i+1),point(i),[x,z]);}}}
 for(const {x,z,r} of CAVERN_DRIPS){const p=[x,.013,z,x*.3,z*.3,.82,.88,.89,[x,z]];for(let i=0;i<30;i++){const rim=j=>{const a=j/30*Math.PI*2,rr=r*(.79+.21*hash(j,x+z)),xx=x+Math.cos(a)*rr,zz=z+Math.sin(a)*rr*.83;return[xx,.013,zz,xx*.3,zz*.3,.54,.68,.70,[x,z]];};tri(wet,p,rim(i+1),rim(i),[x,z]);}}
 const waterMapData=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const j=(y*32+x)*4;waterMapData[j]=128+Math.round(7*Math.sin(x*.7+y*.32));waterMapData[j+1]=128+Math.round(7*Math.cos(x*.52-y*.73));waterMapData[j+2]=255;waterMapData[j+3]=255;}
 const ripple=new T.DataTexture(waterMapData,32,32,T.RGBAFormat);ripple.wrapS=ripple.wrapT=T.RepeatWrapping;ripple.magFilter=ripple.minFilter=T.LinearFilter;ripple.needsUpdate=true;
 const wetMat=shade(new T.MeshStandardMaterial({color:0x46565b,vertexColors:true,side:T.DoubleSide,metalness:.08,roughness:.20,transparent:true,opacity:.57,depthWrite:false,normalMap:ripple,normalScale:new T.Vector2(.25,.25),emissive:0x192526,emissiveIntensity:.32,fog:false}));
 mesh(floor,fm,'chipped stone cave floor');mesh(loam,sm,'wet cavern limestone');mesh(wall,wm,'rough limestone cutaway');const cinematicWall=mesh(nearWall,wm,'colossal near-vault cliff');if(cinematicWall)cinematicWall.visible=false;const pools=mesh(wet,wetMat,'standing seep water');if(pools)pools.renderOrder=1;
 const cavern=buildCavernFX(T,parent,layout,{stone:rockMap,pathDistance}),seeps=buildPassageSeeps(T,parent,layout,pathDistance);
 let last='';function update(t,player,quality=1,env=null,view={}){if(cinematicWall)cinematicWall.visible=!!view.cinematic;if(player&&Number.isFinite(player.x+player.z))viewer.value.set(player.x,player.z);cavernRange.value=smooth((viewer.value.x-38)/11);const x=Math.round(viewer.value.x/S)*S,z=Math.round(viewer.value.y/S)*S,id=k(x,z);if(id!==last&&tiles.has(id)){last=id;const walk=[[x,z,0]],seen=new Set([id]);for(let i=0;i<W*D;i++)mask[i*4]=255;for(let i=0;i<walk.length;i++){const[a,b,dist]=walk[i];const j=((a-tx0)/S+(b-tz0)/S*W)*4;mask[j]=Math.min(255,Math.round(dist/112*255));if(dist>=112)continue;for(const[dx,dz]of[[S,0],[-S,0],[0,S],[0,-S]]){const u=a+dx,v=b+dz,kk=k(u,v);if(tiles.has(kk)&&!seen.has(kk)){seen.add(kk);walk.push([u,v,dist+S]);}}}visTex.needsUpdate=true;}if(quality!==0)ripple.offset.set(t*.006,t*.004);cavern.update(t,player,env,quality,view);seeps.update(t,player,quality);}
 update(0,{x:layout.spawn[0],z:layout.spawn[1]});return {group,update,shadeFungi,pathDistance,cavern};
}
