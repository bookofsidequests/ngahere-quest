"""Corrects three mock-up animals so they suit Aotearoa. Writes tools/critter_source/{pepeketua,tuna,moko}.png.
  pepeketua: bright lime frog -> olive-brown native frog with darker blotches
  tuna:      the mock-up eel had a head at both ends, so the upper end is tapered into a tail
  moko:      the chunky newt-like lizard is replaced by a slender copper skink with a long tail
Run from the repo root: python3 tools/fix_mockup_critters.py   (Pillow, numpy, scipy)"""
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
SRC = 'tools/critter_source/'

# ---- pepeketua: recolour -------------------------------------------------
im = Image.open(SRC + 'pepeketua_mockup_original.png').convert('RGBA'); a = np.array(im).astype(float)
r, g, b, al = [a[..., i] for i in range(4)]
lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255
green = (al > 0) & (g > r + 20) & (g > b + 40)                       # the lime skin (outline, eye, belly are not green)
dark, light = np.array([52, 50, 26]), np.array([158, 148, 78])
t = np.clip((lum - 0.15) / 0.65, 0, 1)[..., None]
skin = dark * (1 - t) + light * t
noise = ndi.gaussian_filter(np.random.RandomState(3).rand(*lum.shape), 1.6)
blotch = (noise < np.percentile(noise[green], 30))[..., None]       # darker warty blotches
skin = np.where(blotch, skin * 0.72, skin)
a[..., :3] = np.where(green[..., None], skin, a[..., :3])
belly = (al > 0) & (r > 200) & (g > 150) & (b < 170)          # yellow-tan throat/belly -> muted cream
a[..., :3] = np.where(belly[..., None], np.stack([214 * lum, 196 * lum, 150 * lum], -1).clip(0, 255) / 0.88, a[..., :3])
Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA').save(SRC + 'pepeketua.png')

# ---- tuna: remove the second head ---------------------------------------
im = Image.open(SRC + 'tuna_mockup_original.png').convert('RGBA'); a = np.array(im)
H, W = a.shape[:2]
yy, xx = np.mgrid[0:H, 0:W]
yc = 37 - (xx - 9) * 0.43                                           # centre line of the upper strand's end
hw = np.clip((xx - 9) / 41, 0, 1) * 11                              # half-width grows from a point to the full body
cut = (yy < 48) & (xx < 52) & (np.abs(yy - yc) > hw)
a[cut, 3] = 0
eye = (yy < 48) & (xx < 40) & ((xx - 26) ** 2 + (yy - 30) ** 2 < 25)
a[eye & (a[..., 3] > 0), :3] = (24, 92, 84)
solid = a[..., 3] > 0
ring = ndi.binary_dilation(solid, iterations=1) & ~solid & (yy < 48) & (xx < 56)
a[ring] = (14, 22, 26, 255)
Image.fromarray(a, 'RGBA').save(SRC + 'tuna.png')

# ---- moko: slender copper skink, drawn from a centre line ---------------
Wd, Ht = 240, 100
ctrl = [(12, 58, 4), (26, 56, 10), (44, 53, 9), (68, 50, 14), (100, 52, 15), (134, 56, 14), (162, 62, 11),
        (188, 68, 7), (212, 62, 4), (230, 44, 1.8)]               # x, y, radius (head -> tail tip)
pts = np.array(ctrl, float)
n = 500; u = np.linspace(0, len(pts) - 1, n)
cx = np.interp(u, range(len(pts)), pts[:, 0]); cy = np.interp(u, range(len(pts)), pts[:, 1]); cr = np.interp(u, range(len(pts)), pts[:, 2])
cx, cy, cr = [ndi.gaussian_filter1d(v, 5, mode='nearest') for v in (cx, cy, cr)]
img = Image.new('RGBA', (Wd, Ht), (0, 0, 0, 0)); dr = ImageDraw.Draw(img)
BODY = {}
def legs(xs, y0, col, back):
    for (x, side) in xs:                                            # (x of shoulder/hip, direction the foot points)
        yb = float(np.interp(x, cx, cy)) + 11
        elbow = (x + side * 6, yb + 12); foot = (x + side * 17, yb + 20)
        dr.line([(x, yb - 2), elbow, foot], fill=col, width=7)
        for k in (-1, 0, 1, 2):  # toes
            dr.line([foot, (foot[0] + side * 7, foot[1] + 2 + k * 2.4)], fill=col, width=2)
legs([(88, -1), (150, 1)], 0, (96, 62, 38, 255), True)           # far legs, darker, behind the body
mask = Image.new('L', (Wd, Ht), 0); md = ImageDraw.Draw(mask)
for x, y, rad in zip(cx, cy, cr): md.ellipse([x - rad, y - rad * 0.95, x + rad, y + rad * 0.95], fill=255)
mk = np.array(mask) > 0
ys, xs = np.nonzero(mk)
tree = cKDTree(np.c_[cx, cy]); _, ix = tree.query(np.c_[xs, ys])
v = (ys - cy[ix]) / np.maximum(cr[ix], 1)
rng = np.random.RandomState(5)
arr = np.array(img)
for y, x, vv, rr in zip(ys, xs, v, cr[ix]):
    if vv < -0.55: col = (176, 124, 62)                              # bronze back
    elif vv < -0.15: col = (122, 80, 44)                             # dark flank band
    elif vv < 0.12: col = (226, 200, 150)                            # cream lateral line
    elif vv < 0.45: col = (188, 140, 84)
    else: col = (214, 184, 132)                                      # pale belly
    f = 0.9 + 0.2 * rng.rand() if rr > 4 else 1.0                    # scale flecks
    arr[y, x] = [*(np.array(col) * f).clip(0, 255).astype(int), 255]
img = Image.fromarray(arr, 'RGBA'); dr = ImageDraw.Draw(img)
legs([(76, -1), (138, 1)], 0, (140, 92, 52, 255), False)           # near legs, in front of the body
a = np.array(img); solid = a[..., 3] > 0
ring = ndi.binary_dilation(solid, iterations=2) & ~solid
a[ring] = (34, 22, 20, 255)
img = Image.fromarray(a, 'RGBA'); dr = ImageDraw.Draw(img)
dr.ellipse([18, 46, 30, 58], fill=(20, 14, 14, 255)); dr.ellipse([23, 49, 26, 52], fill=(255, 255, 255, 255))   # eye
dr.line([(6, 62), (18, 63)], fill=(60, 36, 28, 255), width=1)                                                   # mouth
img.crop(img.getbbox()).save(SRC + 'moko.png')
print('done')
