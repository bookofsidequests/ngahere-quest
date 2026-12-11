from PIL import Image
import numpy as np
from scipy import ndimage as ndi
im=Image.open('weeds.png').convert('RGB'); A=np.array(im).astype(int)
NAMES='liverwort moss oxalis privet woolly_nightshade japanese_honeysuckle barberry convolvulus moth_plant climbing_asparagus'.split()
BOXES=[(206,54,358,212),(371,12,622,221),(803,50,945,212),(993,4,1241,220),(1427,47,1567,212),(1612,0,1918,218),
(104,283,266,433),(279,229,581,436),(749,280,925,433),(948,235,1317,436),(1513,287,1669,433),(1724,236,2070,436),
(26,531,176,697),(202,451,484,702),(539,498,696,697),(717,448,1003,702),(1065,537,1207,696),(1223,446,1528,703),(1577,509,1761,697),(1790,445,2140,702)]
def cut(i,pad=6):
    x0,y0,x1,y1=BOXES[i]; x0-=pad;y0-=pad;x1+=pad;y1+=pad
    x0=max(x0,0);y0=max(y0,0);x1=min(x1,A.shape[1]);y1=min(y1,A.shape[0])
    a=A[y0:y1,x0:x1]; mx=a.max(2); mn=a.min(2)
    bgm=(mn>176)&((mx-mn)<36)
    lab,n=ndi.label(bgm); edge=set(np.unique(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]))-{0}
    bg=np.isin(lab,list(edge)); fg=~bg
    # enclosed checker gaps: grey, not-white pixels in blobs that are not tiny
    gap=(mn>196)&((mx-mn)<13)&(mx<251)&fg
    gl,gn=ndi.label(gap)
    for j in range(1,gn+1):
        m=gl==j
        if m.sum()>=(3 if NAMES[i//2] in ('climbing_asparagus','barberry','japanese_honeysuckle') else 14): fg=fg&~m
    fg=ndi.binary_opening(fg,iterations=1)
    l,k=ndi.label(ndi.binary_dilation(fg,iterations=3))
    sizes=ndi.sum(fg,l,range(1,k+1)); fg=fg&(l==1+int(np.argmax(sizes)))
    halo=fg&~ndi.binary_erosion(fg)&(mn>190)&((mx-mn)<40)
    fg&=~halo
    out=np.dstack([a,fg*255]).astype(np.uint8); I=Image.fromarray(out,'RGBA'); return I.crop(I.getbbox())
if __name__=='__main__':
    import os; os.makedirs('wc',exist_ok=True)
    W=Image.new('RGBA',(2200,900),(70,110,80,255)); x=y=0; rh=0
    for i in range(20):
        I=cut(i); kind='small' if i%2==0 else 'big'; I.save(f'wc/{NAMES[i//2]}_{kind}.png')
        if x+I.width>2200: x=0;y+=rh+6;rh=0
        W.paste(I,(x,y),I); x+=I.width+8; rh=max(rh,I.height)
    W.crop((0,0,2200,y+rh)).save('wcuts.png')
