"""Feral cat sprites (big 140x69 and small 76x38) from tools/pest_source/feral_cat.png.
The first version kept every fine stripe and whisker, so it looked more refined than the rest of the pests. This one matches them:
28 colours, whiskers removed, a dark 1 px outline like the other animals. Run from the repo root."""
import sys, numpy as np
sys.path.insert(0, 'tools')
from PIL import Image
from scipy import ndimage as ndi
import resharpen as R
I = Image.open('tools/pest_source/feral_cat.png').convert('RGBA'); I = I.crop(I.getbbox())
A0 = R.decontaminate(np.array(I))
yy0, xx0 = np.mgrid[0:A0.shape[0], 0:A0.shape[1]]
solid0 = ndi.binary_opening(A0[..., 3] > 128, structure=np.hypot(*np.mgrid[-6:7, -6:7]) <= 6)     # whiskers are about 4 px wide here, the nose and ears are far bigger
A0[~ndi.binary_dilation(solid0, iterations=2), 3] = 0
J = Image.fromarray(A0)
for out, w, h in (('feral_cat', 140, 69), ('feral_cat_small', 76, 38)):
    arr = np.array(R.sh(J, w - 2, colors=28, h=h - 2)); op = arr[..., 3] > 0
    l, k = ndi.label(arr[..., 3] > 0, structure=np.ones((3, 3))); sz = ndi.sum(arr[..., 3] > 0, l, range(1, k + 1))
    arr[~np.isin(l, [i + 1 for i, v in enumerate(sz) if v >= 30]), 3] = 0
    arr = np.pad(arr, ((1, 1), (1, 1), (0, 0))); op = arr[..., 3] > 0
    arr[ndi.binary_dilation(op, structure=ndi.generate_binary_structure(2, 1)) & ~op] = (34, 24, 20, 255)
    Image.fromarray(arr).save(f'assets/pests/{out}.png'); print(out, arr.shape[1], arr.shape[0])
