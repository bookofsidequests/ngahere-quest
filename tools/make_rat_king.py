"""Draws the high-detail battle portrait of the Rat King: assets/bosses/rat_king_battle.png (132x136).
Same palette family, 1px dark outline and top-left light as the rest of the pack, at twice the detail of the
in-world sprite. Parts are painted back to front; each part gets its own outline so overlaps read clearly.
Run from the repo root:  python3 tools/make_rat_king.py   (needs Pillow and numpy)"""
import math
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


def rot_ellipse(cx, cy, rx, ry, deg):
    im = Image.new('L', (W, H), 0)
    ImageDraw.Draw(im).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
    return np.array(im.rotate(deg, center=(cx, cy), resample=Image.NEAREST)) > 127


def capsule(x0, y0, x1, y1, r):
    def f(d):
        d.line([(x0, y0), (x1, y1)], fill=255, width=2 * r + 1)
        d.ellipse([x0 - r, y0 - r, x0 + r, y0 + r], fill=255)
        d.ellipse([x1 - r, y1 - r, x1 + r, y1 + r], fill=255)
    return mask(f)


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
# cape, seen behind and around him
cape_back = mask(lambda d: d.ellipse([10, 50, 110, 128], fill=255))
paint(cape_back, CAPE, r=7, tex=0.05, bias=-0.05)

# rat ears: taller than wide, tilted outward, a big pink inside and a thin fur rim
for cx, deg in ((31, 20), (89, -20)):
    ear = rot_ellipse(cx, 28, 11, 18, deg)
    paint(ear, FUR, r=4, tex=0.05)
    inner = rot_ellipse(cx, 29, 8, 14, deg)
    paint(inner, PINK, r=3, outline=False, bias=0.12)
    dot(cx - 1, 21, PINK[3]); dot(cx, 21, PINK[3]); dot(cx - 1, 22, PINK[3])

# ------------------------------------------------------------------ body
body = mask(lambda d: d.ellipse([20, 58, 100, 128], fill=255))
paint(body, FUR, r=9, tex=0.09)
belly = mask(lambda d: d.ellipse([41, 88, 79, 127], fill=255))
paint(belly, CREAM, r=8, outline=False, tex=0.04, bias=0.05)
for (x, y) in ((50, 98), (60, 104), (70, 96), (55, 112), (66, 114), (60, 90)):  # belly fur flecks
    dot(x, y, CREAM[1]); dot(x + 1, y, CREAM[1])

# hind feet: long, flat and pink with dark toe lines, like the reference
for cx in (44, 76):
    foot = mask(lambda d, cx=cx: d.ellipse([cx - 14, 121, cx + 14, 133], fill=255))
    paint(foot, PINK, r=3)
    for k in (-8, -2, 4, 10):                          # three/four toe separators and little claws
        line(cx + k, 127, cx + k, 134, OUT)
        dot(cx + k + 3, 134, OUT)
    line(cx - 9, 124, cx + 9, 124, PINK[3])

# arms and hands
arm_l = mask(lambda d: d.ellipse([10, 68, 36, 116], fill=255))
paint(arm_l, FUR, r=5, tex=0.08)
arm_r = mask(lambda d: d.ellipse([84, 68, 110, 116], fill=255))
paint(arm_r, FUR, r=5, tex=0.08)
# small pink paws resting against his belly, three dark claw lines each
for cx in (28, 92):
    paw = mask(lambda d, cx=cx: d.ellipse([cx - 8, 102, cx + 8, 116], fill=255))
    paint(paw, PINK, r=3)
    for k in (-4, 0, 4):
        line(cx + k, 110, cx + k, 118, OUT)
        dot(cx + k, 119, OUT)
    dot(cx - 2, 105, PINK[3]); dot(cx - 1, 105, PINK[3])

# ------------------------------------------------------------------ cape front: shoulder caps, a rolled cowl round the neck, a brooch
for cx in (30, 90):                                      # the cape lying over each shoulder
    cap = rot_ellipse(cx, 76, 17, 13, 18 if cx < 60 else -18)
    paint(cap, CAPE, r=5, tex=0.04, bias=0.05)
collar = mask(lambda d: d.ellipse([24, 54, 96, 90], fill=255)) & ~mask(lambda d: d.ellipse([38, 44, 82, 70], fill=255))
paint(collar, CAPE, r=4, bias=0.14)
for ang in (28, 52, 78, 102, 128, 152):                  # folds in the rolled collar
    a = math.radians(ang)
    line(int(60 + 15 * math.cos(a)), int(68 + 8 * math.sin(a)), int(60 + 33 * math.cos(a)), int(70 + 17 * math.sin(a)), CAPE[0])
# the round gold brooch at the throat, with an inner ring
brooch = mask(lambda d: d.ellipse([53, 76, 67, 90], fill=255))
paint(brooch, GOLD, r=2)
ring = mask(lambda d: d.ellipse([55, 78, 65, 88], fill=255)) & ~mask(lambda d: d.ellipse([57, 80, 63, 86], fill=255))
canvas[ring] = GOLD[1]
dot(60, 83, GOLD[3]); dot(59, 82, hx('#ffffff'))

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

# ------------------------------------------------------------------ final assembly
fig = canvas.copy()                                     # the figure, drawn on a 120 wide canvas
OFFX, W = 12, 132                                       # a little extra room on the left for the tail stub
canvas = np.zeros((H, W, 4), np.uint8); noise = rng.random((H, W))
# bandaged tail stump poking out at the lower left: a thick stub wrapped in white bandage with red stripes
t0, t1 = (OFFX + 30, 122), (9, 109)
stub = capsule(t0[0], t0[1], t1[0], t1[1], 8)
paint(stub, [hx('#7a4a3a'), hx('#a8704a'), hx('#c8956a')], r=3, tex=0.05)
import math
ax, ay = t1[0] - t0[0], t1[1] - t0[1]; ln = math.hypot(ax, ay); ax, ay = ax / ln, ay / ln
px_, py_ = -ay, ax
for f in (0.50, 0.66, 0.82):                            # three separate wraps of bandage near the end, brown stump showing nearer the body
    cx, cy = t0[0] + (t1[0] - t0[0]) * f, t0[1] + (t1[1] - t0[1]) * f
    wrap = capsule(int(cx - px_ * 9), int(cy - py_ * 9), int(cx + px_ * 9), int(cy + py_ * 9), 2) & stub
    paint(wrap, BAND, r=1, outline=False)
    for sgn in (-1, 1):                                 # red stripe on each side of the wrap
        ox, oy = cx + ax * 3.2 * sgn, cy + ay * 3.2 * sgn
        line(int(ox - px_ * 8), int(oy - py_ * 8), int(ox + px_ * 8), int(oy + py_ * 8), hx('#d8503c'))
tip = mask(lambda d: d.ellipse([4, 103, 13, 112], fill=255))   # the bare cut end of the tail
paint(tip, [hx('#a84860'), hx('#c8607a'), hx('#f6a0b4')], r=2)
# paste the figure over the tail
fa = fig[:, :, 3] > 0
canvas[:, OFFX:OFFX + 120][fa] = fig[fa]

# every pixel fully opaque or fully clear (binary alpha like the rest of the pack)
canvas[:, :, 3] = np.where(canvas[:, :, 3] > 127, 255, 0)
im = Image.fromarray(canvas, 'RGBA')
im.save('assets/bosses/rat_king_battle.png')
im.crop((OFFX, 0, OFFX + 120, 88)).save('assets/bosses/rat_king_portrait.png')   # head, crown and collar for dialogue boxes
print('saved assets/bosses/rat_king_battle.png and rat_king_portrait.png', canvas.shape[1], 'x', canvas.shape[0])
