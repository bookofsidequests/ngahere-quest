"""Fill tiny see-through specks (enclosed transparent holes under MAX px) in cut-out sprites with the nearest solid colour.
Run from the repo root after cutting: python3 tools/fill_specks.py   Big gaps (bench legs, bridge, mesh gates) are left alone."""
import numpy as np, glob
from PIL import Image
from scipy import ndimage as ndi
MAX = 16
DIRS = ['assets/awa', 'assets/plot', 'assets/shade', 'assets/critters', 'assets/pests', 'assets/seedlings']
SKIP = ('myrtle_rust', 'powdery_mildew', 'fx_', 'gate', 'bridge', 'bench', 'shade_house', 'house_full', 'frame', 'mesh_gate')
def fix(path):
    a = np.array(Image.open(path).convert('RGBA'))
    if a[..., 3].min() == 255: return 0
    op = a[..., 3] >= 128
    holes = ndi.binary_fill_holes(op) & ~op
    l, k = ndi.label(holes, structure=np.ones((3, 3)))
    small = np.zeros_like(holes)
    for j in range(1, k + 1):
        m = l == j
        if m.sum() <= MAX: small |= m
    if not small.any(): return 0
    _, (iy, ix) = ndi.distance_transform_edt(~op, return_indices=True)
    a[small, :3] = a[iy[small], ix[small], :3]; a[small, 3] = 255
    Image.fromarray(a).save(path); return int(small.sum())
if __name__ == '__main__':
    tot = 0
    for d in DIRS:
        for f in sorted(glob.glob(d + '/*.png')):
            if any(s in f for s in SKIP): continue
            n = fix(f); tot += n
            if n: print(n, f)
    print('filled', tot)
