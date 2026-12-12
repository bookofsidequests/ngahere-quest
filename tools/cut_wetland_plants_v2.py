"""Re-cut astelia, tī kōuka and kahikatea from the wetland mock-up (tools/partA_source/wetland_plants.webp) with the
colour-to-alpha method used for the pūrei (only #FF00FF is removed, plant colours beside it are recovered, sharper shrink).
Pūrei is NOT redone here: it comes from the outlined mock-up via tools/cut_purei_v2.py. Run from the repo root.
Rows: pūrei, astelia, tī kōuka, kahikatea. Columns: sprout, young, potted small, potted grown, mature, shake 1, shake 2."""
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
sys.path.insert(0, 'tools')
import fill_specks
OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets'
IDS = {1: 'astelia', 2: 'tikouka', 3: 'kahikatea'}
MATURE_W = {'astelia': 92, 'tikouka': 92, 'kahikatea': 88}   # same on-screen widths as before, so nothing jumps in the game
im = Image.open('tools/partA_source/wetland_plants.webp').convert('RGB'); a = np.array(im).astype(int)
# colour to alpha against #FF00FF (see cut_purei_v2.py): solve how much background is mixed into each pixel and remove exactly that
M = np.array([255.0, 0.0, 255.0]); P = a.astype(float)
ch = np.stack([np.where(P[..., 0] < 255, (255 - P[..., 0]) / 255, 0), np.where(P[..., 1] > 0, P[..., 1] / 255, 0), np.where(P[..., 2] < 255, (255 - P[..., 2]) / 255, 0)], axis=-1)
alpha = ch.max(axis=-1); plant = np.clip((P - M) / np.maximum(alpha[..., None], 1e-3) + M, 0, 255)
magenta = alpha < 0.5
band = ndi.binary_dilation(magenta, iterations=3) & ~magenta        # only the 3 px beside the background carries a mix
a = np.where(band[..., None], plant, a).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
fg = ~magenta
fg[:, :215] = False                                                 # name labels
fg &= ~((r > 232) & (g > 232) & (b > 232))                          # the white swap arrows
lab, k = ndi.label(ndi.binary_dilation(fg, iterations=7))
groups = []
for i, sl in enumerate(ndi.find_objects(lab)):
    if int((fg[sl] & (lab[sl] == i+1)).sum()) > 300: groups.append((sl[0].start, sl[0].stop, sl[1].start, sl[1].stop, i+1))
rows = [[], [], [], []]
for gp in groups: rows[min(3, int((gp[0]+gp[1])/2 // 256))].append(gp)
for row in rows:                                                    # shake frames joined by the arrow: split at the emptiest column
    if len(row) == 6:
        big = max(row, key=lambda t: t[3]-t[2]); y0, y1, x0, x1, lid = big
        cols = ((lab[y0:y1, x0:x1] == lid) & fg[y0:y1, x0:x1]).sum(0); mid = len(cols)//2
        cut = mid - 40 + int(np.argmin(cols[mid-40:mid+40]))
        row.remove(big); row.append((y0, y1, x0, x0+cut, lid)); row.append((y0, y1, x0+cut, x1, lid))
def part(gp):
    y0, y1, x0, x1, lid = gp; m = (lab[y0:y1, x0:x1] == lid) & fg[y0:y1, x0:x1]
    I = Image.fromarray(np.dstack([a[y0:y1, x0:x1], m*255]).astype(np.uint8), 'RGBA'); return I.crop(I.getbbox())
def sh(I, w, colors=int(__import__("os").environ.get("NCOL", 64))):
    """sharper shrink: bleed edge colours outward, resize colour and shape separately, gentle unsharp, bigger palette"""
    w = max(6, round(w)); h = max(1, round(I.height * w / I.width)); arr = np.array(I); op = arr[..., 3] > 0
    _, (iy, ix) = ndi.distance_transform_edt(~op, return_indices=True); rgb = arr[..., :3][iy, ix]
    col = Image.fromarray(rgb, 'RGB').resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=0.9, percent=90, threshold=3))
    al = Image.fromarray((op * 255).astype(np.uint8), 'L').resize((w, h), Image.LANCZOS)
    q = col.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    return Image.fromarray(np.dstack([np.array(q), np.where(np.array(al) >= 118, 255, 0).astype(np.uint8)]), 'RGBA')
def despeck(path, minpx=6):
    A = np.array(Image.open(path).convert('RGBA')); l2, n2 = ndi.label(A[..., 3] > 0, structure=np.ones((3, 3)))
    if n2 > 1:
        sz = ndi.sum(A[..., 3] > 0, l2, range(1, n2+1)); A[~np.isin(l2, [i+1 for i, v in enumerate(sz) if v >= minpx]), 3] = 0
    Image.fromarray(A).save(path)
if __name__ == '__main__':
    import os
    for d in ('plot', 'seedlings', 'objects'): os.makedirs(f'{OUT}/{d}', exist_ok=True)
    for ri, pid in IDS.items():
        row = sorted(rows[ri], key=lambda t: t[2]); assert len(row) == 7, (pid, len(row))
        Ps = [part(t) for t in row]; kk = MATURE_W[pid] / Ps[4].width
        out = {f'plot/g_{pid}_0': sh(Ps[0], Ps[0].width*kk), f'plot/g_{pid}_1': sh(Ps[1], Ps[1].width*kk), f'seedlings/{pid}': sh(Ps[3], 47),
               f'seedlings/{pid}_ground': sh(Ps[4], Ps[4].width*kk), f'objects/tree_{pid}_0': sh(Ps[4], Ps[4].width*kk),
               f'objects/tree_{pid}_1': sh(Ps[5], Ps[5].width*kk), f'objects/tree_{pid}_2': sh(Ps[6], Ps[6].width*kk)}
        for name, S in out.items():
            f = f'{OUT}/{name}.png'; S.save(f); despeck(f); fill_specks.fix(f); print(name, S.size)
