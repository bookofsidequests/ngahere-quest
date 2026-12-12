"""NOTE: crack willow and blackberry are now cut by tools/cut_wetland_weeds_v2.py (colour to alpha, sharper). This script still builds the pole snips icon.
Cut Elliot's pole snips, crack willow and blackberry sheet (magenta background). Run from the repo root."""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, 'tools')
import cut_partA_sheet as c, fill_specks
im = Image.open('tools/weed_source/wetland_weeds_tool.webp').convert('RGB'); a = np.array(im).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
fg = ~((np.abs(r-255) < 95) & (g < 120) & (np.abs(b-255) < 95))
for _ in range(3):
    rim = fg & ~ndi.binary_erosion(fg, iterations=2); fg &= ~(rim & (r > g+55) & (b > g+35) & (b > 90))
lab, k = ndi.label(ndi.binary_dilation(fg, iterations=6))
parts = {}
for i, sl in enumerate(ndi.find_objects(lab)):
    m = (lab[sl] == i+1) & fg[sl]
    if m.sum() < 400: continue
    cy, cx = (sl[0].start+sl[0].stop)/2, (sl[1].start+sl[1].stop)/2
    name = None
    if cy < 520: name = 'snips_small' if cx < 220 else ('snips_big' if cx < 480 else ('willow_small' if cx < 760 else 'willow_big'))
    else: name = 'bb_small' if cx < 500 else 'bb_big'
    I = Image.fromarray(np.dstack([a[sl], m*255]).astype(np.uint8), 'RGBA'); parts[name] = I.crop(I.getbbox())
def defringe(path):
    A = np.array(Image.open(path).convert('RGBA')); rgb = A[..., :3].astype(int); op = A[..., 3] > 0
    rim = op & ~ndi.binary_erosion(op, iterations=2)   # only the outline: the purple berries inside must stay purple
    bad = rim & (rgb[..., 2] > rgb[..., 1]) & (rgb[..., 0] > rgb[..., 1] + 12)
    if bad.any():
        good = op & ~ndi.binary_dilation(bad, iterations=1) & ~bad
        _, (iy, ix) = ndi.distance_transform_edt(~good, return_indices=True); A[bad, :3] = A[iy[bad], ix[bad], :3]
    Image.fromarray(A).save(path)
if __name__ == '__main__':
    assert len(parts) == 6, sorted(parts)
    # tool icon: the big snips fitted into the 36 px square the other tool icons use
    S = parts['snips_big']; h = 36; w = max(6, round(S.width * h / S.height)); T = c.shrink(S, w, 28)
    can = Image.new('RGBA', (36, 36), (0, 0, 0, 0)); can.paste(T, ((36 - T.width) // 2, (36 - T.height) // 2), T); can.save('assets/ui/tool_pole_snips.png')
    for name, out, w in [('willow_big', 'crack_willow', 104), ('willow_small', 'crack_willow_small', 40), ('bb_big', 'blackberry', 100), ('bb_small', 'blackberry_small', 40)]:
        c.shrink(parts[name], w, 72).save(f'assets/weeds/{out}.png'); defringe(f'assets/weeds/{out}.png'); fill_specks.fix(f'assets/weeds/{out}.png')
    defringe('assets/ui/tool_pole_snips.png')
    for f in ['weeds/crack_willow', 'weeds/crack_willow_small', 'weeds/blackberry', 'weeds/blackberry_small', 'ui/tool_pole_snips']: print(f, Image.open(f'assets/{f}.png').size)
