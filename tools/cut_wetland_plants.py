"""NOTE: astelia, tikouka and kahikatea are now cut by tools/cut_wetland_plants_v2.py (colour to alpha, sharper). This older script is kept for reference.
Cut Elliot's wetland plant mock-up (magenta background) into game sprites. Run from the repo root.
Rows: pūrei, swamp astelia, tī kōuka, kahikatea. Columns: sprout, young, potted small, potted grown, mature, shake frame 1, shake frame 2."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, 'tools')
import cut_partA_sheet as c, fill_specks
IDS = ['purei', 'astelia', 'tikouka', 'kahikatea']
MATURE_W = {'purei': 88, 'astelia': 92, 'tikouka': 92, 'kahikatea': 88}
im = Image.open('tools/partA_source/wetland_plants.webp').convert('RGB'); a = np.array(im).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
fg = ~((np.abs(r-255) < 95) & (g < 120) & (np.abs(b-255) < 95))
fg[:, :215] = False                                        # name labels
fg &= ~((r > 232) & (g > 232) & (b > 232))                 # the white swap arrows
for _ in range(3):                                         # peel the pink fringe off the outline
    rim = fg & ~ndi.binary_erosion(fg, iterations=2)
    fg &= ~(rim & (r > g+55) & (b > g+35) & (b > 90))
lab, k = ndi.label(ndi.binary_dilation(fg, iterations=7))
groups = []
for i, sl in enumerate(ndi.find_objects(lab)):
    area = int((fg[sl] & (lab[sl] == i+1)).sum())
    if area > 300: groups.append((sl[0].start, sl[0].stop, sl[1].start, sl[1].stop, i+1))
rows = [[], [], [], []]
for gp in groups: rows[min(3, int((gp[0]+gp[1])/2 // 256))].append(gp)
# the two shake frames of the first two rows are joined by the swap arrow: split them at the emptiest column near the middle
for row in rows:
    if len(row) == 6:
        big = max(row, key=lambda t: t[3]-t[2]); y0, y1, x0, x1, lid = big
        cols = ((lab[y0:y1, x0:x1] == lid) & fg[y0:y1, x0:x1]).sum(0); mid = len(cols)//2
        cut = mid - 40 + int(np.argmin(cols[mid-40:mid+40]))
        row.remove(big); row.append((y0, y1, x0, x0+cut, lid)); row.append((y0, y1, x0+cut, x1, lid))
def part(gp):
    y0, y1, x0, x1, lid = gp; m = (lab[y0:y1, x0:x1] == lid) & fg[y0:y1, x0:x1]
    rgba = np.dstack([a[y0:y1, x0:x1], m*255]).astype(np.uint8); I = Image.fromarray(rgba, 'RGBA'); return I.crop(I.getbbox())
def defringe(path):
    """Replace any leftover magenta tinted pixels with the nearest clean colour, and drop tiny loose specks."""
    A = np.array(Image.open(path).convert('RGBA')); rgb = A[..., :3].astype(int); op = A[..., 3] > 0
    bad = op & (rgb[..., 2] > rgb[..., 1]) & (rgb[..., 0] > rgb[..., 1] + 12)
    if bad.any():
        good = op & ~ndi.binary_dilation(bad, iterations=1) & ~bad
        _, (iy, ix) = ndi.distance_transform_edt(~good, return_indices=True)
        A[bad, :3] = A[iy[bad], ix[bad], :3]
    lab2, n2 = ndi.label(A[..., 3] > 0, structure=np.ones((3, 3)))
    if n2 > 1:
        sizes = ndi.sum(A[..., 3] > 0, lab2, range(1, n2+1)); keep = np.isin(lab2, [i+1 for i, v in enumerate(sizes) if v >= 12])
        A[~keep, 3] = 0
    Image.fromarray(A).save(path)
if __name__ == '__main__':
    for pid, row in zip(IDS, rows):
        row.sort(key=lambda t: t[2]); assert len(row) == 7, (pid, len(row))
        P = [part(t) for t in row]
        kk = MATURE_W[pid] / P[4].width
        def sh(I, w, colors=40): return c.shrink(I, max(6, round(w)), colors)
        sh(P[0], P[0].width*kk).save(f'assets/plot/g_{pid}_0.png')            # sprout in the ground
        sh(P[1], P[1].width*kk).save(f'assets/plot/g_{pid}_1.png')            # young plant
        sh(P[3], 47).save(f'assets/seedlings/{pid}.png')                       # potted, grown (the one you can sell)
        M = sh(P[4], P[4].width*kk); M.save(f'assets/seedlings/{pid}_ground.png'); M.save(f'assets/objects/tree_{pid}_0.png')
        sh(P[5], P[5].width*kk).save(f'assets/objects/tree_{pid}_1.png'); sh(P[6], P[6].width*kk).save(f'assets/objects/tree_{pid}_2.png')
        for f in [f'assets/plot/g_{pid}_0.png', f'assets/plot/g_{pid}_1.png', f'assets/seedlings/{pid}.png', f'assets/seedlings/{pid}_ground.png'] + [f'assets/objects/tree_{pid}_{i}.png' for i in range(3)]: defringe(f)
        for f in [f'assets/plot/g_{pid}_0.png', f'assets/plot/g_{pid}_1.png', f'assets/seedlings/{pid}.png', f'assets/seedlings/{pid}_ground.png'] + [f'assets/objects/tree_{pid}_{i}.png' for i in range(3)]: fill_specks.fix(f)
        print(pid, 'mature', M.size)
