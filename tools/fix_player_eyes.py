"""Repaints the eyes on the four front-facing frames so they are clean, matching and symmetrical
(the shrink step smeared them). Run from the repo root after convert_player.py."""
from PIL import Image
import numpy as np

for i in range(4):
    p = f'assets/characters/ranger/down_walk_{i}.png'
    a = np.array(Image.open(p).convert('RGBA')).astype(int)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    skin = (al > 0) & (r > 230) & (g > 170) & (b > 100) & (r - b > 50)
    ys, xs = np.nonzero(skin[29:33])                       # cheeks / chin give a reliable face centre
    c = int(round((xs.min() + xs.max()) / 2))
    tone = np.median(a[29:33][skin[29:33]][:, :3], axis=0)
    for y in range(27, 30):                                # wipe the smeared eye area back to skin
        for x in range(c - 6, c + 6):
            if al[y, x] > 0: a[y, x, :3] = tone
    for ex in (c - 4, c + 2):                              # two clean 2x3 eyes with a highlight
        for y in range(27, 30):
            for x in (ex, ex + 1):
                a[y, x] = (24, 14, 14, 255)
        a[27, ex] = (255, 255, 255, 255)
    keep = {(27, c - 4), (27, c + 2)}
    for y in range(25, 32):                                # stray white specks left from the old eyes
        for x in range(a.shape[1]):
            if (y, x) not in keep and a[y, x, 3] > 0 and a[y, x, 0] > 235 and a[y, x, 1] > 235 and a[y, x, 2] > 225:
                a[y, x, :3] = tone
    Image.fromarray(a.astype(np.uint8), 'RGBA').save(p)
    print(i, 'face centre', c)
