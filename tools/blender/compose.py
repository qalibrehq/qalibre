# Makes every scarf colour from one render: the scarf mask says where the scarf is, its shading is kept and
# only the colour changes.  blender -b -P compose.py -- <livedir> <outdir>
import sys, os, bpy, numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]
LIVE, OUT = argv[0], argv[1]
FRAMES = {'idle': 24, 'turn': 8, 'walk': 12, 'show': 14}
SCARVES = {'sunset': None, 'cherry': '#E0384F', 'meadow': '#1F9A5B', 'lagoon': '#1597A8', 'plum': '#7E3FC8', 'gold': '#F5B52E'}
BASE = '#FF6A35'

def lin(c): return np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
def srgb(c): return np.where(c > .0031308, 1.055 * np.power(np.clip(c, 0, None), 1 / 2.4) - .055, c * 12.92)
def hexlin(h): h = h.lstrip('#'); return lin(np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]))
LUM = np.array([.2126, .7152, .0722])

def load(p):
    im = bpy.data.images.load(p); w, h = im.size
    a = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4); bpy.data.images.remove(im); return a

for clip, n in FRAMES.items():
    for f in range(n):
        px = load(f'{LIVE}/{clip}_{f:03d}.png'); m = load(f'{LIVE}/{clip}_m_{f:03d}.png')[..., 0:1] * load(f'{LIVE}/{clip}_m_{f:03d}.png')[..., 3:4]
        rgb = lin(px[..., :3]); shade = (rgb @ LUM)[..., None] / (hexlin(BASE) @ LUM)
        for name, col in SCARVES.items():
            out = px.copy()
            if col:
                rec = hexlin(col)[None, None, :] * shade
                out[..., :3] = srgb(rgb * (1 - m) + rec * m)
            d = f'{OUT}/{name}/{clip}'; os.makedirs(d, exist_ok=True)
            h, w = out.shape[:2]
            im = bpy.data.images.new('o', w, h, alpha=True); im.pixels[:] = np.clip(out, 0, 1).ravel()
            im.filepath_raw = f'{d}/{f:03d}.png'; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
    print('composed', clip)
