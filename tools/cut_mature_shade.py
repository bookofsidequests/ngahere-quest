"""Cut the four mature shade-layer plants (Elliot's mock-up) into seedlings/<id>_ground.png. Run from the repo root."""
import sys
from PIL import Image
sys.path.insert(0, 'tools')
import cut_partA_sheet as c
im = Image.open('tools/partA_source/mature_shade.png').convert('RGBA'); W, H = im.size
BOX = {'kawakawa': ((0,0,W//2,H//2), 88), 'whauwhaupaku': ((W//2,0,W,H//2), 92), 'pate': ((0,H//2,W//2,H), 90), 'kotukutuku': ((W//2,H//2,W,H), 100)}
if __name__ == '__main__':
    for n,(b,w) in BOX.items():
        I = im.crop(b); I = I.crop(I.getbbox()); S = c.shrink(I, w, 40); S.save(f'assets/seedlings/{n}_ground.png'); print(n, S.size)
