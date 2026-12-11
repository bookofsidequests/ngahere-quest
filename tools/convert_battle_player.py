"""Builds the battle pose (back view, fighting stance) assets/characters/ranger/battle.png from
tools/player_source/battle_mockup.jpg. Run from the repo root (Pillow, numpy, scipy)."""
import sys
sys.path.insert(0, 'tools')
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import convert_critters as C

HEIGHT = 72                       # game pixels tall
K = 44
im = np.array(Image.open('tools/player_source/battle_mockup.jpg').convert('RGB')).astype(int)
bg = im.sum(2) <= 8                                               # the mock-up sits on pure black (outlines are a touch lighter)
lab_, n = ndi.label(bg)
edge = set(np.unique(np.r_[lab_[0], lab_[-1], lab_[:, 0], lab_[:, -1]])) - {0}
bgm = np.isin(lab_, list(edge))
fg = ndi.binary_fill_holes(~bgm)
fg = ndi.binary_opening(fg, iterations=1)
l, k = ndi.label(fg, structure=np.ones((3, 3)))
sz = ndi.sum(fg, l, range(1, k + 1)); fg = l == 1 + int(np.argmax(sz))
ys, xs = np.nonzero(fg); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
rgb = im[y0:y1, x0:x1].astype(float); m = fg[y0:y1, x0:x1]
f = HEIGHT / rgb.shape[0]; w, h = round(rgb.shape[1] * f), HEIGHT

samp = rgb[m][::5]
cen = C.kmeans(C.lab(samp), K)
L = C.lab(rgb); key = ((L[:, :, None] - cen[None, None]) ** 2).sum(-1).argmin(-1)
pal = np.array([rgb[m & (key == j)].mean(0) if (m & (key == j)).any() else (0, 0, 0) for j in range(K)])
dark = (pal @ np.array([0.3, 0.59, 0.11])) < 60
cov = np.zeros((K, h, w))
for j in range(K):
    mj = ((key == j) & m).astype(np.float32) * 255
    cov[j] = np.array(Image.fromarray(mj, 'F').resize((w, h), Image.BOX)) / 255 * (1.35 if dark[j] else 1.0)
al = np.array(Image.fromarray(m.astype(np.float32) * 255, 'F').resize((w, h), Image.BOX)) / 255 > 0.5
out_key = cov.argmax(0)
H, W = al.shape
for _ in range(2):
    for y in range(H):
        for x in range(W):
            if not al[y, x]: continue
            nb = [out_key[yy, xx] for yy in range(max(0, y - 1), min(H, y + 2)) for xx in range(max(0, x - 1), min(W, x + 2)) if (yy, xx) != (y, x) and al[yy, xx]]
            if nb and out_key[y, x] not in nb:
                v, c = np.unique(nb, return_counts=True); out_key[y, x] = v[c.argmax()]
out = np.dstack([pal[out_key].astype(np.uint8), al * 255]).astype(np.uint8)
Image.fromarray(out, 'RGBA').save('assets/characters/ranger/battle.png')
print('saved', w, h)
