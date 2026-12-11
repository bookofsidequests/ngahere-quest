"""Builds the Rat King battle sprite from the approved mock-up (a cut-out saved in tools/rat_king_source/king_cut.png).
The cut-out is flipped to face the player, shrunk to 128 px tall, and its colours are mapped onto the game's palette
(gold only where the source is bright yellow: the crown and brooch). Writes:
  assets/bosses/rat_king_battle.png   the battle sprite
  assets/bosses/rat_king_portrait.png the head and crown, for the den dialogue
Run from the repo root:  python3 tools/convert_rat_king.py   (needs Pillow and numpy)"""
from PIL import Image
import numpy as np

TARGET_H = 128


def h(s):
    return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))


BASE = np.array([h(c) for c in ['#2a1c24', '#3f261f', '#563622', '#623a2a', '#855238', '#a8704a', '#b8844e', '#c8956a', '#d19a5e', '#e5b27a', '#e8b878',
                                '#dcc8a0', '#b8a27c', '#ffdcb8', '#f0b48c', '#f6a0b4', '#c8607a', '#7a2428', '#9c3030', '#d8503c', '#f27a5c', '#d4d4de', '#ffffff', '#241e30']])
GOLD = np.array([h(c) for c in ['#ffd84a', '#e0a828', '#a8741c', '#fff0a0']])


def lab(rgb):
    c = rgb / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.95047, 1, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


bl, gl = lab(BASE.astype(float)), lab(GOLD.astype(float))

cut = Image.open('tools/rat_king_source/king_cut.png').convert('RGBA')
a = np.array(cut).astype(int)
r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
a[(b > r + 8) & (r + g + b > 300) & (al > 0), 3] = 0                 # drop the faint blue shadow smudge under the feet
cut = Image.fromarray(a.astype(np.uint8), 'RGBA').transpose(Image.FLIP_LEFT_RIGHT)   # face left, towards the player

w = round(cut.width * TARGET_H / cut.height)
arr = np.array(cut).astype(float)
alpha_in = arr[..., 3:4] / 255
small = np.array(Image.fromarray(np.dstack([arr[..., :3] * alpha_in, alpha_in * 255]).astype(np.uint8), 'RGBA').resize((w, TARGET_H), Image.BOX)).astype(float)
alpha = small[..., 3] / 255
rgb = np.where(alpha[..., None] > 0, small[..., :3] / np.maximum(alpha[..., None], 1e-3), 0)
gray = rgb.mean(axis=2, keepdims=True)
rgb = np.clip(gray + (rgb - gray) * 1.08, 0, 255)
L = lab(rgb)
ib = ((L[:, :, None, :] - bl[None, None]) ** 2).sum(-1).argmin(-1)
ig = ((L[:, :, None, :] - gl[None, None]) ** 2).sum(-1).argmin(-1)
isgold = (rgb[..., 0] > 200) & (rgb[..., 1] > 120) & (rgb[..., 2] < 55) & (rgb[..., 1] - rgb[..., 2] > 90)
out = np.where(isgold[..., None], GOLD[ig], BASE[ib]).astype(np.uint8)
mask = alpha > 0.5
H, W = mask.shape
key = np.where(isgold, 100 + ig, ib)
for _ in range(2):                                                      # drop isolated single pixels
    for y in range(H):
        for x in range(W):
            if not mask[y, x]:
                continue
            nb = [key[yy, xx] for yy in range(max(0, y - 1), min(H, y + 2)) for xx in range(max(0, x - 1), min(W, x + 2)) if (yy, xx) != (y, x) and mask[yy, xx]]
            if nb and key[y, x] not in nb:
                vals, cnt = np.unique(nb, return_counts=True)
                k = vals[cnt.argmax()]
                key[y, x] = k
                out[y, x] = GOLD[k - 100] if k >= 100 else BASE[k]
img = Image.fromarray(np.dstack([out, (mask * 255)]).astype(np.uint8), 'RGBA')
img.save('assets/bosses/rat_king_battle.png')
img.crop((0, 0, img.width, 72)).save('assets/bosses/rat_king_portrait.png')   # head, crown and cape collar for dialogue boxes
print('saved rat_king_battle.png', img.size)
