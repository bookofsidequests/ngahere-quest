from PIL import Image
import numpy as np
from scipy import ndimage as ndi
A=np.array(Image.open('trees.png').convert('RGB')).astype(int)
POTS={'kowhai':(32,56,159,242),'manuka':(537,66,642,242),'kanuka':(1029,69,1141,242),'harakeke':(24,308,161,485),'mahoe':(529,302,665,483),
'titoki':(1004,291,1159,483),'hukihuki':(25,564,164,716),'mangeao':(502,532,668,717),'pukatea':(1003,543,1160,716),'miro':(14,811,162,1001),'kauri':(520,813,642,1001),'tanekaha':(1021,810,1171,1001)}
TREES={'kowhai':(148,1,475,243),'manuka':(664,0,957,242),'kanuka':(1169,0,1472,243),'harakeke':(158,244,500,486),'mahoe':(672,248,964,484),
'titoki':(1168,248,1497,486),'hukihuki':(187,514,480,716),'mangeao':(680,489,964,717),'pukatea':(1168,487,1497,717),'miro':(182,720,477,1003),'kauri':(644,720,982,1003),'tanekaha':(1198,726,1484,1001)}
def cut(box,pad=4,tol=70,rng_t=14):
    x0,y0,x1,y1=box; x0=max(0,x0-pad);y0=max(0,y0-pad);x1=min(A.shape[1],x1+pad);y1=min(A.shape[0],y1+pad)
    a=A[y0:y1,x0:x1]
    dx=np.abs(np.diff(a,axis=1)).max(2); dy=np.abs(np.diff(a,axis=0)).max(2)
    e=np.zeros(a.shape[:2],bool); e[:,:-1]|=dx>16; e[:-1,:]|=dy>16
    e=ndi.binary_closing(e,iterations=2)
    fg=ndi.binary_fill_holes(e); fg=ndi.binary_opening(fg,iterations=2)
    l,k=ndi.label(fg,structure=np.ones((3,3)))
    sz=ndi.sum(fg,l,range(1,k+1)); fg=np.isin(l,[i+1 for i,v in enumerate(sz) if v>=0.05*sz.max()])
    # interior background: smooth pixels close to the nearest outside colour
    ext=~ndi.binary_dilation(fg,iterations=2)
    _,(iy,ix)=ndi.distance_transform_edt(~ext,return_indices=True)
    B=a[iy,ix]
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
    import os; os.makedirs('tc',exist_ok=True)
    W=Image.new('RGBA',(1500,1100),(255,0,255,255)); x=y=0; rh=0
    for kind,D in (('pot',POTS),('tree',TREES)):
        for n,bx in D.items():
            I=cut(bx,**({'tol':150,'rng_t':20} if n in ('tanekaha','kauri') else {})); I.save(f'tc/{n}_{kind}.png')
            if x+I.width>1500: x=0;y+=rh+6;rh=0
            W.paste(I,(x,y),I); x+=I.width+6; rh=max(rh,I.height)
    W.crop((0,0,1500,y+rh)).save('tcuts.png')
