"""Converts the mock-up animal cut-outs in tools/critter_source/ into game sprites.
Each cut-out is shrunk (premultiplied BOX), colours are reduced to a small per-sprite palette (k-means in Lab),
stray single pixels are removed. Usage:  python3 tools/convert_critters.py OUTDIR SCALE [name ...]
SCALE multiplies the size of the sprite currently in the game (1.0 = same footprint, 1.5 = finer/larger).
Needs Pillow, numpy, scipy."""
import sys, os
from PIL import Image
import numpy as np

SRC = 'tools/critter_source'
GAME = {'critters': 'duck kahu karearea kereru moko pekapeka pepeketua piwakawaka ruru tui tuna'.split(),
        'pests': 'rat possum wasp magpie rabbit snail'.split()}
FACE = {n: d for d, ns in GAME.items() for n in ns}        # which assets folder a sprite belongs to
KEEP_GREEN = {'kereru', 'tui', 'duck', 'pekapeka_'}                 # sprites whose real colours include green
K = 22                                                       # colours per sprite


def lab(rgb):
    c = rgb / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T / np.array([0.95047, 1, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def kmeans(pts, k, iters=12):
    idx = [0]
    d = ((pts - pts[0]) ** 2).sum(1)
    for _ in range(k - 1):                                   # farthest-point start, deterministic
        i = int(d.argmax()); idx.append(i); d = np.minimum(d, ((pts - pts[i]) ** 2).sum(1))
    cen = pts[idx].copy()
    for _ in range(iters):
        lab_ = ((pts[:, None] - cen[None]) ** 2).sum(-1).argmin(1)
        for j in range(k):
            m = lab_ == j
            if m.any(): cen[j] = pts[m].mean(0)
    return cen


def convert(name, scale, ref_size, src=SRC, all_green=False, k=K, fixed=None, plug=80, outline=True):
    im = Image.open(f'{src}/{name}.png').convert('RGBA')
    tw, th = ref_size
    f = fixed if fixed else scale * (tw * th / (im.width * im.height)) ** 0.5   # same visual area as the current sprite, or a fixed scale
    w, h = max(8, round(im.width * f)), max(8, round(im.height * f))
    a = np.array(im).astype(float)
    al = a[..., 3:4] / 255
    pm = np.dstack([a[..., :3] * al, al * 255]).astype(np.uint8)
    s = np.array(Image.fromarray(pm, 'RGBA').resize((w, h), Image.BOX)).astype(float)
    alpha = s[..., 3] / 255
    rgb = np.where(alpha[..., None] > 0, s[..., :3] / np.maximum(alpha[..., None], 1e-3), 0)
    rgb = np.clip(rgb, 0, 255)                                # edge un-premultiply can overshoot and wrap round to odd colours
    mask = alpha > 0.5
    from scipy import ndimage as ndi
    lb, nl = ndi.label(mask, structure=np.ones((3, 3)))       # drop stray specks left over from the mock-up (glow, halo)
    if nl > 1:
        sz = ndi.sum(mask, lb, range(1, nl + 1))
        mask = np.isin(lb, [i + 1 for i, v in enumerate(sz) if v >= 0.06 * sz.max()])
    L = lab(rgb)
    cen = kmeans(L[mask], k)
    key = ((L[:, :, None] - cen[None, None]) ** 2).sum(-1).argmin(-1)
    # palette colour = mean source colour of the pixels in each cluster
    pal = np.array([rgb[mask & (key == j)].mean(0) if (mask & (key == j)).any() else (0, 0, 0) for j in range(k)])
    H, W = mask.shape
    for _ in range(2):                                       # remove isolated pixels
        for y in range(H):
            for x in range(W):
                if not mask[y, x]: continue
                nb = [key[yy, xx] for yy in range(max(0, y - 1), min(H, y + 2)) for xx in range(max(0, x - 1), min(W, x + 2)) if (yy, xx) != (y, x) and mask[yy, xx]]
                if nb and key[y, x] not in nb:
                    v, c = np.unique(nb, return_counts=True); key[y, x] = v[c.argmax()]
    def is_bad(p):                                           # lime / yellow-green / magenta fringe from the mock-up's grass and dirt
        lime = p[1] > 170 and p[1] > p[2] + 100 and p[1] > p[0] - 10
        green = p[1] > p[0] + 4 and p[1] > p[2] + 30
        magenta = p[0] > p[1] + 30 and p[2] > p[1] + 30
        if all_green: return False                        # weeds: every colour (pink flowers, lime leaves) is real
        return lime or magenta or (green and name not in KEEP_GREEN)
    bad = np.array([is_bad(p) for p in pal])
    badpx = mask & bad[key]
    if badpx.any() and (mask & ~badpx).any():
        _, (iy, ix) = ndi.distance_transform_edt(~(mask & ~badpx), return_indices=True)
        key = np.where(badpx, key[iy, ix], key)
    # plug see-through holes inside the sprite (bits the cut-out step removed by mistake), using the nearest non-outline colour
    counts0 = np.bincount(key[mask], minlength=k)
    ol0 = min([j for j in range(k) if counts0[j] >= 0.01 * mask.sum()], key=lambda j: pal[j] @ np.array([0.3, 0.59, 0.11]))
    holes, nh = ndi.label(~mask)
    for i in range(1, nh + 1):
        hm = holes == i
        if hm.sum() <= plug and not (hm[0].any() or hm[-1].any() or hm[:, 0].any() or hm[:, -1].any()):
            src = mask & (key != ol0)
            _, (iy, ix) = ndi.distance_transform_edt(~src, return_indices=True)
            key = np.where(hm, key[iy, ix], key); mask = mask | hm
    # --- outline clean-up: close 1px notches, then repaint the outer ring in one dark outline colour ---
    cross = np.array([[0, 1, 0], [1, 0, 1], [0, 1, 0]])
    for _ in range(2):
        nbr = ndi.convolve(mask.astype(int), cross, mode='constant')
        notch = ~mask & (nbr >= 3)
        if notch.any():
            _, (iy, ix) = ndi.distance_transform_edt(~mask, return_indices=True)
            key = np.where(notch, key[iy, ix], key); mask = mask | notch
    counts = np.bincount(key[mask], minlength=k)
    lum_p = pal @ np.array([0.3, 0.59, 0.11])
    cand = [j for j in range(k) if counts[j] >= 0.01 * mask.sum()]
    ol = min(cand, key=lambda j: lum_p[j])                   # darkest well-used colour = the outline colour
    ring = mask & ~ndi.binary_erosion(mask, structure=cross.astype(bool) | np.array([[0, 0, 0], [0, 1, 0], [0, 0, 0]], bool), border_value=0)
    if name == 'duck':                                       # leave the pond's soft edge alone
        ring &= ~((pal[key][..., 2] > pal[key][..., 0] + 40) & (pal[key][..., 2] > 150))
    if outline: key = np.where(ring, ol, key)
    out = pal[key].astype(np.uint8)
    return Image.fromarray(np.dstack([out, mask * 255]).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    outdir, scale = sys.argv[1], float(sys.argv[2])
    names = sys.argv[3:] or list(FACE)
    os.makedirs(outdir, exist_ok=True)
    for n in names:
        ref = Image.open(f'assets/{FACE[n]}/{n}.png').size
        img = convert(n, scale, ref)
        img.save(f'{outdir}/{n}.png'); print(n, ref, '->', img.size)
