"""Re-shrink an already cut-out source (RGBA png in tools/*_source/) into its game sprite with the sharper method used for the wetland art:
1. decontaminate the edge: pixels within 2 px of the outline that are paler (halo from a white or blurry background) than the plant colour
   just inside are pulled back to that inner colour,
2. bleed colours outward, resize colour and shape separately (Lanczos), gentle unsharp pass, bigger palette, hard alpha.
The output size is the size of the sprite that is already in assets/, so nothing changes size in the game.
Usage:  python3 tools/resharpen.py OUTDIR  source.png=assets/path/name [source2.png=assets/path/name2 ...]   [--colors N] [--halo]
OUTDIR keeps the assets/ sub folder layout (e.g. OUTDIR/weeds/privet.png). Run from the repo root."""
import sys, os, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

def decontaminate(arr, band=2, margin=28):
    """pull pale edge pixels back to the colour just inside the outline"""
    op = arr[..., 3] > 128
    inner = ndi.binary_erosion(op, iterations=band + 1)
    edge = op & ~ndi.binary_erosion(op, iterations=band)
    if not inner.any() or not edge.any(): return arr
    _, (iy, ix) = ndi.distance_transform_edt(~inner, return_indices=True)
    ref = arr[..., :3][iy, ix].astype(int); cur = arr[..., :3].astype(int)
    lum = lambda c: c[..., 0] * .3 + c[..., 1] * .59 + c[..., 2] * .11
    pale = edge & (lum(cur) > lum(ref) + margin)
    out = arr.copy(); out[pale, :3] = ref[pale]; return out

def fill_source_holes(a):
    """Some sources have see-through spots inside the picture (soft cut-out edges, specks). The old pipeline filled every enclosed hole, so do the same:
    anything fully surrounded by the plant becomes opaque, coloured from the nearest solid pixel."""
    op = a[..., 3] > 0; holes = ndi.binary_fill_holes(op) & ~op
    if holes.any():
        _, (iy, ix) = ndi.distance_transform_edt(~op, return_indices=True)
        a = a.copy(); a[holes, :3] = a[..., :3][iy, ix][holes]; a[holes, 3] = 255
    return a

def fill_small_holes(S, maxpx=300):
    """tidy up enclosed gaps that appear when a big image is shrunk"""
    arr = np.array(S); op = arr[..., 3] > 0; h = ndi.binary_fill_holes(op) & ~op
    l, k = ndi.label(h)
    if k:
        keep = np.isin(l, [i + 1 for i in range(k) if (l == i + 1).sum() <= maxpx])
        _, (iy, ix) = ndi.distance_transform_edt(~op, return_indices=True)
        arr[keep, :3] = arr[..., :3][iy, ix][keep]; arr[keep, 3] = 255
    return Image.fromarray(arr, 'RGBA')

def sh(I, w, colors=64, h=None):
    h = h or max(1, round(I.height * w / I.width)); arr = np.array(I); op = arr[..., 3] > 0
    _, (iy, ix) = ndi.distance_transform_edt(~op, return_indices=True); rgb = arr[..., :3][iy, ix]
    col = Image.fromarray(rgb, 'RGB').resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=0.9, percent=60, threshold=3))
    al = Image.fromarray((op * 255).astype(np.uint8), 'L').resize((w, h), Image.LANCZOS)
    q = col.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    return Image.fromarray(np.dstack([np.array(q), np.where(np.array(al) >= 118, 255, 0).astype(np.uint8)]), 'RGBA')

def run(out_dir, pairs, colors=64, halo=True):
    for src, dst in pairs:
        old = Image.open(dst + '.png'); I = Image.open(src).convert('RGBA'); I = I.crop(I.getbbox())
        a = np.array(I)
        a = fill_source_holes(a)
        if halo: a = decontaminate(a)
        S = fill_small_holes(sh(Image.fromarray(a, 'RGBA'), old.width, colors, old.height))
        rel = dst.split('assets/', 1)[1]; os.makedirs(os.path.dirname(f'{out_dir}/{rel}.png'), exist_ok=True); S.save(f'{out_dir}/{rel}.png')

if __name__ == '__main__':
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    colors = int(sys.argv[sys.argv.index('--colors') + 1]) if '--colors' in sys.argv else 64
    if '--colors' in sys.argv: args.remove(str(colors))
    out = args[0]; pairs = [tuple(p.split('=')) for p in args[1:]]
    run(out, pairs, colors, '--nohalo' not in sys.argv)
