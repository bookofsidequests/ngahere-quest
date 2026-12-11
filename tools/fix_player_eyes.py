"""Gives all four front-facing frames the same face: the eyes, cheeks and mouth of the original frame 3
(the one that read best), copied in centred on each frame's face. Run from the repo root after convert_player.py."""
from PIL import Image
import numpy as np

SRC = np.array(Image.open('tools/player_source/orig_down_walk_3.png').convert('RGBA')).astype(int)
ROWS = (26, 33)                 # eye rows down to the mouth
HALF = 6                        # columns either side of the face centre


def face_centre(a):
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    skin = (al > 0) & (r > 230) & (g > 170) & (b > 100) & (r - b > 50)
    ys, xs = np.nonzero(skin[29:33])
    return int(round((xs.min() + xs.max()) / 2))


c_src = face_centre(SRC)
patch = SRC[ROWS[0]:ROWS[1], c_src - HALF:c_src + HALF + 1]
for i in range(4):
    p = f'assets/characters/ranger/down_walk_{i}.png'
    a = np.array(Image.open(p).convert('RGBA')).astype(int)
    if i != 3:
        c = face_centre(a)
        a[ROWS[0]:ROWS[1], c - HALF:c + HALF + 1] = patch
    else:
        a = SRC.copy()
    Image.fromarray(a.astype(np.uint8), 'RGBA').save(p)
print('done')
