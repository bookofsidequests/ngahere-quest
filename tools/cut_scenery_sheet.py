from PIL import Image
import numpy as np
from scipy import ndimage as ndi
A=np.array(Image.open('sheetAll.png').convert('RGB')).astype(int)
# name: (box, target width in game px)
OBJ={
 'tree':((5,36,236,228),96),'tree_small':((236,93,352,228),64),'tree_fern':((363,25,572,222),100),'fern':((578,112,780,231),60),
 'hedge':((1263,125,1424,224),52),'carex':((6,226,166,373),64),'carex_edge':((243,299,354,369),100),'toetoe':((359,218,512,381),64),
 'tussock':((596,262,764,380),60),'rock':((853,251,1064,376),60),'log':((1179,262,1527,381),90),
 'shed':((16,430,446,618),180),'bench':((452,430,680,587),92),'trough':((696,444,947,571),92),'fence':((30,615,277,711),56),
 'chest_closed':((666,606,807,707),56),'chest_open':((828,583,970,710),56)}
TOL={'rock':0,'trough':0,'chest_closed':0,'chest_open':0,'log':0,'shed':30,'fence':40,'bench':40}
def cut(box,pad=3,tol=70,rng_t=14):
    x0,y0,x1,y1=box; x0=max(0,x0-pad);y0=max(0,y0-pad);x1=min(A.shape[1],x1+pad);y1=min(A.shape[0],y1+pad)
    a=A[y0:y1,x0:x1]
    dx=np.abs(np.diff(a,axis=1)).max(2); dy=np.abs(np.diff(a,axis=0)).max(2)
    e=np.zeros(a.shape[:2],bool); e[:,:-1]|=dx>16; e[:-1,:]|=dy>16
    e=ndi.binary_closing(e,iterations=2)
    fg=ndi.binary_fill_holes(e); fg=ndi.binary_opening(fg,iterations=2)
    l,k=ndi.label(fg,structure=np.ones((3,3)))
    H,W=fg.shape; cw=np.zeros_like(fg); cw[H//3:2*H//3,W//3:2*W//3]=True        # keep the component sitting in the middle of the box
    ov=ndi.sum(cw&fg,l,range(1,k+1)); fg=l==1+int(np.argmax(ov))
    ext=~ndi.binary_dilation(fg,iterations=2)
    _,(iy,ix)=ndi.distance_transform_edt(~ext,return_indices=True); B=a[iy,ix]
    rng=(ndi.maximum_filter(a,size=(3,3,1))-ndi.minimum_filter(a,size=(3,3,1))).max(2)
    bgl=(rng<rng_t)&(np.abs(a-B).sum(2)<tol)&fg
    bl,bn=ndi.label(bgl,structure=np.ones((3,3)))
    for j in range(1,bn+1):
        m=bl==j
        if m.sum()>=5: fg=fg&~m
    fg=ndi.binary_opening(fg,iterations=1)
    l,k=ndi.label(fg,structure=np.ones((3,3)))
    sz=ndi.sum(fg,l,range(1,k+1)); fg=np.isin(l,[i+1 for i,v in enumerate(sz) if v>=0.03*sz.max()])
    out=np.dstack([a,fg*255]).astype(np.uint8); I=Image.fromarray(out,'RGBA'); return I.crop(I.getbbox())
if __name__=='__main__':
    import os; os.makedirs('sc',exist_ok=True)
    W=Image.new('RGBA',(1500,1000),(255,0,255,255)); x=y=0; rh=0
    for n,(bx,tw) in OBJ.items():
        I=cut(bx,tol=TOL.get(n,70)); I.save(f'sc/{n}.png')
        if x+I.width>1500: x=0;y+=rh+6;rh=0
        W.paste(I,(x,y),I); x+=I.width+6; rh=max(rh,I.height)
    W.crop((0,0,1500,y+rh)).save('scuts.png')
