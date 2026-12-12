"""Re-cut the crack willow and blackberry (big and small) from tools/weed_source/wetland_weeds_tool.webp (magenta background)
with colour to alpha: only #FF00FF is removed, colours in the 3 px beside it are recovered, sharper shrink. Pole snips are not touched
(see cut_wetland_weeds.py). Run from the repo root. Optional first argument = output folder (default assets)."""
import sys, os, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
sys.path.insert(0, 'tools')
import fill_specks
OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets'
im = Image.open('tools/weed_source/wetland_weeds_tool.webp').convert('RGB'); a = np.array(im).astype(int)
M = np.array([255.0, 0.0, 255.0]); P = a.astype(float)
ch = np.stack([np.where(P[..., 0] < 255, (255 - P[..., 0]) / 255, 0), np.where(P[..., 1] > 0, P[..., 1] / 255, 0), np.where(P[..., 2] < 255, (255 - P[..., 2]) / 255, 0)], axis=-1)
alpha = ch.max(axis=-1); plant = np.clip((P - M) / np.maximum(alpha[..., None], 1e-3) + M, 0, 255)
magenta = alpha < 0.5
band = ndi.binary_dilation(magenta, iterations=3) & ~magenta
a = np.where(band[..., None], plant, a).astype(int)
fg = ~magenta
lab, k = ndi.label(ndi.binary_dilation(fg, iterations=6))
parts = {}
for i, sl in enumerate(ndi.find_objects(lab)):
    m = (lab[sl] == i+1) & fg[sl]
    if m.sum() < 400: continue
    cy, cx = (sl[0].start+sl[0].stop)/2, (sl[1].start+sl[1].stop)/2
    if cy < 520:
        if cx < 480: continue                                        # the pole snips
        name = 'willow_small' if cx < 760 else 'willow_big'
    else: name = 'bb_small' if cx < 500 else 'bb_big'
    I = Image.fromarray(np.dstack([a[sl], m*255]).astype(np.uint8), 'RGBA'); parts[name] = I.crop(I.getbbox())
def sh(I, w, colors=int(os.environ.get("NCOL", 128))):
    w = max(6, round(w)); h = max(1, round(I.height * w / I.width)); arr = np.array(I); op = arr[..., 3] > 0
    _, (iy, ix) = ndi.distance_transform_edt(~op, return_indices=True); rgb = arr[..., :3][iy, ix]
    col = Image.fromarray(rgb, 'RGB').resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=0.9, percent=int(os.environ.get("UNS", 60)), threshold=3))
    al = Image.fromarray((op * 255).astype(np.uint8), 'L').resize((w, h), Image.LANCZOS)
    q = col.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    return Image.fromarray(np.dstack([np.array(q), np.where(np.array(al) >= 118, 255, 0).astype(np.uint8)]), 'RGBA')
def lift_berries(path):
    """Berries are only 2-3 px after shrinking and the outline averages them to mud: push the red and purple pixels back to bright red and deep purple."""
    A = np.array(Image.open(path).convert('RGBA')); rgb = A[..., :3].astype(float); op = A[..., 3] > 0
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    red = op & (r > g * 2.0) & (r > b * 1.5) & (r - g > 40) & (g < 100)
    purp = op & (b > g * 1.25) & (r > g * 1.05) & (b - g > 8)
    for m, f in ((red, 1.0), (purp, 1.0)):
        mx = rgb[m].max(axis=-1, keepdims=True) if m.any() else None
        if mx is None: continue
        mean = rgb[m].mean(axis=-1, keepdims=True); rgb[m] = np.clip(mean + (rgb[m] - mean) * 1.5, 0, 255)
    A[..., :3] = rgb.astype(np.uint8); Image.fromarray(A).save(path)
def despeck(path, minpx=6):
    A = np.array(Image.open(path).convert('RGBA')); l2, n2 = ndi.label(A[..., 3] > 0, structure=np.ones((3, 3)))
    if n2 > 1:
        sz = ndi.sum(A[..., 3] > 0, l2, range(1, n2+1)); A[~np.isin(l2, [i+1 for i, v in enumerate(sz) if v >= minpx]), 3] = 0
    Image.fromarray(A).save(path)
if __name__ == '__main__':
    assert len(parts) == 4, sorted(parts)
    os.makedirs(f'{OUT}/weeds', exist_ok=True)
    for name, out, w in [('willow_big', 'crack_willow', 104), ('willow_small', 'crack_willow_small', 40), ('bb_big', 'blackberry', 100), ('bb_small', 'blackberry_small', 40)]:
        f = f'{OUT}/weeds/{out}.png'; sh(parts[name], w).save(f); despeck(f); fill_specks.fix(f)
        if out.startswith('blackberry'): lift_berries(f)
        print(out, Image.open(f).size)
