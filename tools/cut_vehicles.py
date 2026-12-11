"""Cut Elliot's ute and e-bike sheet (checkerboard baked into the picture) into assets/vehicles/. Run from the repo root."""
import sys, os, numpy as np
from PIL import Image, ImageOps
from scipy import ndimage as ndi
sys.path.insert(0, 'tools')
import cut_partA_sheet as c
SRC = Image.open('tools/partA_source/vehicles.png').convert('RGB'); A = np.array(SRC).astype(int)
def cut(box, pad=4):
    x0,y0,x1,y1 = box; a = A[y0:y1,x0:x1]; lum = a.mean(2); sat = a.max(2)-a.min(2)
    bg = (lum > 226) & (sat < 10)                     # the checkerboard squares
    lab, n = ndi.label(bg); edge = set(lab[0,:])|set(lab[-1,:])|set(lab[:,0])|set(lab[:,-1]); edge.discard(0)
    outside = np.isin(lab, list(edge))               # only background touching the edge, so white paint inside the outline stays
    fg = ~outside; fg = ndi.binary_opening(fg, iterations=1)
    l, k = ndi.label(fg); sz = ndi.sum(fg, l, range(1,k+1)); fg = np.isin(l, [i+1 for i,v in enumerate(sz) if v >= 0.08*sz.max()])
    fg = ndi.binary_fill_holes(fg)
    for _ in range(3):   # peel the light checkerboard halo off the edge: pale, colourless pixels on the outline's outer side
        rim = fg & ~ndi.binary_erosion(fg, iterations=2)
        fg = fg & ~(rim & (lum > 196) & (sat < 26))
    fg = ndi.binary_opening(fg, iterations=1)
    I = Image.fromarray(np.dstack([a, fg*255]).astype(np.uint8), 'RGBA'); return I.crop(I.getbbox())
V = {  # vehicle: portrait, down, left, up, right, four walk frames (facing right), width in game px for the walk art
 'ute': ((15,30,545,375), (565,40,735,230), (750,65,1000,230), (1020,45,1180,230), (1215,65,1500,230),
         [(520,280,755,405),(780,280,1010,405),(1025,280,1255,405),(1280,280,1525,405)], 96, 70),
 'ebike': ((10,485,470,860), (490,455,640,740), (680,455,970,745), (1005,455,1145,745), (1200,455,1495,745),
         [(415,765,640,985),(685,765,910,985),(965,765,1185,985),(1240,765,1465,985)], 66, 60)}
if __name__ == '__main__':
    os.makedirs('assets/vehicles', exist_ok=True); made = []
    for n,(por,dn,lf,up,rt,walk,ww,pw) in V.items():
        # one scale per vehicle so the sides, front and back all match the walk frames
        sc = ww / max(cut(b).width for b in walk)
        def sh(I, k=sc): return c.shrink(I, max(6, round(I.width*k)), 72)
        for name,box in (('down',dn),('up',up)): made.append((f'{n}_{name}', sh(cut(box))))
        for i,b in enumerate(walk):
            R = sh(cut(b)); made.append((f'{n}_right_{i}', R)); made.append((f'{n}_left_{i}', ImageOps.mirror(R)))
        made.append((f'{n}_portrait', c.shrink(cut(por), pw*2 if n=='ute' else pw*2, 72)))
    W = Image.new('RGBA',(1100,420),(60,90,40,255)); x=y=0; rh=0
    for name,I in made:
        I.save(f'assets/vehicles/{name}.png')
        if x+I.width>1100: x=0; y+=rh+6; rh=0
        W.paste(I,(x,y),I); x+=I.width+6; rh=max(rh,I.height)
    W.crop((0,0,1100,y+rh)).save('/tmp/veh.png'); print(len(made))
