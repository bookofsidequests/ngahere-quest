from PIL import Image
import numpy as np
from scipy import ndimage as ndi
BOX={'moko':(48,280,322,495),'pepeketua':(338,290,598,495),'tui':(612,280,858,495),'kereru':(872,270,1162,495),'pekapeka':(1175,270,1515,500),
'karearea':(1190,270,1515,500),'kahu':(284,630,508,880),'duck':(524,630,748,880),'tuna':(764,650,1032,880),'piwakawaka':(1044,640,1296,880),'ruru':(1308,630,1518,880)}
BOX['karearea']=(24,630,268,880)
a0=np.array(Image.open('ref.png').convert('RGB')).astype(int)
def cut(n):
    x0,y0,x1,y1=BOX[n]; c=a0[y0:y1,x0:x1]
    ring=np.r_[c[:6].reshape(-1,3),c[-6:].reshape(-1,3),c[:,:6].reshape(-1,3),c[:,-6:].reshape(-1,3)]
    bgc=np.median(ring,0)
    fg=np.abs(c-bgc).sum(2)>95
    fg=ndi.binary_opening(fg,iterations=1)
    l,k=ndi.label(ndi.binary_dilation(fg,iterations=3))
    sizes=ndi.sum(fg,l,range(1,k+1)); m=fg&(l==1+int(np.argmax(sizes)))
    m=ndi.binary_fill_holes(m)
    H,W=m.shape
    ys,xs=np.nonzero(m)
    dbg=np.abs(c-bgc).sum(2)
    lowb=np.arange(H)[:,None]>ys.min()+0.7*(ys.max()-ys.min())
    m&=~((dbg<78)&lowb)                                                   # parchment trapped between feet etc.
    m&=~(m&~ndi.binary_erosion(m)&(dbg<100)&(np.arange(H)[:,None]>ys.min()+0.5*(ys.max()-ys.min())+0*dbg))                      # parchment-tinted edge halo
    ys,xs=np.nonzero(m)
    r,g,b=c[...,0],c[...,1],c[...,2]
    grass=(g>150)&(g>r-10)&(b<110)&(g-b>80)&(r<190)&(np.arange(H)[:,None]>ys.min()+{'tuna':0.0}.get(n,0.55)*(ys.max()-ys.min()))                      # lime grass tufts
    # dirt family from the lowest rows of the mask
    tan=m&(np.arange(H)[:,None]>ys.min()+0.6*(ys.max()-ys.min()))&(r>165)&(g>100)&(g<165)&(b>40)&(b<115)&(r>g+30)
    dm=np.median(c[tan],0) if tan.sum()>20 else np.array([200,130,68])
    thr={'moko':60}.get(n,85)
    low=(np.arange(H)[:,None]>ys.min()+0.76*(ys.max()-ys.min()))
    dirt=(np.abs(c-dm).sum(2)<np.where(low,thr,60))
    cand=(grass|dirt)&m
    if n=='duck': cand=grass&m
    # flood from the bottom through candidate pixels
    lab,nl=ndi.label(cand,structure=np.ones((3,3)))
    seeds=set(np.unique(lab[ys.max()-5:ys.max()+1][lab[ys.max()-5:ys.max()+1]>0]))
    rem=np.isin(lab,list(seeds)) if seeds else np.zeros_like(m)
    rem|=grass
    m2=m&~rem
    if n!='duck':
        g2=(g>140)&(g>r+8)&(b<110)
        d2=np.abs(c-dm).sum(2)<{'moko':42,'pepeketua':100,'tuna':60}.get(n,78)
        if n=='moko': d2=(r>150)&(b>58)&(g>100)
        lowg=np.arange(H)[:,None]>ys.min()+{'ruru':0.5,'kahu':0.6,'karearea':0.6,'tuna':0.5}.get(n,0.76)*(ys.max()-ys.min())
        lowd=np.arange(H)[:,None]>ys.min()+{'moko':0.55}.get(n,0.76)*(ys.max()-ys.min())
        g3=(g>r-8)&(g>b+25)&(b<130)
        if n in ('tui','kereru'): g3=g3&False
        kill=(low&(g2|d2))|(lowg&g3)|(lowd&d2)
        m2&=~(ndi.binary_dilation(kill&(g2|(d2&False)),iterations=1)|kill)
    # remove dark shadow rim left under the dirt: any remaining pixels below the lowest 'real' (non-dark) pixel
    m2=ndi.binary_opening(m2,iterations=1)
    l,k=ndi.label(m2,structure=np.ones((3,3)))
    if k>1:
        sz=ndi.sum(m2,l,range(1,k+1)); m2=np.isin(l,[i+1 for i,v in enumerate(sz) if v>=0.04*sz.max()])
    rgba=np.dstack([c,m2*255]).astype(np.uint8); I=Image.fromarray(rgba,'RGBA'); return I.crop(I.getbbox())
if __name__=='__main__':
    out={n:cut(n) for n in BOX}
    for n,v in out.items(): v.save(f'rr_{n}.png')
    W=Image.new('RGBA',(1500,560),(70,130,80,255)); x=y=0; rh=0
    for n,v in out.items():
        v=v.resize((v.width*1,v.height*1),0)
        if x+v.width>1500: x=0;y+=rh+6;rh=0
        W.paste(v,(x,y),v); x+=v.width+8; rh=max(rh,v.height)
    W.save('rrcuts.png')
