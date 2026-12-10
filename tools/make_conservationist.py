"""Rebuilds the player sprites (assets/characters/ranger/*) from tools/original_ranger/*:
plain short-sleeve tee, work shorts, boots, broad brim hat. No feather, scarf or ponytail.
Run from the repo root:  python3 tools/make_conservationist.py   (needs Pillow)
The right-facing frames are the mirror of the left-facing ones, as in the original pack."""
from PIL import Image

SRC = "tools/original_ranger/"
OUT = "assets/characters/ranger/"

def hx(s): return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
OUTLINE = hx("#2a1c24")
BLUE = {hx("#2a5a9c"), hx("#6cc0f0"), hx("#3a84d0")}               # old feather
C = dict(
    hair_I=hx("#623a2a"), hair_H=hx("#855238"), hair_J=hx("#a8704a"),
    skinK=hx("#c88a64"), skinL=hx("#f0b48c"), skinO=hx("#ffdcb8"), lips=hx("#c8607a"),
    scarfQ=hx("#e8845f"), scarfR=hx("#f4a33c"),
    jacS=hx("#2c7040"), jacT=hx("#46a048"), jacU=hx("#7ccc50"),
    hatD=hx("#855232"), hatF=hx("#c07f48"), hatG=hx("#e8b878"),
)
SHIRT_D, SHIRT_M, SHIRT_L = hx("#2d5a8c"), hx("#4a86c2"), hx("#7db0e6")
KHAKI_D, KHAKI_L = hx("#8f7f4c"), hx("#b8a56a")
STRAW_D, STRAW_L, BAND = hx("#a5894e"), hx("#d4c07c"), hx("#6b4a2b")
HAIR = {C["hair_I"], C["hair_H"], C["hair_J"]}

def edit(im, view):
    w, h = im.size
    px = im.load()
    def get(x, y): return px[x, y] if 0 <= x < w and 0 <= y < h else (0, 0, 0, 0)
    # 1. feather: blue next to the hat becomes straw, the rest goes
    for y in range(0, 15):
        for x in range(26, w):
            if px[x, y] in BLUE: px[x, y] = C["hatF"] if (x <= 29 and y >= 11) else (0, 0, 0, 0)
            elif px[x, y] == OUTLINE and x >= 30: px[x, y] = (0, 0, 0, 0)
    # 2. ponytail off
    for y in range(h):
        for x in range(w):
            c = px[x, y]
            if c not in HAIR or y < 21: continue
            if view == "down" and ((x >= 29) or (y >= 31 and x >= 27)): px[x, y] = (0, 0, 0, 0)
            elif view == "left" and y >= 32 and x >= 26: px[x, y] = (0, 0, 0, 0)
            elif view == "up" and y >= 32: px[x, y] = SHIRT_M
    # 3. colours
    for y in range(h):
        for x in range(w):
            c = px[x, y]
            if c[3] == 0: continue
            if y <= 21 and c in (C["hatD"], C["hatF"], C["hatG"]):
                px[x, y] = {C["hatD"]: STRAW_D, C["hatF"]: STRAW_L, C["hatG"]: BAND}[c]; continue
            if c == C["lips"]: px[x, y] = C["skinL"]; continue
            if y >= 32:
                if c == C["scarfQ"]: px[x, y] = SHIRT_M if y >= 38 else SHIRT_M
                elif c == C["scarfR"]: px[x, y] = SHIRT_M if y >= 38 else SHIRT_L
                elif c == C["jacS"]: px[x, y] = SHIRT_D
                elif c == C["jacT"]: px[x, y] = SHIRT_M
                elif c == C["jacU"]: px[x, y] = SHIRT_L
                elif c == C["hatG"] and view == "down" and y >= 36: px[x, y] = SHIRT_M   # old zip
                # shorts, with bare calves below the hem
                elif c == C["hatD"]: px[x, y] = C["skinK"] if 58 <= y <= 62 else KHAKI_D
                elif c == C["hatF"]: px[x, y] = C["skinL"] if 58 <= y <= 62 else KHAKI_L
            # short sleeves: forearms are bare
            if view in ("down", "up") and y >= 43 and (x <= 12 or x >= 29):
                if c == C["jacS"] or px[x, y] == SHIRT_D: px[x, y] = C["skinK"]
                elif c == C["jacT"] or px[x, y] == SHIRT_M: px[x, y] = C["skinL"]
                elif c == C["jacU"] or px[x, y] == SHIRT_L: px[x, y] = C["skinO"]
    # 4. crew neck on the front view
    if view == "down":
        for x in range(18, 22): px[x, 33] = C["skinL"]
        for x in (19, 20): px[x, 34] = C["skinK"]
    # 5. tidy: drop orphan outline bits, then re-outline any new gaps
    for _ in range(2):
        for y in range(h):
            for x in range(w):
                if px[x, y] != OUTLINE: continue
                near = [get(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
                if not any(n[3] and n != OUTLINE for n in near): px[x, y] = (0, 0, 0, 0)
    add = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3]: continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = get(x + dx, y + dy)
                if n[3] and n != OUTLINE: add.append((x, y)); break
    for x, y in add: px[x, y] = OUTLINE
    return im

for view in ("down", "up", "left"):
    for i in range(4):
        im = edit(Image.open(f"{SRC}{view}_walk_{i}.png").convert("RGBA"), view)
        im.save(f"{OUT}{view}_walk_{i}.png")
        if view == "left": im.transpose(Image.FLIP_LEFT_RIGHT).save(f"{OUT}right_walk_{i}.png")
print("done")
