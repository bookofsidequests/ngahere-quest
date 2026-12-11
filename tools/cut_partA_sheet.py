"""Cut Elliot's Part A sheet (restoration plot, shade house, medals) into game sprites.
Run from the repo root: python3 tools/cut_partA_sheet.py   (writes assets/plot/*.png and a contact sheet to /tmp)"""
from PIL import Image
import numpy as np, os, sys
from scipy import ndimage as ndi
SRC = Image.open('tools/partA_source/sheet.png').convert('RGB')
A = np.array(SRC).astype(int)
OUT = 'assets/plot'
# name: (box x0,y0,x1,y1 on the 1536x1024 sheet, target width in game px, kind)  kind: 'tile' = keep the whole square, 'obj' = cut the background out
SPR = {
 'cell_weedy': ((18,15,187,175), 64, 'tile'), 'cell_bare': ((200,18,365,175), 64, 'tile'), 'cell_mulch': ((382,18,550,175), 64, 'tile'),
 'vine_0': ((585,85,662,152), 24, 'obj'), 'vine_1': ((688,45,800,160), 34, 'obj'), 'vine_2': ((822,10,1115,170), 70, 'obj'),
 'mulch_heap': ((1150,50,1370,140), 40, 'obj'), 'mulch_bag': ((1372,10,1512,168), 30, 'obj'),
 'gate': ((18,205,220,330), 64, 'obj'), 'gate_open': ((252,203,360,315), 34, 'obj'), 'post': ((430,203,467,340), 12, 'obj'),
 'shade_house': ((55,360,530,565), 224, 'obj'), 'shade_soil': ((572,402,745,550), 32, 'tile'), 'shade_mesh': ((775,402,955,550), 32, 'tile'),
 'mesh_gate': ((988,395,1195,558), 32, 'obj'), 'mesh_post': ((1218,397,1253,552), 12, 'obj'), 'mesh_gate_open': ((1330,400,1448,558), 20, 'obj'),
 'medal_1': ((70,808,268,1005), 40, 'obj'), 'medal_2': ((310,808,508,1005), 40, 'obj'), 'medal_3': ((548,808,746,1005), 40, 'obj'), 'medal_4': ((790,808,988,1005), 40, 'obj'),
 'certificate': ((1062,808,1420,1015), 120, 'obj'),
}
# the four growth strips (sprout to mature), split into single plants by empty columns
STRIPS = {  # plant boxes picked by eye, sprout to mature; the canopy strip only has three
 'shrub': ([(490,520),(520,565),(565,630),(630,715)], 44), 'understorey': ([(730,770),(770,810),(810,870),(870,965)], 52),
 'canopy': ([(995,1045),(1045,1115),(1115,1225)], 64), 'shade': ([(1255,1295),(1295,1350),(1350,1410),(1410,1515)], 44)}
# shade seed pots: small (seedling) and large (grown)
POTS = {'kawakawa': ((28,655,132,782), (118,585,348,786)), 'pate': ((428,650,512,783), (530,585,720,783)),
        'whauwhaupaku': ((785,650,880,786), (885,585,1095,789)), 'kotukutuku': ((1178,660,1275,786), (1275,585,1510,789))}

def cutout(box, pad=3, tol=70, rng_t=14, solid=False, keep_dark=False, ret_mask=False):
    x0,y0,x1,y1 = box; x0=max(0,x0-pad); y0=max(0,y0-pad); x1=min(A.shape[1],x1+pad); y1=min(A.shape[0],y1+pad)
    a = A[y0:y1,x0:x1]
    dx = np.abs(np.diff(a,axis=1)).max(2); dy = np.abs(np.diff(a,axis=0)).max(2)
    e = np.zeros(a.shape[:2],bool); e[:,:-1] |= dx>16; e[:-1,:] |= dy>16
    e = ndi.binary_closing(e,iterations=2)
    fg = ndi.binary_fill_holes(e); fg = ndi.binary_opening(fg,iterations=2)
    l,k = ndi.label(fg,structure=np.ones((3,3)))
    sz = ndi.sum(fg,l,range(1,k+1)); fg = np.isin(l,[i+1 for i,v in enumerate(sz) if v>=0.05*sz.max()])
    ext = ~ndi.binary_dilation(fg,iterations=2)
    _,(iy,ix) = ndi.distance_transform_edt(~ext,return_indices=True); B = a[iy,ix]
    rng = (ndi.maximum_filter(a,size=(3,3,1))-ndi.minimum_filter(a,size=(3,3,1))).max(2)
    bgl = (rng<rng_t)&(np.abs(a-B).sum(2)<tol)&fg
    if keep_dark: bgl[:] = False   # do not carve out smooth dark areas inside the outline (dark tail tips)
    bl,bn = ndi.label(bgl,structure=np.ones((3,3)))
    for j in range(1,bn+1):
        m = bl==j
        if m.sum()>=5: fg = fg&~m
    fg = ndi.binary_opening(fg,iterations=1)
    l,k = ndi.label(fg,structure=np.ones((3,3)))
    if k:
        sz = ndi.sum(fg,l,range(1,k+1)); fg = np.isin(l,[i+1 for i,v in enumerate(sz) if v>=0.03*sz.max()])
    if ret_mask: return a, fg
    if solid: fg = ndi.binary_fill_holes(fg)   # pots: keep the dark pot body
    I = Image.fromarray(np.dstack([a,fg*255]).astype(np.uint8),'RGBA'); return I.crop(I.getbbox())

def shrink(I, tw, colors=28):
    """premultiplied box shrink to width tw, then a small palette and hard alpha so it reads as pixel art"""
    th = max(1, round(I.height*tw/I.width)); a = np.array(I).astype(float); al = a[...,3:]/255
    pm = Image.fromarray(np.dstack([a[...,:3]*al, a[...,3:]]).astype(np.uint8),'RGBA').resize((tw,th),Image.BOX)
    p = np.array(pm).astype(float); al = p[...,3:]/255
    rgb = np.clip(p[...,:3]/np.maximum(al,1e-3),0,255).astype(np.uint8)
    q = Image.fromarray(rgb,'RGB').quantize(colors=colors,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).convert('RGB')
    out = np.dstack([np.array(q), np.where(p[...,3]>=128,255,0).astype(np.uint8)])
    return Image.fromarray(out,'RGBA')

def save(name, I):
    os.makedirs(OUT,exist_ok=True); I.save(f'{OUT}/{name}.png'); return I

def split_strip(box):
    x0,y0,x1,y1 = box; a = A[y0:y1,x0:x1]
    bg = np.median(np.concatenate([a[:3].reshape(-1,3),a[-3:].reshape(-1,3)]),axis=0)
    ink = (np.abs(a-bg).sum(2)>60).sum(0)>2
    parts=[]; s0=None; gap=0
    for i,v in enumerate(ink):
        if v:
            if s0 is None: s0=i
            gap=0; e=i
        elif s0 is not None:
            gap+=1
            if gap>5: parts.append((x0+s0,y0,x0+e+1,y1)); s0=None
    if s0 is not None: parts.append((x0+s0,y0,x0+e+1,y1))
    return [p for p in parts if p[2]-p[0]>8]

if __name__=='__main__':
    made = {}
    for n,(bx,tw,kind) in SPR.items():
        if kind=='tile':
            x0,y0,x1,y1 = bx; I = SRC.crop((x0+3,y0+3,x1-3,y1-3)).convert('RGBA')
            made[n] = save(n, shrink(I,tw,24).convert('RGBA').point(lambda v:v) if False else Image.fromarray(np.dstack([np.array(shrink(I,tw,24))[...,:3],np.full((round(I.height*tw/I.width),tw),255,np.uint8)]),'RGBA'))
        else:
            made[n] = save(n, shrink(cutout(bx),tw))
    for s,(bx,tw) in STRIPS.items():
        parts = [(x0,180,x1,338) for x0,x1 in bx]; cuts = [cutout(pb,pad=2) for pb in parts]
        print(s,len(parts),'plants')
        k = tw/max(c.width for c in cuts)       # one scale for the whole strip so growth is visible
        for i,I in enumerate(cuts): made[f'grow_{s}_{i}'] = save(f'grow_{s}_{i}', shrink(I, max(5,round(I.width*k))))
    for n,(sm,lg) in POTS.items():
        made[f'pot_{n}_small'] = save(f'pot_{n}_small', shrink(cutout(sm,solid=True),26))
        made[f'pot_{n}'] = save(f'pot_{n}', shrink(cutout(lg,solid=True),58))
    W = Image.new('RGBA',(1100,700),(255,0,255,255)); x=y=0; rh=0
    for n,I in made.items():
        if x+I.width>1100: x=0; y+=rh+6; rh=0
        W.paste(I,(x,y),I); x+=I.width+6; rh=max(rh,I.height)
    W.crop((0,0,1100,y+rh)).save('/tmp/partA_contact.png'); print(len(made),'sprites')
