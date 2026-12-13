#!/usr/bin/env python3
"""Turn illustrations into game sprites. Needs Pillow, numpy and opencv.

  sprite.py cutout IN --out cut.png      remove the background, writes cut_check.png too
  sprite.py convert cut.png... --out DIR  shared palette, shrink, outline, polish
"""
import argparse, pathlib
import numpy as np, cv2
from PIL import Image

CROSS = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))
# accent name: (hue low, hue high, min saturation, min value, max value) in OpenCV HSV
ACCENTS = {"cream": (19, 34, 40, 170, 255), "orange": (5, 18, 185, 130, 255),
           "red": (170, 6, 150, 60, 255), "purple": (120, 169, 30, 25, 180),
           "blue": (95, 119, 90, 60, 255)}

def load(path):
    return np.array(Image.open(path).convert("RGBA"))

def rect(mask, spec, value):
    x, y, w, h = map(int, spec.split(","))
    mask[y:y+h, x:x+w] = value

def cutout(args):
    im = load(args.input); rgb = im[..., :3].copy(); h, w = rgb.shape[:2]
    method = args.method
    if method == "auto":
        method = "alpha" if (im[..., 3] < 250).mean() > .05 else "flood"
    if args.mask:                                    # hand-made mask wins: white = keep
        fg = np.array(Image.open(args.mask).convert("L").resize((w, h))) > 127
    elif method == "alpha":
        fg = im[..., 3] > 200
    elif method == "flood":                          # background = border colour
        border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
        bg_colour = np.median(border, axis=0)
        near = (np.abs(rgb - bg_colour).max(axis=2) <= args.tolerance).astype(np.uint8)
        _, lab = cv2.connectedComponents(near, connectivity=4)
        edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
        bg = np.isin(lab, edge) & (near > 0)
        if args.holes:                               # also clear enclosed gaps
            bg = near > 0
        fg = ~bg
    else:                                            # grabcut, for busy photo backgrounds
        if not args.box:
            raise SystemExit("grabcut needs --box x,y,w,h around the subject")
        m = np.zeros((h, w), np.uint8)
        gc_box = tuple(map(int, args.box.split(",")))
        models = np.zeros((1, 65)), np.zeros((1, 65))
        bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
        cv2.grabCut(bgr, m, gc_box, *models, 5, cv2.GC_INIT_WITH_RECT)
        if args.keep or args.remove:                 # hints, then refine
            for spec in args.keep: rect(m, spec, cv2.GC_FGD)
            for spec in args.remove: rect(m, spec, cv2.GC_BGD)
            cv2.grabCut(bgr, m, None, *models, 5, cv2.GC_INIT_WITH_MASK)
        fg = (m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)
    fg = fg.astype(np.uint8)
    for spec in args.keep: rect(fg, spec, 1)         # manual edits always apply last
    for spec in args.remove: rect(fg, spec, 0)
    if args.shrink:
        fg = cv2.erode(fg, np.ones((3, 3), np.uint8), iterations=args.shrink)
    if args.min_area:                                # drop stray islands
        _, lab, stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
        fg &= (stats[lab, cv2.CC_STAT_AREA] >= args.min_area).astype(np.uint8)
    out = pathlib.Path(args.out); out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.dstack([rgb, fg * 255])).save(out)
    check = rgb.copy(); check[fg == 0] = (255, 0, 255)
    Image.fromarray(check).save(out.with_name(out.stem + "_check.png"))
    print(f"{method}: kept {fg.mean():.0%} of the image. Look at {out.stem}_check.png")

def accent_mask(names, hsv):
    h, s, v = cv2.split(hsv); out = np.zeros(h.shape, bool)
    for name in names:
        lo, hi, smin, vmin, vmax = ACCENTS[name]
        hue = (h >= lo) & (h <= hi) if lo <= hi else (h >= lo) | (h <= hi)
        out |= hue & (s >= smin) & (v >= vmin) & (v <= vmax)
    _, lab, stats, _ = cv2.connectedComponentsWithStats(out.astype(np.uint8), connectivity=8)
    return out & (stats[lab, cv2.CC_STAT_AREA] >= 4)

def blend(rgb, mask, colour, amount):
    amount = np.broadcast_to(amount, mask.shape)[..., None]
    rgb[mask] = (rgb + (np.array(colour) - rgb) * amount)[mask]

def polish(sprite, accents):
    """Foliage pass: canopy light from the top left, front-leaf edges, popped accents."""
    solid = sprite[..., 3] > 0
    hsv = cv2.cvtColor(sprite[..., :3], cv2.COLOR_RGB2HSV)
    rgb = sprite[..., :3].astype(np.float32)
    pop = accent_mask(accents, hsv) & solid
    leaf = solid & (hsv[..., 0] >= 26) & (hsv[..., 0] <= 90) & (hsv[..., 2] > 45) & ~pop
    if leaf.sum() > 50:
        ys, xs = np.nonzero(leaf); yy, xx = np.indices(leaf.shape)
        light = np.clip(-.45 * (xx - xs.mean()) / (np.ptp(xs) / 2 + 1)
                        - .75 * (yy - ys.mean()) / (np.ptp(ys) / 2 + 1), -1, 1)
        blend(rgb, leaf & (light > 0), (235, 240, 110), light * .32)
        blend(rgb, leaf & (light < 0), (12, 40, 52), -light * .45)
        lum = cv2.cvtColor(sprite[..., :3], cv2.COLOR_RGB2GRAY).astype(int)
        front = leaf & (lum > np.percentile(lum[leaf], 55))
        edge = (front & (lum - np.roll(lum, 1, axis=0) > 28)).astype(np.uint8)
        _, lab, stats, _ = cv2.connectedComponentsWithStats(edge, connectivity=8)
        blend(rgb, (edge > 0) & (stats[lab, cv2.CC_STAT_AREA] >= 3), (225, 238, 140), .45)
    if pop.any():
        rgb[pop] = np.clip(rgb[pop] * 1.18, 0, 255)
        rim = (cv2.dilate(pop.astype(np.uint8), CROSS) > 0) & solid & ~pop
        blend(rgb, rim, (20, 12, 24), .6)
    return np.dstack([rgb.astype(np.uint8), sprite[..., 3]])

def shared_palette(images, colours):
    """Cluster distinct colours, not raw pixels, so small accents keep a slot."""
    pix = np.concatenate([im[..., :3][im[..., 3] > 200] for im in images])
    uniq, counts = np.unique(pix >> 3, axis=0, return_counts=True)
    seeds = (uniq[counts > min(12, np.median(counts))] * 8 + 4).astype(np.float32)
    cv2.setRNGSeed(1)
    _, _, pal = cv2.kmeans(seeds, min(colours, len(seeds)), None,
                           (cv2.TERM_CRITERIA_MAX_ITER, 30, .5), 4, cv2.KMEANS_PP_CENTERS)
    return pal

def shrink(im, pal, size, scale=None, head_anchor=False):
    ys, xs = np.nonzero(im[..., 3] > 200)
    top_x = xs[ys < ys.min() + max(1, (ys.max() - ys.min()) // 4)].mean() - xs.min()   # where the head is, from the left edge
    im = im[ys.min():ys.max()+1, xs.min():xs.max()+1]
    idx = np.concatenate([((c[:, None].astype(np.float32) - pal[None]) ** 2).sum(axis=2).argmin(axis=1)
                          for c in np.array_split(im[..., :3].reshape(-1, 3), 40)])
    idx = idx.reshape(im.shape[:2]); idx[im[..., 3] <= 200] = -1
    scale = scale or (size - 2) / max(idx.shape)
    nh, nw = max(1, round(idx.shape[0] * scale)), max(1, round(idx.shape[1] * scale))
    votes = np.stack([cv2.resize((idx == i).astype(np.float32), (nw, nh), interpolation=cv2.INTER_AREA)
                      for i in range(len(pal))])
    solid = votes.sum(axis=0) > .45
    out = np.zeros((size, size, 4), np.uint8)
    left = (size - nw) // 2
    if head_anchor:                                   # animation frames: line the head up so the body does not wobble
        left = int(round(size // 2 - top_x * scale)); left = max(0, min(size - nw, left))
    view = out[size-1-nh:size-1, left:left+nw]
    colour = pal.astype(np.uint8)[votes.argmax(axis=0)]
    view[solid] = np.dstack([colour, np.full((nh, nw), 255, np.uint8)])[solid]
    return out

def outline(sprite):
    a = sprite[..., 3] > 0
    ring = (cv2.dilate(a.astype(np.uint8), CROSS) > 0) & ~a
    near = cv2.dilate(sprite[..., :3], np.ones((3, 3), np.uint8))
    sprite[ring, :3] = (near[ring] * .3).astype(np.uint8); sprite[ring, 3] = 255
    return sprite

def cuts(filled, parts):
    """Split points for a sheet: the emptiest line near each even division."""
    n = len(filled); points = [0]
    for i in range(1, parts):
        mid, reach = i * n // parts, n // (parts * 5)
        window = np.arange(mid - reach, mid + reach)
        empty = window[filled[window] == filled[window].min()]
        points.append(int(empty[np.abs(empty - mid).argmin()]))
    return points + [n]

def figures(im, min_share=.002):
    """Cut a sheet into its figures: connected blobs of the alpha channel, in reading order (rows, then left to right)."""
    solid = (im[..., 3] > 200).astype(np.uint8)
    grown = cv2.dilate(solid, np.ones((13, 13), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(grown)
    boxes = [tuple(stats[i][:4]) for i in range(1, n) if solid[lab == i].sum() > min_share * solid.size]
    boxes.sort(key=lambda b: b[1] + b[3] / 2)
    rows, row = [], []
    for b in boxes:                                    # a new row starts when the next figure is clearly lower
        if row and b[1] + b[3] / 2 > np.mean([r[1] + r[3] / 2 for r in row]) + max(r[3] for r in row) / 2: rows.append(row); row = []
        row.append(b)
    if row: rows.append(row)
    return [b for r in rows for b in sorted(r)]

def convert(args):
    paths, images = [], []
    auto = args.grid.lower() == "auto"
    rows, cols = (1, 1) if auto else map(int, args.grid.lower().split("x"))
    for p in args.inputs:                            # split sheets into cells
        im = load(p); solid = im[..., 3] > 200
        if auto:                                     # find each figure and number them in reading order
            for k, (x, y, w, h) in enumerate(figures(im)):
                paths.append(f"{pathlib.Path(p).stem}_{k+1:02d}"); images.append(im[y:y+h, x:x+w])
            continue
        ys = cuts(solid.sum(axis=1), rows)
        for r in range(rows):
            xs = cuts(solid[ys[r]:ys[r+1]].sum(axis=0), cols)
            for c in range(cols):
                cell = im[ys[r]:ys[r+1], xs[c]:xs[c+1]]
                if (cell[..., 3] > 200).any():
                    tag = "" if rows * cols == 1 else f"_{r+1}{c+1}"
                    paths.append(pathlib.Path(p).stem + tag); images.append(cell)
    shared = None
    if args.uniform:                                 # animation frames: one scale for all, so the character never changes size
        biggest = max(max(np.ptp(np.nonzero(i[..., 3] > 200)[0]) + 1, np.ptp(np.nonzero(i[..., 3] > 200)[1]) + 1) for i in images)
        shared = (args.size - 2) / biggest
    pal = shared_palette(images, args.colours)
    out = pathlib.Path(args.out); out.mkdir(parents=True, exist_ok=True)
    sprites = []
    for name, im in zip(paths, images):
        s = outline(shrink(im, pal, args.size, shared, args.uniform))
        if args.polish:
            s = polish(s, [a for a in args.accents.split(",") if a])
        Image.fromarray(s).save(out / f"{name}_{args.size}px.png"); sprites.append(Image.fromarray(s))
    big = 512
    sheet = Image.new("RGB", (big * min(2, len(sprites)), big * ((len(sprites) + 1) // 2)), "#8fb8c8")
    for n, s in enumerate(sprites):
        s = s.resize((args.size * (big // args.size),) * 2, Image.NEAREST)
        sheet.paste(s, ((n % 2) * big, (n // 2) * big), s)
    sheet.save(out / f"preview_{args.size}px.png")
    print(f"{len(sprites)} sprites in {out}")

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(required=True)
    c = sub.add_parser("cutout"); c.set_defaults(fn=cutout)
    c.add_argument("input"); c.add_argument("--out", required=True)
    c.add_argument("--method", choices=["auto", "alpha", "flood", "grabcut"], default="auto")
    c.add_argument("--tolerance", type=int, default=24)
    c.add_argument("--holes", action="store_true")
    c.add_argument("--box"); c.add_argument("--mask")
    c.add_argument("--keep", action="append", default=[], metavar="X,Y,W,H")
    c.add_argument("--remove", action="append", default=[], metavar="X,Y,W,H")
    c.add_argument("--shrink", type=int, default=1)
    c.add_argument("--min-area", type=int, default=60)
    v = sub.add_parser("convert"); v.set_defaults(fn=convert)
    v.add_argument("inputs", nargs="+"); v.add_argument("--out", required=True)
    v.add_argument("--size", type=int, default=128)
    v.add_argument("--colours", type=int, default=48)
    v.add_argument("--grid", default="1x1", help="rows x cols of a sprite sheet, or auto to find each figure")
    v.add_argument("--uniform", action="store_true", help="animation frames: one shared scale, head lined up, feet on the bottom")
    v.add_argument("--polish", action="store_true", help="foliage lighting pass")
    v.add_argument("--accents", default="", help=",".join(ACCENTS))
    args = ap.parse_args(); args.fn(args)

if __name__ == "__main__":
    main()
