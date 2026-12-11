from PIL import Image
import numpy as np
from scipy import ndimage as ndi
A=np.array(Image.open('pests2.png').convert('RGBA'))
NAMES='rat possum wasp magpie rabbit snail'.split()
SMALL=[(150,40,520,180),(150,222,520,435),(150,436,520,612),(150,640,520,810),(150,806,520,990),(150,1030,520,1175)]
BIG=[(570,0,1312,181),(570,181,1312,431),(570,431,1312,610),(570,610,1312,805),(570,805,1312,990),(570,990,1312,1199)]
def cut(box):
    x0,y0,x1,y1=box; a=A[y0:y1,x0:x1]
    m=a[...,3]>=200
    m=ndi.binary_opening(m,iterations=1)
    l,k=ndi.label(m,structure=np.ones((3,3)))
    sz=ndi.sum(m,l,range(1,k+1)); m=np.isin(l,[i+1 for i,v in enumerate(sz) if v>=0.04*sz.max()])
    m=ndi.binary_fill_holes(m)
    out=a.copy(); out[...,3]=m*255
    I=Image.fromarray(out,'RGBA'); return I.crop(I.getbbox())
if __name__=='__main__':
    import os; os.makedirs('pc2',exist_ok=True)
    Wd=Image.new('RGBA',(1500,720),(70,130,80,255)); x=y=0; rh=0
    for kind,boxes in (('small',SMALL),('big',BIG)):
        for n,bx in zip(NAMES,boxes):
            I=cut(bx); I.save(f'pc2/{n}_{kind}.png')
            if x+I.width>1500: x=0;y+=rh+6;rh=0
            Wd.paste(I.resize((I.width*2//3,I.height*2//3),0),(x,y),I.resize((I.width*2//3,I.height*2//3),0)); x+=I.width*2//3+8; rh=max(rh,I.height*2//3)
    Wd.crop((0,0,1500,y+rh)).save('pcuts2.png')
