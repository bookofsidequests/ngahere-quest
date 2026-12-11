"""Placeholder sprites for chapter 2 (the four new critters, the stoat and the feral cat): recoloured copies of existing sprites.
Replace these files with Elliot's real art when it arrives. Run from the repo root (Pillow)."""
from PIL import Image, ImageOps

def tint(src, dst, black, mid, white):
    im = Image.open(src).convert('RGBA'); a = im.split()[3]
    g = ImageOps.grayscale(im.convert('RGB'))
    g = ImageOps.autocontrast(g, cutoff=1)
    out = ImageOps.colorize(g, black, white, mid=mid).convert('RGBA'); out.putalpha(a); out.save(dst)

tint('assets/critters/tui.png',        'assets/critters/korimako.png', (22, 30, 10), (110, 122, 52), (232, 236, 150))     # olive green bellbird
tint('assets/critters/piwakawaka.png', 'assets/critters/kotare.png',   (10, 38, 60), (30, 150, 172), (250, 222, 150))     # teal and orange kingfisher
tint('assets/critters/moko.png',       'assets/critters/weta.png',     (30, 20, 10), (130, 92, 44),  (222, 194, 124))     # brown weta
tint('assets/critters/pekapeka.png',   'assets/critters/puriri.png',   (10, 40, 20), (64, 200, 94),  (214, 255, 204))     # big green moth
for suffix in ('', '_small'):
    tint('assets/pests/rat%s.png' % suffix,    'assets/pests/stoat%s.png' % suffix,      (42, 26, 14), (176, 116, 62),  (250, 232, 204))   # tan stoat
    tint('assets/pests/possum%s.png' % suffix, 'assets/pests/feral_cat%s.png' % suffix,  (30, 30, 36), (128, 128, 140), (232, 232, 232))  # grey tabby cat
print('done')
