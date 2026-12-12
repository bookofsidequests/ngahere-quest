"""NOTE: superseded by the game-sprite skill route (8 frames per direction, one shared scale, head aligned):
  cutout the sheet, then  sprite.py convert cut.png --size 62 --grid auto --uniform  (see README, Art pipeline).
  This script is kept for the old 4-frame build.
Builds the 16 walk frames (4 directions x 4 frames) of the conservationist from the mock-up sheet in
tools/player_source/sheet.png (3 rows: front, side facing right, back; 8 frames each).
All frames share one palette so colours never flicker. Frame 0 doubles as the standing pose.
Run from the repo root:  python3 tools/convert_player.py   (Pillow, numpy, scipy)"""
import sys, os
sys.path.insert(0, 'tools')
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import convert_critters as C

SCALE = 0.27                      # mock-up pixels -> game pixels (figure about 63 px tall)
PICK = [0, 2, 4, 5]               # stand/pass, step A, pass, step B (out of the 8 mock-up frames)
CANVAS = (40, 72)                 # same canvas as the old sprites; feet sit on row 70
XS = [319, 536, 744, 939, 1130, 1319, 1521, 1719]
YS = [(1, 236), (254, 478), (484, 724)]

sheet = np.array(Image.open('tools/player_source/sheet.png').convert('RGBA'))
mask = ndi.binary_opening(sheet[..., 3] >= 200, iterations=1)


def cut(row, col):
    y0, y1 = YS[row]; x0 = XS[col] - 8; x1 = x0 + 150
    m = mask[y0:y1, x0:x1]
    l, k = ndi.label(m, structure=np.ones((3, 3)))
    sz = ndi.sum(m, l, range(1, k + 1)); m = l == 1 + int(np.argmax(sz))
    m = ndi.binary_fill_holes(m)
    a = sheet[y0:y1, x0:x1].copy(); a[..., 3] = m * 255
    im = Image.fromarray(a, 'RGBA'); return im.crop(im.getbbox())


K = 48
crops = {}
for row, d in ((0, 'down'), (1, 'right'), (2, 'up')):
    for i, col in enumerate(PICK):
        crops[(d, i)] = cut(row, col)

# one palette for every frame, built from the full-size source pixels
samp = np.concatenate([np.array(c).reshape(-1, 4)[::6] for c in crops.values()])
samp = samp[samp[:, 3] > 200][:, :3].astype(float)
cen = C.kmeans(C.lab(samp), K)
pal = np.zeros((K, 3)); cnt = np.zeros(K)
for j0 in range(0, len(samp), 50000):
    ch = samp[j0:j0 + 50000]; kk = ((C.lab(ch)[:, None] - cen[None]) ** 2).sum(-1).argmin(1)
    for j in range(K):
        pal[j] += ch[kk == j].sum(0); cnt[j] += (kk == j).sum()
pal = pal / np.maximum(cnt[:, None], 1)
dark = (pal @ np.array([0.3, 0.59, 0.11])) < 70                  # outlines and pupils get a bonus so they survive shrinking


def shrink(im):
    """Mode-pool: each output pixel takes the palette colour covering most of its source block."""
    a = np.array(im); w, h = round(im.width * SCALE), round(im.height * SCALE)
    L = C.lab(a[..., :3].astype(float)); key = ((L[:, :, None] - cen[None, None]) ** 2).sum(-1).argmin(-1)
    cov = np.zeros((K, h, w))
    for j in range(K):
        mj = ((key == j) & (a[..., 3] > 127)).astype(np.float32) * 255
        cov[j] = np.array(Image.fromarray(mj, 'F').resize((w, h), Image.BOX)) / 255 * (1.35 if dark[j] else 1.0)
    al = np.array(Image.fromarray((a[..., 3] > 127).astype(np.float32) * 255, 'F').resize((w, h), Image.BOX)) / 255
    return cov.argmax(0), al > 0.5


frames = {}                       # (dir, i) -> (key, mask, hat centre x)
for (d, i), im in crops.items():
    key, m = shrink(im)
    top = np.nonzero(m.any(1))[0].min()
    hat = np.nonzero(m[top:top + 8].any(0))[0]               # the hat gives a stable horizontal anchor
    frames[(d, i)] = (key, m, (hat.min() + hat.max()) / 2.0)
for i in range(4):                                               # left = mirrored right
    key, m, cx = frames[('right', i)]
    frames[('left', i)] = (key[:, ::-1], m[:, ::-1], key.shape[1] - 1 - cx)

os.makedirs('assets/characters/ranger', exist_ok=True)
for (d, i), (key, m, cx) in frames.items():
    key = key.copy(); H, W = m.shape
    for _ in range(2):                                           # drop isolated pixels
        for y in range(H):
            for x in range(W):
                if not m[y, x]: continue
                nb = [key[yy, xx] for yy in range(max(0, y - 1), min(H, y + 2)) for xx in range(max(0, x - 1), min(W, x + 2)) if (yy, xx) != (y, x) and m[yy, xx]]
                if nb and key[y, x] not in nb:
                    v, c = np.unique(nb, return_counts=True); key[y, x] = v[c.argmax()]
    out = np.dstack([pal[key].astype(np.uint8), m * 255]).astype(np.uint8)
    spr = Image.fromarray(out, 'RGBA')
    canvas = Image.new('RGBA', CANVAS, (0, 0, 0, 0))
    ox = round(CANVAS[0] / 2 - cx - 0.5); oy = 71 - H                  # feet on row 70
    canvas.alpha_composite(spr, (ox, oy))
    canvas.save(f'assets/characters/ranger/{d}_walk_{i}.png')
print('done')
