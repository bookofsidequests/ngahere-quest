"""Draws the high-detail battle portrait of the Rat King: assets/bosses/rat_king_battle.png (120x136).
Same palette family, 1px dark outline and top-left light as the rest of the pack, at twice the detail of the
in-world sprite. Parts are painted back to front; each part gets its own outline so overlaps read clearly.
Run from the repo root:  python3 tools/make_rat_king.py   (needs Pillow and numpy)"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 120, 136
OUT = (0x2a, 0x1c, 0x24, 255)


def hx(s):
    return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


# ramps run dark to light
FUR = [hx(c) for c in ('#3f261f', '#623a2a', '#855238', '#a8704a', '#c8956a')]
CREAM = [hx(c) for c in ('#9a8660', '#b8a27c', '#dcc8a0', '#ffdcb8')]
PINK = [hx(c) for c in ('#a84860', '#c8607a', '#f6a0b4', '#ffd0dc')]
CAPE = [hx(c) for c in ('#5e1c22', '#7a2428', '#9c3030', '#d8503c', '#f27a5c')]
GOLD = [hx(c) for c in ('#a8741c', '#e0a828', '#ffd84a', '#fff0a0')]
FLUFF = [hx(c) for c in ('#b4b4c4', '#d4d4de', '#f4f0e8', '#ffffff')]
CHEESE = [hx(c) for c in ('#c28a10', '#e0a828', '#ffd84a', '#fff0a0')]
BAND = [hx(c) for c in ('#b8b8c6', '#e0dccf', '#ffffff')]
LIGHT = np.array([-0.55, -0.62, 0.56]); LIGHT /= np.linalg.norm(LIGHT)
BAYER = np.array([[0, 2], [3, 1]]) / 4.0 - 0.375

canvas = np.zeros((H, W, 4), np.uint8)
rng = np.random.default_rng(5)
noise = rng.random((H, W))


def mask(fn):
    im = Image.new('L', (W, H), 0)
    fn(ImageDraw.Draw(im))
    return np.array(im) > 127


def dilate(m):
    o = m.copy()
    o[1:, :] |= m[:-1, :]; o[:-1, :] |= m[1:, :]; o[:, 1:] |= m[:, :-1]; o[:, :-1] |= m[:, 1:]
    return o


def paint(m, ramp, r=5, outline=True, tex=0.0, bias=0.0, strength=5.0):
    """Shade a mask as a rounded form lit from the top left, quantised to the ramp with a light dither."""
    if outline:
        canvas[dilate(m) & ~m] = OUT
    soft = np.array(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))) / 255.0
    gy, gx = np.gradient(soft)
    n = np.dstack([-gx * strength * r / 3, -gy * strength * r / 3, np.ones_like(soft)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    dot = (n * LIGHT).sum(axis=2)
    t = np.clip((dot - 0.2) / 0.75 + bias, 0, 1)
    yy, xx = np.mgrid[0:H, 0:W]
    t = np.clip(t + BAYER[yy % 2, xx % 2] * 0.28, 0, 0.999)
    band = (t * len(ramp)).astype(int)
    if tex:
        shift = np.where(noise < tex, -1, np.where(noise > 1 - tex, 1, 0))
        band = np.clip(band + shift, 0, len(ramp) - 1)
    for y, x in zip(*np.nonzero(m)):
        canvas[y, x] = ramp[band[y, x]]


def line(x0, y0, x1, y1, col, thick=1):
    d = np.hypot(x1 - x0, y1 - y0); n = int(d * 2) + 1
    for i in range(n + 1):
        x = int(round(x0 + (x1 - x0) * i / n)); y = int(round(y0 + (y1 - y0) * i / n))
        for j in range(thick):
            if 0 <= x < W and 0 <= y + j < H:
                canvas[y + j, x] = col


def dot(x, y, col):
    if 0 <= x < W and 0 <= y < H:
        canvas[y, x] = col


# ------------------------------------------------------------------ back layers
# bandaged tail stub peeking out at the bottom right (he lost most of it to a trap)
tail = mask(lambda d: d.polygon([(94, 106), (108, 112), (113, 127), (97, 131)], fill=255))
paint(tail, FUR, r=3, tex=0.08)
stripe = mask(lambda d: (d.polygon([(98, 104), (111, 110), (110, 116), (97, 111)], fill=255), d.polygon([(100, 118), (113, 122), (112, 128), (99, 124)], fill=255)))
paint(stripe & tail, BAND, r=2, outline=False)
for (x, y) in ((101, 108), (107, 111), (104, 122), (109, 124)):
    dot(x, y, hx('#c8607a'))                          # a hint of red where it was patched
tip = mask(lambda d: d.ellipse([105, 104, 114, 112], fill=255))
paint(tip, PINK, r=2)

# cape, seen behind and around him
cape_back = mask(lambda d: d.ellipse([10, 50, 110, 128], fill=255))
paint(cape_back, CAPE, r=7, tex=0.05, bias=-0.05)

# big round rat ears
for cx in (36, 84):
    ear = mask(lambda d, cx=cx: d.ellipse([cx - 16, 4, cx + 16, 38], fill=255))
    paint(ear, FUR, r=5, tex=0.06)
    inner = mask(lambda d, cx=cx: d.ellipse([cx - 10, 10, cx + 10, 33], fill=255))
    paint(inner, PINK, r=4, outline=False)
    for k in range(3):                                # a few ear hairs
        dot(cx - 4 + k * 4, 14 + k % 2, PINK[1])

# ------------------------------------------------------------------ body
body = mask(lambda d: d.ellipse([20, 58, 100, 128], fill=255))
paint(body, FUR, r=9, tex=0.09)
belly = mask(lambda d: d.ellipse([38, 76, 82, 126], fill=255))
paint(belly, CREAM, r=8, outline=False, tex=0.04, bias=0.05)
for (x, y) in ((50, 98), (60, 104), (70, 96), (55, 112), (66, 114), (60, 90)):  # belly fur flecks
    dot(x, y, CREAM[1]); dot(x + 1, y, CREAM[1])

# feet
for cx in (46, 74):
    foot = mask(lambda d, cx=cx: d.ellipse([cx - 13, 121, cx + 13, 133], fill=255))
    paint(foot, PINK, r=3)
    for k in (-6, 0, 6):
        line(cx + k, 128, cx + k, 131, PINK[1])      # toes

# arms and hands
arm_l = mask(lambda d: d.ellipse([10, 68, 36, 116], fill=255))
paint(arm_l, FUR, r=5, tex=0.08)
arm_r = mask(lambda d: d.ellipse([84, 68, 110, 116], fill=255))
paint(arm_r, FUR, r=5, tex=0.08)
hand_r = mask(lambda d: d.ellipse([88, 100, 108, 118], fill=255))
paint(hand_r, PINK, r=3)
for k in (92, 97, 102):
    line(k, 112, k, 115, PINK[1])
# cheese wedge in the left hand
cheese = mask(lambda d: d.polygon([(3, 113), (19, 100), (29, 115), (25, 122), (6, 122)], fill=255))
paint(cheese, CHEESE, r=3)
for (x, y, rr) in ((13, 111, 2), (20, 114, 2), (10, 117, 1)):
    hole = mask(lambda d, x=x, y=y, rr=rr: d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=255))
    canvas[hole & cheese] = CHEESE[0]
hand_l = mask(lambda d: d.ellipse([12, 104, 30, 120], fill=255))
paint(hand_l, PINK, r=3)
line(19, 107, 19, 110, PINK[1]); line(23, 108, 23, 111, PINK[1])   # fingers over the cheese

# ------------------------------------------------------------------ cape front: collar, fur trim, clasp
collar = mask(lambda d: d.ellipse([22, 60, 98, 96], fill=255))
paint(collar, CAPE, r=6, tex=0.04)
trim = mask(lambda d: d.ellipse([20, 70, 100, 98], fill=255)) & ~mask(lambda d: d.ellipse([20, 62, 100, 85], fill=255))
paint(trim, FLUFF, r=3)
for x in range(26, 96, 9):                              # ermine tails
    y = int(round(76 + 14 * (1 - ((x - 60) / 40.0) ** 2) ** 0.5 * 0.9)) + 2
    dot(x, y, OUT); dot(x, y + 1, OUT); dot(x + 1, y + 1, OUT)
clasp = mask(lambda d: d.ellipse([53, 72, 67, 84], fill=255))
paint(clasp, GOLD, r=2)
dot(60, 78, hx('#d8503c')); dot(59, 77, hx('#ffffff'))

# ------------------------------------------------------------------ head
head = mask(lambda d: d.ellipse([28, 16, 92, 62], fill=255))
paint(head, FUR, r=9, tex=0.08)
for (x, y) in ((33, 46), (36, 50), (84, 46), (81, 50), (31, 41), (89, 41)):      # cheek fluff
    dot(x, y, FUR[3]); dot(x + 1, y + 1, FUR[3])
muzzle = mask(lambda d: d.polygon([(60, 67), (45, 56), (43, 47), (51, 38), (69, 38), (77, 47), (75, 56)], fill=255))
paint(muzzle, CREAM, r=6, bias=0.05)
nose = mask(lambda d: d.ellipse([54, 40, 66, 49], fill=255))
paint(nose, PINK, r=2)
dot(57, 42, hx('#ffffff')); dot(58, 42, hx('#ffffff'))
for (x, y) in ((52, 53), (54, 56), (66, 56), (68, 53), (56, 52), (64, 52)):      # whisker dots
    dot(x, y, CREAM[0])
# a wide smug smile with cheek creases, and two buck teeth hanging just below it
line(47, 52, 51, 57, OUT); line(51, 57, 56, 60, OUT); line(56, 60, 64, 60, OUT); line(64, 60, 69, 57, OUT); line(69, 57, 73, 52, OUT)
dot(46, 51, OUT); dot(74, 51, OUT)
line(60, 49, 60, 57, CREAM[0])
for x0 in (56, 61):
    tooth = mask(lambda d, x0=x0: d.rectangle([x0, 60, x0 + 3, 66], fill=255))
    paint(tooth, FLUFF, r=1)
# whiskers
WH = hx('#f4f0e8')
for (y0, y1) in ((49, 38), (53, 51), (57, 62)):
    line(46, y0, 12, y1, WH); line(74, y0, 108, y1, WH)
# friendly, smug eyes: small and beady with a bright shine, a light lid shadow, one brow arched
for cx, raised in ((47, 0), (73, 1)):
    eye = mask(lambda d, cx=cx: d.ellipse([cx - 4, 29, cx + 4, 39], fill=255))
    paint(eye, [hx('#241e30'), hx('#241e30'), hx('#3f261f')], r=2, outline=False)
    for (dx, dy) in ((-2, 31), (-1, 31), (-2, 32)):
        dot(cx + dx, dy, hx('#ffffff'))
    dot(cx + 1, 36, hx('#8a7aa0'))
    line(cx - 5, 29, cx + 5, 29, FUR[0], 1)                     # soft lid shadow
    if raised:                                                  # the smug arched brow
        line(cx - 6, 24, cx - 1, 20, FUR[0], 2); line(cx - 1, 20, cx + 6, 23, FUR[0], 2)
    else:
        line(cx - 6, 25, cx + 5, 24, FUR[0], 2)
# ------------------------------------------------------------------ crown
crown = mask(lambda d: d.polygon([(47, 22), (47, 11), (53, 16), (60, 7), (67, 16), (73, 11), (73, 22)], fill=255))
paint(crown, GOLD, r=3, bias=0.05)
band = mask(lambda d: d.rectangle([47, 19, 73, 22], fill=255))
paint(band, GOLD, r=1, outline=False, bias=-0.1)
dot(53, 20, hx('#6cc0f0')); dot(60, 20, hx('#d8503c')); dot(67, 20, hx('#6cc0f0'))
dot(60, 9, hx('#ffffff')); dot(48, 13, hx('#ffffff'))

# make sure every pixel is fully opaque or fully clear (binary alpha like the rest of the pack)
canvas[:, :, 3] = np.where(canvas[:, :, 3] > 127, 255, 0)
Image.fromarray(canvas, 'RGBA').save('assets/bosses/rat_king_battle.png')
im = Image.fromarray(canvas, 'RGBA')
im.crop((0, 0, 120, 88)).save('assets/bosses/rat_king_portrait.png')   # head, crown and collar for dialogue boxes
print('saved assets/bosses/rat_king_battle.png and rat_king_portrait.png', canvas.shape[1], 'x', canvas.shape[0])
