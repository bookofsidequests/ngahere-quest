"""Cut Elliot's Part B sheet (awa scenery, four new critters, stoat) into game sprites. Run from the repo root."""
import sys, numpy as np
from PIL import Image
sys.path.insert(0, 'tools')
import cut_partA_sheet as c
c.SRC = Image.open('tools/partA_source/partB_sheet.png').convert('RGB'); c.A = np.array(c.SRC).astype(int)
# name: (box, width, kind, solid, out folder, palette colours)
SPR = {
 'log': ((255,45,530,195),90,'obj',1,'awa',32), 'fern_big': ((540,20,790,195),60,'obj',0,'awa',32), 'fern_small': ((772,88,880,185),34,'obj',0,'awa',28),
 'mushrooms': ((890,55,1010,175),30,'obj',1,'awa',28), 'leaf': ((1020,75,1170,175),28,'obj',0,'awa',24), 'rocks_small': ((1190,60,1300,185),34,'obj',1,'awa',28), 'rock_big': ((1305,25,1510,195),60,'obj',1,'awa',32),
 'bank_shallow': ((515,238,745,405),64,'tile',0,'awa',28), 'bank_soil': ((768,238,998,405),64,'tile',0,'awa',28), 'bank_pebbles': ((1020,238,1250,405),64,'tile',0,'awa',28), 'bank_reeds': ((1275,238,1505,405),64,'tile',0,'awa',28),
 'cattail_small': ((15,470,130,595),30,'obj',0,'awa',28), 'cattail': ((150,425,375,595),64,'obj',0,'awa',32), 'stepping_stones': ((390,475,570,595),56,'obj',0,'awa',28),
 'bridge': ((572,478,795,595),96,'obj',0,'awa',28), 'rocks_moss': ((810,448,1010,605),56,'obj',1,'awa',32), 'driftwood': ((1010,462,1240,590),64,'obj',0,'awa',28), 'log2': ((1205,445,1525,600),90,'obj',1,'awa',32),
 'gravel_big': ((15,845,240,1005),64,'tile',0,'awa',28), 'gravel_narrow': ((258,845,360,1005),32,'tile',0,'awa',24),
 'gate': ((390,835,625,1000),52,'obj',0,'awa',28), 'post': ((665,840,720,1000),12,'obj',0,'awa',20), 'gate_open': ((745,840,870,985),30,'obj',0,'awa',24),
 'korimako': ((25,640,285,805),53,'obj',1,'critters',36), 'kotare': ((262,640,530,810),56,'obj',1,'critters',36), 'weta': ((505,640,840,780),66,'obj',1,'critters',32),
 'puriri': ((885,640,1115,785),56,'obj',1,'critters',32), 'puriri_spread': ((1140,628,1505,800),72,'obj',1,'critters',36),
 'stoat_small': ((930,865,1147,990),76,'obj',1,'pests',32), 'stoat': ((1150,810,1530,995),140,'obj',1,'pests',36),
 'forest_floor': ((18,15,235,215),64,'tile',0,'awa',28)}
if __name__ == '__main__':
    import os; made = {}
    for n,(bx,tw,kind,solid,out,k) in SPR.items():
        if kind == 'tile':
            x0,y0,x1,y1 = bx; I = c.SRC.crop((x0+6,y0+6,x1-6,y1-6)); S = c.shrink(I.convert('RGBA'),tw,k)
            S = Image.fromarray(np.dstack([np.array(S)[...,:3], np.full((S.height,S.width),255,np.uint8)]),'RGBA')
        else: S = c.shrink(c.cutout(bx, solid=bool(solid)), tw, k)
        c.OUT = 'assets/' + out; made[n] = c.save(n, S)
    # the water: two frames of the stream, 32px tiles, replacing the old ones
    for i,bx in enumerate([(18,238,240,405),(258,238,490,405)]):
        I = c.SRC.crop((bx[0]+8,bx[1]+8,bx[2]-8,bx[3]-8)).resize((32,32),Image.BOX).quantize(colors=24,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).convert('RGBA')
        I.save(f'assets/tiles/water_{i}.png')
    W = Image.new('RGBA',(1100,700),(255,0,255,255)); x=y=0; rh=0
    for n,I in made.items():
        if x+I.width>1100: x=0; y+=rh+6; rh=0
        W.paste(I,(x,y),I); x+=I.width+6; rh=max(rh,I.height)
    W.crop((0,0,1100,y+rh)).save('/tmp/partB_contact.png'); print(len(made))

# NOTE: the stoats get a second pass, because the black tail tip is the same dark as the sheet background.
# It keeps dark, low-colour pixels near the body on the tail side. Run: python3 tools/cut_partB_sheet.py stoat
def stoats():
    from scipy import ndimage as ndi
    for n,bx,w in [('stoat',(1150,810,1530,995),140),('stoat_small',(930,865,1147,990),76)]:
        a,fg = c.cutout(bx, keep_dark=True, ret_mask=True); lum = a.mean(2); sat = a.max(2)-a.min(2); H,W = fg.shape
        tail = np.zeros_like(fg); tail[:,int(W*.7):] = True; near = ndi.binary_dilation(fg,iterations=12)
        m = fg|(((lum<34)|((lum<80)&(sat<22)&tail))&near)
        m = ndi.binary_closing(m,iterations=3); m = ndi.binary_fill_holes(m); m = ndi.binary_opening(m,iterations=1)
        l,k = ndi.label(m); sz = ndi.sum(m,l,range(1,k+1)); m = l==1+int(np.argmax(sz))
        I = Image.fromarray(np.dstack([a,m*255]).astype(np.uint8),'RGBA'); I = I.crop(I.getbbox())
        c.shrink(I,w,36).save(f'assets/pests/{n}.png')
if len(sys.argv) > 1 and sys.argv[1] == 'stoat': stoats()
