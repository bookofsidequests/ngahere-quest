"""Turns the mock-up opossum (tools/critter_source/possum_opossum_original.png) into a NZ brushtail possum:
silver-grey face, grey-brown fur, and a thick bushy tail with a dark tip. Writes tools/critter_source/possum.png.
Run from the repo root: python3 tools/make_nz_possum.py   (Pillow + numpy)"""
from PIL import Image, ImageDraw
import numpy as np, random

PAD = 80
TOP = 14   # room above for the pointed ear tips
src = Image.open('tools/critter_source/possum_opossum_original.png').convert('RGBA')
a = np.array(src).astype(float)
H, W = a.shape[:2]
r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]

# 1. white opossum face -> silvery brushtail face (muzzle and chin stay a little creamier)
face = (al > 0) & (r > 175) & (g > 165) & (b > 120) & (np.arange(W)[None, :] > 90)
lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255
grey = np.stack([150 * lum / 0.85, 142 * lum / 0.85, 136 * lum / 0.85], -1)
k = (np.clip((85 - np.arange(H)[:, None]) / 40, 0, 1) * 0.35 + 0.45) * np.ones((1, W))
k = k[..., None]
a[..., :3] = np.where(face[..., None], (1 - k) * a[..., :3] + k * grey, a[..., :3])
# body fur: a touch greyer / cooler
body = (al > 0) & ~face
a[..., :3] = np.where(body[..., None], a[..., :3] * 0.62 + np.array([46, 44, 44]), a[..., :3])   # silvery grey-brown coat

# 1b. bare pink ears and pink paws -> furry pale-grey ears and dark brushtail paws (the nose stays pink)
pink = (al > 0) & (r > 150) & (g < 170) & (r - g > 38) & (np.arange(W)[None, :] < 140)
ear = pink & (np.arange(H)[:, None] < 45)
paw = pink & (np.arange(H)[:, None] > 90)
l2 = (0.3 * r + 0.59 * g + 0.11 * b) / 255
a[..., :3] = np.where(ear[..., None], np.stack([205 * l2 / 0.7, 180 * l2 / 0.7, 172 * l2 / 0.7], -1).clip(0, 255), a[..., :3])
a[..., :3] = np.where(paw[..., None], np.stack([96 * l2 / 0.7, 78 * l2 / 0.7, 74 * l2 / 0.7], -1).clip(0, 255), a[..., :3])

out = Image.new('RGBA', (W + PAD, H + TOP), (0, 0, 0, 0))
out.alpha_composite(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'), (PAD, TOP))
dd = ImageDraw.Draw(out)
for ox, tipx, base_y, hw in [(PAD + 96, PAD + 95, TOP + 10, 13), (PAD + 131, PAD + 134, TOP + 5, 6)]:   # front ear, far ear
    tip = (tipx, base_y - 11 if hw > 8 else base_y - 7)
    dd.polygon([(ox - hw, base_y + 6), tip, (ox + hw, base_y + 6)], fill=(108, 96, 94, 255))
    dd.polygon([(ox - hw // 2, base_y + 6), (tip[0], tip[1] + 6), (ox + hw // 2, base_y + 6)], fill=(205, 178, 172, 255))
    dd.line([(ox - hw, base_y + 6), tip, (ox + hw, base_y + 6)], fill=(32, 22, 26, 255), width=2)

# 2. bushy tail drawn behind the body, resting on the ground and curling up at the tip
from scipy import ndimage as ndi
def bez(t, p):
    return tuple((1 - t) ** 3 * p[0][i] + 3 * (1 - t) ** 2 * t * p[1][i] + 3 * (1 - t) * t ** 2 * p[2][i] + t ** 3 * p[3][i] for i in (0, 1))

P = [(PAD + 8, 84 + TOP), (PAD - 22, 100 + TOP), (16, 98 + TOP), (12, 54 + TOP)]
tail = Image.new('F', out.size, -1.0); d = ImageDraw.Draw(tail)
N = 160
for i in range(N + 1):
    t = i / N
    x, y = bez(t, P)
    rad = 5 + 7 * np.sin(np.pi * min(1, t * 1.1)) + 3 * t        # slim root, bushy middle, full round tip
    d.ellipse([x - rad, y - rad, x + rad, y + rad], fill=t)
T = np.array(tail)
tm = T >= 0
img = np.array(out)
behind = img[..., 3] == 0
tm &= behind
edt = ndi.distance_transform_edt(tm)
rng = np.random.RandomState(7)
fleck = ndi.uniform_filter(rng.rand(*tm.shape), size=(1, 3)) # short horizontal fur strokes
ys, xs = np.nonzero(tm)
for y, x in zip(ys, xs):
    t = T[y, x]
    base = np.array([116, 96, 88]) * (1 - t) + np.array([34, 28, 30]) * t   # grey-brown fading to a dark tip
    base = base * (0.72 + 0.045 * min(edt[y, x], 6))                          # darker rim, lighter core
    base = base * (0.85 + 0.35 * fleck[y, x])
    img[y, x] = [*np.clip(base, 0, 255).astype(int), 255]
solid = img[..., 3] > 0
ring = ndi.binary_dilation(solid, iterations=2) & ~solid & (np.arange(img.shape[1])[None, :] < PAD + 6)
img[ring] = [32, 22, 26, 255]
Image.fromarray(img.astype(np.uint8), 'RGBA').save('tools/critter_source/possum.png')
print('saved', img.shape[1], img.shape[0])
