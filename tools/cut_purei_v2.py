"""Cut the second pūrei mock-up (top row of Elliot's second wetland sheet, magenta background). Run from the repo root."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, 'tools')
import cut_partA_sheet as c, fill_specks
im = Image.open(sys.argv[1] if len(sys.argv) > 1 else 'tools/partA_source/purei_v3.webp').convert('RGB'); a = np.array(im).astype(int); print(im.size)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
fg = ~((np.abs(r-255) < 95) & (g < 120) & (np.abs(b-255) < 95))
fg[:, :165] = False; fg[165:, :] = False                   # the label and only the top row
fg &= ~((b > g + 25) & (r > g + 25))      # gaps between the fine blades that are still showing magenta are see-through
# this version has a black outline, so only strongly magenta pixels at the edge are fringe
for _ in range(2):
    rim = fg & ~ndi.binary_erosion(fg, iterations=2); fg &= ~(rim & (r > g+60) & (b > g+40) & (b > 110))
lab, k = ndi.label(ndi.binary_dilation(fg, iterations=7))
parts = []
for i, sl in enumerate(ndi.find_objects(lab)):
    m = (lab[sl] == i+1) & fg[sl]
    if m.sum() < 120: continue
    I = Image.fromarray(np.dstack([a[sl], m*255]).astype(np.uint8), 'RGBA'); parts.append((sl[1].start, I.crop(I.getbbox())))
parts.sort(key=lambda t: t[0]); P = [t[1] for t in parts]
def defringe(path):
    """Pink or pale pixels on the very edge become the dark outline colour, so the outline stays crisp. The inside is left alone."""
    A = np.array(Image.open(path).convert('RGBA')); rgb = A[..., :3].astype(int); op = A[..., 3] > 0
    rim = op & ~ndi.binary_erosion(op, iterations=1)
    bad = rim & (((rgb[..., 2] > rgb[..., 1] - 5) & (rgb[..., 0] > rgb[..., 1] + 8)) | (rgb.mean(2) > 175))
    A[bad, :3] = (30, 18, 14)
    rgb2 = A[..., :3].astype(int); A[(A[..., 3] > 0) & (rgb2[..., 2] > rgb2[..., 1] + 2) & (rgb2[..., 0] > rgb2[..., 1] + 12), 3] = 0   # any magenta tinted pixel is removed, it was never part of the plant
    lab2, n2 = ndi.label(A[..., 3] > 0, structure=np.ones((3, 3)))
    if n2 > 1:
        sizes = ndi.sum(A[..., 3] > 0, lab2, range(1, n2+1)); A[~np.isin(lab2, [i+1 for i, v in enumerate(sizes) if v >= 8]), 3] = 0
    Image.fromarray(A).save(path)
if __name__ == '__main__':
    assert len(P) == 7, [p.size for p in P]
    kk = 96 / np.mean([P[4].width, P[5].width, P[6].width])   # scale so the three mature poses average 96 px wide
    from PIL import ImageFilter
    def sh(I, w, colors=64):
        """a sharper shrink than the shared one: bleed the edge colours outward so nothing dark or pink creeps in, resize colour and shape separately, a gentle unsharp pass, and a bigger palette"""
        w = max(6, round(w)); h = max(1, round(I.height * w / I.width)); arr = np.array(I); op = arr[..., 3] > 0
        _, (iy, ix) = ndi.distance_transform_edt(~op, return_indices=True); rgb = arr[..., :3][iy, ix]
        col = Image.fromarray(rgb, 'RGB').resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=0.9, percent=90, threshold=3))
        al = Image.fromarray((op * 255).astype(np.uint8), 'L').resize((w, h), Image.LANCZOS)
        q = col.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
        return Image.fromarray(np.dstack([np.array(q), np.where(np.array(al) >= 118, 255, 0).astype(np.uint8)]), 'RGBA')
    out = {'plot/g_purei_0': sh(P[0], P[0].width*kk), 'plot/g_purei_1': sh(P[1], P[1].width*kk), 'seedlings/purei': sh(P[3], 47),
           'seedlings/purei_ground': sh(P[4], P[4].width*kk), 'objects/tree_purei_0': sh(P[4], P[4].width*kk), 'objects/tree_purei_1': sh(P[5], P[5].width*kk), 'objects/tree_purei_2': sh(P[6], P[6].width*kk)}
    for name, S in out.items():
        S.save(f'assets/{name}.png'); defringe(f'assets/{name}.png'); fill_specks.fix(f'assets/{name}.png'); print(name, S.size)
