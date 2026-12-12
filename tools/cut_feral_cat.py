"""Feral cat sprites (big 140x69 and small 76x38) from tools/pest_source/feral_cat.png.
The first version kept every fine stripe and whisker, so it looked more refined than the rest of the pests. This one matches them:
28 colours, whiskers removed, a dark 1 px outline like the other animals. Run from the repo root."""
import sys, numpy as np
sys.path.insert(0, 'tools')
from PIL import Image
from scipy import ndimage as ndi
import resharpen as R
I = Image.open('tools/pest_source/feral_cat.png').convert('RGBA'); I = I.crop(I.getbbox())
J = Image.fromarray(R.decontaminate(np.array(I)))
for out, w, h in (('feral_cat', 140, 69), ('feral_cat_small', 76, 38)):
    arr = np.array(R.sh(J, w - 2, colors=28, h=h - 2)); op = arr[..., 3] > 0
    solid = ndi.binary_opening(op, structure=np.ones((3, 3)), iterations=1)          # whiskers are 1 to 2 px wide: opening drops them
    solid = ndi.binary_dilation(solid, iterations=1) & op                            # but give back the edge pixels of the body
    arr[~solid, 3] = 0
    lum = arr[..., 0] * .3 + arr[..., 1] * .59 + arr[..., 2] * .11
    yy, xx = np.mgrid[0:arr.shape[0], 0:arr.shape[1]]
    arr[(xx < 0.12 * arr.shape[1]) & (yy > 0.42 * arr.shape[0]) & (yy < 0.68 * arr.shape[0]) & (lum > 140), 3] = 0     # the pale whisker blob in front of the nose
    l, k = ndi.label(arr[..., 3] > 0, structure=np.ones((3, 3))); sz = ndi.sum(arr[..., 3] > 0, l, range(1, k + 1))
    arr[~np.isin(l, [i + 1 for i, v in enumerate(sz) if v >= 30]), 3] = 0
    arr = np.pad(arr, ((1, 1), (1, 1), (0, 0))); op = arr[..., 3] > 0
    arr[ndi.binary_dilation(op, structure=ndi.generate_binary_structure(2, 1)) & ~op] = (34, 24, 20, 255)
    Image.fromarray(arr).save(f'assets/pests/{out}.png'); print(out, arr.shape[1], arr.shape[0])
