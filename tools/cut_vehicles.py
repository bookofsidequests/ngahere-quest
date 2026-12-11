"""Cut Elliot's ute and e-bike sheet (checkerboard baked into the picture) into assets/vehicles/. Run from the repo root."""
import sys, os, numpy as np
from PIL import Image, ImageOps
from scipy import ndimage as ndi
sys.path.insert(0, 'tools')
import cut_partA_sheet as c
SRC = Image.open('tools/partA_source/vehicles2.png').convert('RGB'); A = np.array(SRC).astype(int)
c.SRC = SRC; c.A = A   # second sheet: painted dark background, so the edge based cutter is used
def cut(box, pad=3):
    I = c.cutout(box, pad=pad, solid=True, keep_dark=True)
    a = np.array(I); al = a[...,3] > 0
    lum = a[...,:3].mean(2); sat = a[...,:3].max(2) - a[...,:3].min(2)
    # drop the soft grey ground shadow under the vehicle: pale, colourless pixels that join up with the bottom edge
    # (wheel hubs are grey too, but sit inside the tyre, so they never touch the bottom edge)
    H = al.shape[0]; low = np.zeros_like(al); low[int(H*.75):, :] = True
    cand = low & al & (sat < 18) & (lum > 30) & (lum < 140)
    lab, n = ndi.label(cand, structure=np.ones((3,3))); touch = set(lab[-1,:]) - {0}
    shadow = np.isin(lab, list(touch)) if touch else np.zeros_like(al)
    al = al & ~shadow; al = ndi.binary_opening(al, iterations=1)
    l, k = ndi.label(al); sz = ndi.sum(al, l, range(1,k+1)); al = np.isin(l, [i+1 for i,v in enumerate(sz) if v >= 0.02*sz.max()])
    a[...,3] = al*255; I = Image.fromarray(a, 'RGBA'); return I.crop(I.getbbox())
V = {  # vehicle: portrait, down, left, up, right, four walk frames (facing right), width in game px for the walk art
 'ute': ((15,25,545,370), (565,50,735,230), (750,65,990,230), (1015,55,1170,230), (1205,65,1495,230),
         [(510,275,750,405),(770,275,1005,405),(1020,275,1260,405),(1275,275,1515,405)], 96, 70),
 'ebike': ((30,490,480,840), (505,455,650,745), (690,465,975,745), (1015,455,1150,745), (1200,465,1490,745),
         [(425,770,640,985),(690,770,905,985),(965,770,1185,985),(1245,770,1465,985)], 66, 60)}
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
