"""Recompose existing painted Cygnus foliage into tall rooted trees and painted terrain; no external art."""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np, math, random, json
R=Path(__file__).resolve().parents[1]/'assets/game';O=R/'deepwood_art'
O.mkdir(exist_ok=True)
RES=Image.Resampling.NEAREST
def im(k):return Image.open(R/(k+'.png')).convert('RGBA')
def nn(a,w,h):return a.resize((max(1,int(w)),max(1,int(h))),RES)
def paste(a,b,x,y):a.alpha_composite(b,(int(x),int(y)))
# Native bark sample quilt. Unlike the old 20-37px strip enlarged by the renderer,
# this paints a new ~110-150 texel wide bark body from multiple original stem
# fragments at their source density, independently quilted vertically.
def patch(k,box):
 a=np.array(im(k).crop(box));rgb=a[:,:,:3]
 valid=(a[:,:,3]>180)&(rgb[:,:,0].astype('int16')>=rgb[:,:,2].astype('int16')*.94)&(rgb[:,:,1].astype('int16')>=rgb[:,:,2].astype('int16')*.92)
 # Never let a single transparent or grey matte pixel drag a whole row's color.
 yy,xx=np.where(valid)
 if len(xx)==0:raise ValueError(k)
 for y,x in zip(*np.where(~valid)):
  i=np.argmin((yy-y)**2+(xx-x)**2);rgb[y,x]=rgb[yy[i],xx[i]]
 return rgb.astype(float)
patches=[patch('fol_banyan_tree',(149,220,170,266)),patch('fol_banyan_tree',(145,234,168,270)),patch('fol_wide_branching_tree',(109,218,123,261)),patch('fol_slim_canopy_tree',(90,238,102,280)),patch('fol_round_canopy_tree',(131,239,151,276)),patch('fol_young_tree',(86,182,96,224))]
crowns=[im('fol_slim_canopy_tree').crop((0,0,189,230)),im('fol_banyan_tree').crop((0,0,317,226)),im('fol_wide_branching_tree').crop((0,0,315,225))]
def quilt(w,h,seed):
 r=random.Random(seed);acc=np.zeros((h,w,3),dtype=np.float32);weight=np.zeros((h,w),dtype=np.float32)
 # Patch overlap with tiny soft seams is artistically analogous to repeating UVs,
 # but varies every section; no repeated low-res stripes remain.
 x=-18
 while x<w:
  y=-r.randrange(30,51)
  while y<h:
   p=r.choice(patches);p=p[:,::-1] if r.random()<.46 else p
   ph,pw=p.shape[:2]
   # Patch dimensions vary by only a few texels; preserve genuine pixel density.
   pw2=max(14,pw+r.randrange(-2,5));ph2=ph+r.randrange(-4,8)
   p=np.asarray(Image.fromarray(np.uint8(p)).resize((pw2,ph2),RES),dtype=np.float32)
   p=np.roll(p,r.randrange(pw2),axis=1)
   # Keep painterly bark gold accents subdued across panels; dark and warm wood, no cyan strips.
   neutral=p.mean(2,keepdims=True);p=p*.88+neutral*.12
   gain=r.uniform(.76,1.08);p*=gain
   wx=np.minimum(np.arange(pw2)+1,np.arange(pw2)[::-1]+1)/max(3,pw2*.31)
   wy=np.minimum(np.arange(ph2)+1,np.arange(ph2)[::-1]+1)/8
   a=np.minimum(1,wx)*np.ones((ph2,1))*np.minimum(1,wy)[:,None]
   l,t=max(0,x),max(0,y);rr,bb=min(w,x+pw2),min(h,y+ph2)
   if l<rr and t<bb:
    ar=a[t-y:bb-y,l-x:rr-x]
    acc[t:bb,l:rr]+=p[t-y:bb-y,l-x:rr-x]*ar[:,:,None];weight[t:bb,l:rr]+=ar
   y+=ph2-13
  x+=9
 return np.clip(acc/np.maximum(weight[:,:,None],1e-6),0,255)
def stem_sprite(v,W=384,H=1536):
 r=random.Random(2091+v);Y,X=np.mgrid[:H,:W];t=Y[:,0]/H
 cx=W*.5+10*np.sin(t*3+v)+5*np.sin(t*13+v)+3*np.sin(t*20+v)
 # Variable taper and buttress at the floor, with long, interrupted roots.
 width=74+43*t+24*np.exp(-((1-t)*13)**2);width+=2*np.sin(t*37+v)+1.5*np.sin(t*91)
 d=np.abs(X-cx[:,None])/(width[:,None]*.5)
 mask=Image.fromarray(np.uint8((d<=1)*255),'L')
 # Preserve actual painted source root silhouettes while giving the surface a
 # freshly quilted, high-density bark skin. The old approach enlarged the RGB
 # pixels themselves; here only the smooth silhouette is fitted to the stem.
 root_sources=[('fol_banyan_tree',(116,238,211,296)),('fol_wide_branching_tree',(87,230,151,289)),('fol_slim_canopy_tree',(74,250,121,307))]
 k,box=root_sources[v];ra=im(k).crop(box).getchannel('A')
 rw=338 if v!=1 else 326;rh=258
 # Largest 8-connected component excludes canopy flecks from the source crop.
 pix=np.asarray(ra)>0;seen=np.zeros_like(pix);comps=[]
 for sy,sx in zip(*np.where(pix)):
  if seen[sy,sx]:continue
  stack=[(sy,sx)];seen[sy,sx]=1;part=[]
  while stack:
   py,px=stack.pop();part.append((py,px))
   for dy in (-1,0,1):
    for dx in (-1,0,1):
     yy,xx=py+dy,px+dx
     if 0<=yy<pix.shape[0] and 0<=xx<pix.shape[1] and pix[yy,xx] and not seen[yy,xx]:
      seen[yy,xx]=1;stack.append((yy,xx))
  comps.append(part)
 clean=np.zeros_like(pix,dtype=np.uint8)
 for py,px in max(comps,key=len):clean[py,px]=255
 ra=Image.fromarray(clean,'L').resize((rw,rh),Image.Resampling.LANCZOS).point(lambda p:255 if p>=120 else 0)
 root_arr=np.asarray(ra);roots=np.zeros((H,W),dtype=np.uint8)
 # Fit the root fan's upper neck to the actual tapered stem. This preserves
 # the original irregular branching silhouette without an exposed square join.
 for y in range(rh):
  inds=np.where(root_arr[y]>0)[0]
  if not len(inds):continue
  y0=H-rh+y;n=inds[-1]-inds[0]+1;f=min(1,y/(rh*.43));f=f*f*(3-2*f)
  target=round(width[y0]*(1-f)+n*f)
  row=Image.fromarray(root_arr[y:y+1,inds[0]:inds[-1]+1],'L').resize((max(1,target),1),Image.Resampling.NEAREST)
  anchor=round(cx[y0]-target/2);lo=max(0,anchor);hi=min(W,anchor+target)
  roots[y0,lo:hi]=np.asarray(row)[0,lo-anchor:hi-anchor]
 shaft=np.array(mask)
 shaft[H-rh+70:]=0
 ma=np.maximum(shaft,roots)
 # A small cut-out inside the source texture is not a hole through a solid
 # tree trunk. Fill enclosed transparent islands, retaining open root gaps.
 fill=Image.fromarray(ma.copy(),'L').copy()
 for xy in [(0,0),(W-1,0),(0,H-1),(W-1,H-1)]:
  if fill.getpixel(xy)==0:ImageDraw.floodfill(fill,xy,127)
 enclosed=(np.asarray(fill)==0);ma[enclosed]=255
 tex=quilt(W,H,720+v)
 # Painted value gradients supply shape and root grounding; no fake scene light
 # is baked, so actual runtime solar/moon directions may illuminate it.
 core=np.clip(1-d,0,1)
 shade=.79+.38*core
 shade=np.where(np.asarray(mask)>0,shade,.76+(.19*np.cos((X-cx[:,None])*.043+v)))
 # Long irregular root-running bark seams formed by darker native patch seams,
 # with slim warm edges. This creates coherent redwood vertical structure rather
 # than a repeated horizontal band or procedural pixel noise.
 phase=(X-cx[:,None])*.19+np.sin(Y*.012+v)*1.25+np.sin(Y*.033+X*.017)*.46
 valley=np.clip((np.sin(phase)-.65)*2.7,0,1)
 rim=np.clip((np.sin(phase+.46)-.82)*5,0,1)
 shade*=1-.19*valley+.065*rim
 shade*=1-.15*np.exp(-((1-t[:,None])*21)**2)
 tex*=shade[:,:,None]
 # Moss flecks use actual native foliage palette derived from tree crown pixels,
 # not a whole-trunk green tint. Gentle small vertical clusters at root bases.
 n=np.sin(X*.13+np.sin(Y*.09)*1.4)*np.cos(Y*.045+v)*np.sin(X*.068+Y*.027)
 moss=(n>.53)&(Y>H*.78)&(ma>0)
 tex[moss]=tex[moss]*.8+np.array((33,49,24))*.2
 # Only a one-pixel contact outline, exactly native texel scale.
 edge=(ma>0)&((np.roll(ma,1,0)==0)|(np.roll(ma,-1,0)==0)|(np.roll(ma,1,1)==0)|(np.roll(ma,-1,1)==0))
 tex[edge]*=.68
 return Image.fromarray(np.dstack((np.uint8(np.clip(tex,0,255)),ma)),'RGBA')
def medium_stem_sprite(stem,v):
 # Native-resolution lower shaft and root fan; a new set of branching masks
 # use the same quilted native bark. Keep branch tips threaded into the crown.
 W,H=640,840;c=Image.new('RGBA',(W,H));branch=Image.new('L',(W,H));d=ImageDraw.Draw(branch)
 r=random.Random(456+v)
 for side in (-1,1):
  for j in range(2):
   x0=W*.5+side*22;y0=440-j*91+r.randrange(-12,12)
   ex=W*.5+side*(148+j*62+r.randrange(-18,19));ey=107-j*32+r.randrange(-21,21)
   points=[]
   for j2 in range(18):
    f=j2/17;cx=x0+(ex-x0)*f**.68+side*math.sin(f*math.pi)*18;cy=y0+(ey-y0)*f
    width=max(1,19*(1-f)**.8+3);points.append((cx-width,cy))
   for j2 in range(17,-1,-1):
    f=j2/17;cx=x0+(ex-x0)*f**.68+side*math.sin(f*math.pi)*18;cy=y0+(ey-y0)*f
    width=max(1,19*(1-f)**.8+3);points.append((cx+width,cy))
   d.polygon(points,fill=255)
 tex=quilt(W,H,2702+v);tex*=.90;ma=np.asarray(branch);br=Image.fromarray(np.dstack((np.uint8(np.clip(tex,0,255)),ma)),'RGBA');paste(c,br,0,0)
 # Root/body texture is source detail, not interpolated or stretched.
 sh=stem.crop((0,stem.height-H,stem.width,stem.height));paste(c,sh,(W-sh.width)//2,0)
 return c
for v in range(3):
 stem=stem_sprite(v);stem.save(O/f'ancient_trunk_{v}.png');medium_stem_sprite(stem,v).save(O/f'ancient_medium_{v}.png')
 # Canopy composition: many actual native leaves at native scale, not a 256px
 # sprite enlarged to a gigantic screen-filling crown. Break large round outlines.
 W,H=704,688;c=Image.new('RGBA',(W,H));r=random.Random(377+v)
 # High central crown with uneven tiers, outer treetop lobes and irregular gaps.
 layers=[(352,134,.94),(244,176,.89),(467,195,.94),(150,285,.92),(341,292,1.00),(553,298,.94),(245,394,.94),(476,400,1.0),(130,455,.77),(348,479,.97),(567,464,.81),(282,544,.70),(445,557,.78)]
 for j,(x,y,sc) in enumerate(layers):
  a=crowns[(v+j)%3];a=nn(a,a.width*sc,a.height*sc)
  if (j+v)%2:a=a.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
  paste(c,a,x-a.width/2+r.randrange(-12,13),y-a.height/2+r.randrange(-13,14))
 c.save(O/f'ancient_crown_{v}.png')
 # A separate complete tree atlas is useful for far-only simplified sprites.
 full=Image.new('RGBA',(704,1820));paste(full,stem,(704-stem.width)//2,1820-stem.height);paste(full,c,0,0)
 full.save(O/f'ancient_tree_{v}.png')
# Seamless custom RGB floor textures, composed of original painted dirt and grass.
N=512;Y,X=np.mgrid[:N,:N];rng=random.Random(8399)
def src(k,off=(0,0)):
 a=np.roll(np.asarray(Image.open(R/k).convert('RGB').resize((N,N),RES),dtype=float),off,(0,1))
 for axis in (0,1):
  a=np.swapaxes(a,axis,0);avg=(a[0]+a[-1])*.5
  for i in range(8):
   t=(1-i/8)**2;a[i]=a[i]*(1-t)+avg*t;a[-1-i]=a[-1-i]*(1-t)+avg*t
  a=np.swapaxes(a,axis,0)
 return a
def field(seed):
 r=random.Random(seed);v=np.zeros((N,N))
 for k,amp in [(2,1),(3,.6),(5,.32),(9,.2),(17,.09)]:v+=np.cos(2*np.pi*(X*r.randint(1,k)+Y*r.randint(-k,k))/N+r.random()*6.28)*amp
 return np.clip(.5+v*.27,0,1)
def mix(a,b,w):return a*(1-w[...,None])+b*w[...,None]
soil=mix(src('tile_soil0.jpg'),src('tile_soil2.jpg',(73,111)),field(19));grass=mix(src('tile_grass3.jpg',(167,23)),src('tile_grass1.jpg',(21,251)),field(21))
branch=im('fol_fallen_leafy_branch');root=im('fol_banyan_tree').crop((118,262,211,296))
def stamp(dst,a,x,y,w,h,grade):
 a=nn(a,w,h).rotate(rng.randrange(360),resample=RES,expand=True);p=np.array(a);p[:,:,:3]=np.clip(p[:,:,:3].astype(float)*grade,0,255);a=Image.fromarray(p)
 x-=a.width//2;y-=a.height//2
 for dx in (-N,0,N):
  for dy in (-N,0,N):paste(dst,a,x+dx,y+dy)
def leaf(i):
 a=Image.new('RGBA',(15,9));d=ImageDraw.Draw(a);cols=[((50,40,28),(94,65,36),(133,91,47)),((43,42,26),(81,80,44),(112,110,61)),((52,38,28),(111,70,42),(156,99,57))][i];d.polygon([(1,4),(3,2),(6,1),(10,2),(13,4),(10,5),(8,7),(5,7),(3,6)],fill=cols[0]);d.polygon([(3,4),(6,2),(9,3),(11,4),(8,5),(5,6)],fill=cols[1]);d.line([(4,4),(7,4),(9,3)],fill=cols[2]);return a
for k,base,count,b in [('loam',mix(soil*.91,grass*.87,field(11)*.65),300,10),('moss',mix(soil*.82,grass*.97,.25+field(14)*.64),200,7),('trail',mix(soil*np.array([1.02,.94,.85]),grass*.86,field(31)*.25),125,2)]:
 dst=Image.fromarray(np.uint8(np.clip(base,0,255))).convert('RGBA')
 for i in range(count):stamp(dst,leaf(i%3),rng.randrange(N),rng.randrange(N),rng.randint(7,15),rng.randint(4,9),(1,1,1))
 for i in range(b):stamp(dst,branch,rng.randrange(N),rng.randrange(N),rng.randint(38,80),rng.randint(15,29),(.78,.73,.56))
 for i in range(b//2):stamp(dst,root,rng.randrange(N),rng.randrange(N),rng.randint(44,90),rng.randint(12,22),(.72,.69,.59))
 dst.convert('RGB').save(O/f'dw_floor_{k}.png',optimize=True)
(O/'manifest.json').write_text(json.dumps({'source':'Existing Siharu/cygnus-project painted assets','technique':'Recomposed original trunks, crowns, painted soil, grass, and roots','files':[p.name for p in sorted(O.glob('ancient_*.png'))]},indent=2))
(O/'ground_manifest.json').write_text(json.dumps({'source':'Original painted soil/grass/branch and root assets, new pixel leaf sprites','size':[512,512],'textures':['dw_floor_loam','dw_floor_moss','dw_floor_trail']},indent=2))
