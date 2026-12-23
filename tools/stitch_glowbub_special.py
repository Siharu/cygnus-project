"""Pack the 8-direction Blender cells into game-native transparent spritesheets."""
from pathlib import Path
from PIL import Image
import sys
src=Path(sys.argv[1]);out=Path(__file__).resolve().parents[1]/'assets/enemies/spritesheets/husks'
for kind,cols,w,h,render_w,render_h in [('run',8,128,136,144,144),('lash',10,184,160,208,160)]:
    sheet=Image.new('RGBA',(cols*w,8*h))
    for r in range(8):
        for c in range(cols):
            im=Image.open(src/f'{kind}_{r}_{c}.png').convert('RGBA')
            assert im.size==(render_w,render_h),im.size
            dx=(render_w-w)//2;dy=(render_h-h)//2
            # The original sheets bottom-align the lowest planted foot at
            # pixel 96. Keep that same baseline in an expanded cell without
            # horizontally recentering the extended neck.
            foot=im.getchannel('A').point(lambda a:255 if a>=48 else 0).getbbox()[3]
            shift=foot-(render_h+96)//2
            crop=im.crop((dx,dy+shift,dx+w,dy+h+shift))
            bbox=crop.getchannel('A').getbbox()
            assert bbox and min(bbox[0],bbox[1],w-bbox[2],h-bbox[3])>=2,(kind,r,c,bbox)
            sheet.paste(crop,(c*w,r*h))
    # Palette retains RGBA transparency; the in-game bake already quantises
    # values to the native Husk palette, and avoids hauling megabytes of
    # Blender antialiasing noise across the network.
    sheet.quantize(colors=256,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).save(out/f'husk_glowbub_{kind}_8d.png',optimize=True)
