from PIL import Image
import numpy as np
from scipy import ndimage as ndi
A=np.array(Image.open('pests.png').convert('RGB')).astype(int)
NAMES='rat possum wasp magpie rabbit snail'.split()
SMALL=[(370,40,635,152),(360,195,605,362),(372,372,612,508),(368,550,615,675),(380,693,620,843),(372,882,605,1003)]
BIG=[(745,0,1205,155),(730,152,1235,362),(740,358,1115,510),(745,510,1190,675),(730,675,1150,843),(730,845,1115,1012)]
def cut(box,name):
    x0,y0,x1,y1=box; a=A[y0:y1,x0:x1]
    dx=np.abs(np.diff(a,axis=1)).max(2); dy=np.abs(np.diff(a,axis=0)).max(2)
    e=np.zeros(a.shape[:2],bool); e[:,:-1]|=dx>14; e[:-1,:]|=dy>14
    e=ndi.binary_closing(e,iterations=2)
    fg=ndi.binary_fill_holes(e); fg=ndi.binary_opening(fg,iterations=2)
    l,k=ndi.label(fg,structure=np.ones((3,3)))
    if k>1:
        sz=ndi.sum(fg,l,range(1,k+1)); fg=l==1+int(np.argmax(sz))
    H,W=fg.shape; ys,xs=np.nonzero(fg); top,bot=ys.min(),ys.max(); r,g,b=a[...,0],a[...,1],a[...,2]
    rows=np.arange(H)[:,None]
    grass=(g>100)&(g>r+6)&(g>b+25)&(rows>top+0.6*(bot-top)) | ((g>130)&(g>r+15)&(b<120)&(rows>top+0.35*(bot-top)))
    # dirt: brown patch under the feet, flat and smooth; take its colour from the lowest rows
    low=fg&(rows>bot-6)&~grass
    dm=np.median(a[low],0) if low.any() else np.array([110,75,45])
    band=rows>top+(0.78 if name not in ('snail','wasp') else 0.8)*(bot-top)
    dirt=(np.abs(a-dm).sum(2)<(0 if name=='snail' else 78))&band
    kill=grass|dirt
    fg2=fg&~ndi.binary_dilation(grass,iterations=1)&~dirt
    fg2=ndi.binary_opening(fg2,iterations=1)
    l,k=ndi.label(fg2,structure=np.ones((3,3)))
    if k>1:
        sz=ndi.sum(fg2,l,range(1,k+1)); fg2=np.isin(l,[i+1 for i,v in enumerate(sz) if v>=0.03*sz.max()])
    out=np.dstack([a,fg2*255]).astype(np.uint8); I=Image.fromarray(out,'RGBA'); return I.crop(I.getbbox())
if __name__=='__main__':
    import os; os.makedirs('pc',exist_ok=True)
    Wd=Image.new('RGBA',(1500,720),(70,130,80,255)); x=y=0; rh=0
    for kind,boxes in (('small',SMALL),('big',BIG)):
        for n,bx in zip(NAMES,boxes):
            I=cut(bx,n); I.save(f'pc/{n}_{kind}.png')
            if x+I.width>1500: x=0;y+=rh+6;rh=0
            Wd.paste(I,(x,y),I); x+=I.width+8; rh=max(rh,I.height)
    Wd.crop((0,0,1500,y+rh)).save('pcuts.png')
