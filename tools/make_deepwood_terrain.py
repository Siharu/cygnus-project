"""Terrain/moss additions made from original painted Cygnus texture pixels."""
from pathlib import Path
from PIL import Image
import numpy as np, json, random
R=Path(__file__).resolve().parents[1]/'assets/game';O=R/'deepwood_art';N=512
NN=Image.Resampling.NEAREST;Y,X=np.mgrid[:N,:N]
def src(name,shift=(0,0)):
 a=np.roll(np.asarray(Image.open(R/name).convert('RGB').resize((N,N),NN),dtype=float),shift,(0,1))
 for ax in (0,1):
  a=np.swapaxes(a,ax,0);av=(a[0]+a[-1])*.5
  for i in range(9):
   t=(1-i/9)**2;a[i]=a[i]*(1-t)+av*t;a[-1-i]=a[-1-i]*(1-t)+av*t
  a=np.swapaxes(a,ax,0)
 return a
def field(seed):
 r=random.Random(seed);n=np.zeros((N,N))
 for k,a in [(2,1),(3,.58),(6,.31),(11,.16),(19,.08)]:n+=np.sin(2*np.pi*(X*r.randint(1,k)+Y*r.randint(-k,k))/N+r.random()*6.28)*a
 return np.clip(.5+.31*n,0,1)
def blend(a,b,m):return a*(1-m[...,None])+b*m[...,None]
def stamp(tile,s,x,y,w,h,ang):
 s=s.resize((w,h),NN).rotate(ang,expand=True,resample=NN);x-=s.width//2;y-=s.height//2
 for dx in (-N,0,N):
  for dy in (-N,0,N):tile.alpha_composite(s,(x+dx,y+dy))
def fromarr(a):return Image.fromarray(np.uint8(np.clip(a,0,255))).convert('RGBA')
def im(k):return Image.open(R/(k+'.png')).convert('RGBA')
rng=random.Random(93271)
grass=blend(src('tile_grass0.jpg'),src('tile_grass2.jpg',(61,113)),field(392))
soil=blend(src('tile_soil1.jpg'),src('tile_soil2.jpg',(30,70)),field(153))
# Dense natural ground cover with patches of bare loam and grass clumps.
g=fromarr(blend(grass,soil,field(333)*.33));leaf=im('fol_creeping_groundcover')
for i in range(20):
 stamp(g,leaf,rng.randrange(N),rng.randrange(N),rng.randrange(18,42),rng.randrange(12,27),rng.randrange(360))
g.convert('RGB').save(O/'dw_floor_grass.png',optimize=True)
# Mountain dirt: embedded stones / weathered irregular slabs. Use native rock sprites
# flattened into overhead fragments instead of texture noise or a tiled pavement.
r=fromarr(blend(soil,grass,field(111)*.21))
for i in range(100):
 a=im(rng.choice(['rok_05','rok_31','rok_33','rok_35','rok_40','rok_44']))
 # rock is flattened into a top footprint, embedded soil hides its outer bevel.
 w=rng.randrange(12,55);h=int(w*rng.uniform(.38,.72))
 if i<12:w=rng.randrange(60,110);h=int(w*rng.uniform(.5,.75))
 p=np.array(a);p[:,:,:3]=(p[:,:,:3].astype(float)*[.83,.83,.79]).astype('uint8');a=Image.fromarray(p)
 stamp(r,a,rng.randrange(N),rng.randrange(N),w,h,rng.randrange(360))
r.convert('RGB').save(O/'dw_floor_rock.png',optimize=True)
# Painted moss caught in fissures, green mats on ledges. The mask is limited
# to existing opaque rock pixels; original color/shape beneath remains visible.
moss=Image.open(R/'tile_grass3.jpg').convert('RGB')
ma=np.array(moss,dtype=float)
for path in sorted(p for p in O.glob('mountain_*.png') if p.stem.split('_')[1] in ('tower','cliff','ridge','erratic')):
 a=np.array(Image.open(path).convert('RGBA'))
 h,w=a.shape[:2];y,x=np.mgrid[:h,:w];rgb=a[:,:,:3].astype(float)
 opaque=a[:,:,3]>244
 # Mostly rock face, not existing green vegetation; irregular lichen stripes follow rock ledges.
 rock=(rgb[:,:,0]>.76*rgb[:,:,1])&(rgb[:,:,2]>.54*rgb[:,:,1])
 seed=sum(path.stem.encode());rr=random.Random(seed)
 mask=np.zeros((h,w),float)
 for k in range(7 if 'tower' in path.stem else 16):
  cx=rr.uniform(.16,.86)*w;cy=rr.uniform(.20,.92)*h
  rx=rr.uniform(.09,.22)*w;ry=rr.uniform(.035,.078)*h
  raw=((x-cx)/rx)**2+((y-cy)/ry)**2 + .22*np.sin(x*.43+y*.33)+.19*np.cos(y*.44-x*.20)
  mask=np.maximum(mask,np.clip((1-raw)/.55,0,1))
 # Large patch on the upper erratic, especially the shaded cap/left side.
 if 'erratic' in path.stem:
  for cx,cy,rx,ry in [(w*.36,h*.23,w*.29,h*.14),(w*.58,h*.15,w*.22,h*.12),(w*.23,h*.40,w*.16,h*.12)]:
   raw=((x-cx)/rx)**2+((y-cy)/ry)**2+.19*np.sin(x*.47-y*.37)+.1*np.cos(y*.62+x*.31)
   mask=np.maximum(mask,np.clip((1-raw)/.45,0,1))
 tex=ma[(y+seed)%ma.shape[0],(x+seed*2)%ma.shape[1]]
 # Favor moss pixels over tan dirt, without having to invent a palette.
 green=tex[:,:,1]>tex[:,:,0]*.92
 # Dark crevices stay dark; moss keeps the original rock's cracks visible.
 luma=(rgb[:,:,0]+rgb[:,:,1]+rgb[:,:,2])/3
 shade=np.clip(luma/95,.65,1.40)
 tex=tex*shade[...,None]*np.array([.93,1.12,.84])
 mask=mask*opaque*rock*(.40+.60*green)
 mask*=.94 if 'erratic' in path.stem else .86
 a[:,:,:3]=np.uint8(np.clip(rgb*(1-mask[...,None])+tex*mask[...,None],0,255))
 Image.fromarray(a,'RGBA').save(path,optimize=True)
p=O/'ground_manifest.json';m=json.loads(p.read_text());m['textures']=list(dict.fromkeys(m['textures']+['dw_floor_grass','dw_floor_rock']));m['additional_source']='Existing native grass, soil, moss and rocks; overhead cutouts and authored blended materials';p.write_text(json.dumps(m,indent=2))
p=O/'mountain_manifest.json';m=json.loads(p.read_text());m['moss_pass']='tools/make_deepwood_terrain.py uses original painted grass3 moss pixels only on opaque limestone face patches.';p.write_text(json.dumps(m,indent=2))
