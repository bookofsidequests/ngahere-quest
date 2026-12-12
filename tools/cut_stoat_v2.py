"""Stoat (big 140 px and small 76 px) from the battle mock-up tools/pest_source/stoat_battle.webp (magenta background), colour to alpha.
The small map sprite used to come from an older sheet and kept pale pixels on its outline; both now come from the same art. Run from the repo root."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, 'tools')
import resharpen as R
OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/pests'
a = np.array(Image.open('tools/pest_source/stoat_battle.webp').convert('RGB')).astype(int)
M = np.array([255.0, 0.0, 255.0]); P = a.astype(float)
ch = np.stack([np.where(P[..., 0] < 255, (255 - P[..., 0]) / 255, 0), np.where(P[..., 1] > 0, P[..., 1] / 255, 0), np.where(P[..., 2] < 255, (255 - P[..., 2]) / 255, 0)], axis=-1)
alpha = ch.max(axis=-1); plant = np.clip((P - M) / np.maximum(alpha[..., None], 1e-3) + M, 0, 255)
magenta = alpha < 0.5
band = ndi.binary_dilation(magenta, iterations=3) & ~magenta
a = np.where(band[..., None], plant, a).astype(int)
fg = ~magenta
l, k = ndi.label(ndi.binary_dilation(fg, iterations=4)); sz = ndi.sum(fg, l, range(1, k + 1)); fg &= (l == 1 + int(np.argmax(sz)))
fg = ndi.binary_fill_holes(fg)
I = Image.fromarray(np.dstack([a, fg * 255]).astype(np.uint8), 'RGBA'); I = I.crop(I.getbbox())
J = Image.fromarray(R.decontaminate(np.array(I)))
for name, w, h in (('stoat', 140, 54), ('stoat_small', 76, 34)):
    R.sh(J, w, colors=40, h=h).save(f'{OUT}/{name}.png'); print(name, w, h)
