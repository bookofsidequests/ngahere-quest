"""Cut Elliot's shade house parts sheet into assets/shade/*.png.  Run from the repo root."""
import sys, numpy as np
from PIL import Image
sys.path.insert(0, 'tools')
import cut_partA_sheet as c
c.SRC = Image.open('tools/partA_source/shade_parts.png').convert('RGB'); c.A = np.array(c.SRC).astype(int); c.OUT = 'assets/shade'
SPR = {  # name: (box, width in game px, kind, solid)
 'house_full': ((30,520,785,1005), 360, 'obj', 0),
 'gate': ((845,12,1080,225), 56, 'obj', 0), 'post_a': ((1135,12,1185,222), 12, 'obj', 0), 'gate_open': ((1215,25,1355,225), 40, 'obj', 0), 'post_b': ((1415,12,1470,222), 12, 'obj', 0),
 'panel_long': ((825,250,1150,432), 64, 'obj', 0), 'panel_short': ((1165,295,1325,430), 32, 'obj', 0), 'corner': ((1335,235,1512,435), 36, 'obj', 0),
 'soil': ((832,458,1003,636), 32, 'tile', 0), 'mesh': ((1025,458,1200,636), 32, 'tile', 0), 'mulch': ((1222,458,1410,636), 32, 'tile', 0),
 'bench_long': ((822,672,1132,792), 64, 'obj', 0), 'bench_short': ((862,795,1038,905), 36, 'obj', 0),
 'pot_black': ((1152,708,1230,788), 16, 'obj', 1), 'tray_empty': ((1240,712,1380,785), 28, 'obj', 0), 'tray_seedlings': ((1392,705,1498,785), 22, 'obj', 0),
 'hose': ((1082,818,1228,990), 24, 'obj', 0), 'watering_can': ((1218,860,1368,978), 28, 'obj', 0), 'pots_terracotta': ((1385,862,1480,978), 20, 'obj', 1)}
if __name__ == '__main__':
    made = {}
    for n,(bx,tw,kind,solid) in SPR.items():
        if kind == 'tile':
            x0,y0,x1,y1 = bx; I = c.SRC.crop((x0+10,y0+10,x1-10,y1-10)); S = c.shrink(I.convert('RGBA'),tw,24)
            S = Image.fromarray(np.dstack([np.array(S)[...,:3], np.full((S.height,S.width),255,np.uint8)]),'RGBA')
        else: S = c.shrink(c.cutout(bx, solid=bool(solid)), tw)
        made[n] = c.save(n, S)
    W = Image.new('RGBA',(1000,520),(255,0,255,255)); x=y=0; rh=0
    for n,I in made.items():
        if x+I.width>1000: x=0; y+=rh+6; rh=0
        W.paste(I,(x,y),I); x+=I.width+6; rh=max(rh,I.height)
    W.crop((0,0,1000,y+rh)).save('/tmp/shade_contact.png'); print(len(made))
