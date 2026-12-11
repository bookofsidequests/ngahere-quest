import sys
sys.path.insert(0,'.')
import scut
# name: (box, target px size on its longest side)
ICON={
 'tool_silky_saw':((102,765,222,855),34),'tool_loppers':((240,765,326,855),34),'tool_weed_eater':((358,758,466,853),34),
 'tool_spray_bottle':((476,762,580,853),34),'tool_baking_soda':((590,770,694,853),32),'tool_gel':((708,762,794,855),34),
 'seed_pickup':((958,764,1040,846),36),'seed_drop':((1068,774,1142,852),26),'snack':((1182,760,1272,855),22),'lunch':((1290,764,1404,855),26),
 'sweet':((1416,776,1524,842),26),'whetstone':((74,896,202,975),24),'gloves':((230,884,342,977),22),'fert':((380,886,470,976),24),
 'speed':((524,883,590,962),24),'drop':((652,886,718,966),15),'heart':((766,890,860,970),12),'trap_spot':((900,893,1021,970),38),
 'trap_set':((1046,893,1166,970),38)}
def cutall():
    import os; os.makedirs('ic',exist_ok=True)
    for n,(bx,t) in ICON.items():
        I=scut.cut(bx,pad=2,tol=60,rng_t=12); I.save(f'ic/{n}.png')
if __name__=='__main__':
    from PIL import Image
    cutall()
    W=Image.new('RGBA',(1500,400),(255,0,255,255)); x=y=0; rh=0
    for n in ICON:
        I=Image.open(f'ic/{n}.png')
        if x+I.width>1500: x=0;y+=rh+6;rh=0
        W.paste(I,(x,y),I); x+=I.width+6; rh=max(rh,I.height)
    W.crop((0,0,1500,y+rh)).save('icuts.png')
