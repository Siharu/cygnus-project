"""Native bird-cell palette variants. Preserve all original silhouettes,
feet, flight poses and pixel clusters; no generative stock bird artwork.
"""
from pathlib import Path
from PIL import Image
import json
out=Path(__file__).resolve().parents[1]/'assets/game/critters'
src=Image.open(out/'bird.png').convert('RGBA')
pal={
 'bird_redbreast':{
   (88,62,48):(83,63,48),(126,84,58):(118,83,56),(164,108,72):(155,104,64),
   (204,186,158):(196,114,66),(156,140,118):(143,79,47),(226,216,192):(210,161,109),
   (54,40,40):(54,43,42)},
 'bird_jay':{
   (88,62,48):(56,70,86),(126,84,58):(91,111,128),(164,108,72):(124,143,156),
   (204,186,158):(181,188,178),(156,140,118):(127,139,139),(226,216,192):(216,220,202),
   (54,40,40):(42,51,66),(208,142,66):(158,127,79),(216,206,138):(204,193,145)}
}
for k,ramp in pal.items():
 im=src.copy(); im.putdata([(*ramp.get(p[:3],p[:3]),p[3]) if p[3] else p for p in src.getdata()])
 im.save(out/(k+'.png'),optimize=True)
(out/'deepwood_wildlife_manifest.json').write_text(json.dumps({
 'native_bird_base':'bird.png','variants':list(pal),
 'deer':{'source':'tools/render_deepwood_deer.py (original Blender geometry and native Silvan animal light)','frames':7,'cell':[96,96]},
 'bird_variants':{'source':'tools/make_deepwood_bird_variants.py and native bird.png palette','frames':6,'cell':[60,60]},
 'other_native_assets':['squirrel.png','fox.png','hare.png','frog.png']
},indent=2)+'\n')
