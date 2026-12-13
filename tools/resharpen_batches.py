"""Batches for tools/resharpen.py: re-shrink the cut-out sources in tools/*_source/ onto the sprites in assets/ (same sizes).
Usage: python3 tools/resharpen_batches.py BATCH [OUTDIR]     (OUTDIR defaults to assets; use a scratch folder to review first)
Batches: weeds pests critters scenery plants icons.  (fx was tried and left alone: tiny, and the old ones read better.)
Skipped on purpose: tree_fern (newer mock-up), tool_* icons, gloves/traps/whetstone (redrawn later), stoat and feral cat (cut recently).
"""
import sys, os, numpy as np
from PIL import Image
sys.path.insert(0, 'tools')
import resharpen as R
T = 'tools/'
def pairs(batch):
    P = []
    if batch == 'weeds':
        for n in 'barberry climbing_asparagus convolvulus japanese_honeysuckle liverwort moss moth_plant oxalis privet woolly_nightshade'.split():
            P += [(f'{T}weed_source/{n}_big.png', f'assets/weeds/{n}'), (f'{T}weed_source/{n}_small.png', f'assets/weeds/{n}_small')]
    if batch == 'pests':
        for n in 'rat possum wasp magpie rabbit snail'.split():
            P += [(f'{T}pest_source/{n}_big.png', f'assets/pests/{n}'), (f'{T}pest_source/{n}_small.png', f'assets/pests/{n}_small')]
        P += [(f'{T}fx_source/myrtle_rust.png', 'assets/pests/myrtle_rust'), (f'{T}fx_source/powdery_mildew.png', 'assets/pests/powdery_mildew')]
    if batch == 'critters':
        for n in 'duck kahu karearea kereru moko pekapeka pepeketua piwakawaka ruru tui tuna'.split(): P.append((f'{T}critter_source/{n}.png', f'assets/critters/{n}'))
    if batch == 'scenery':   # tree_fern is left out: it is Sam's newer mock-up, not this source
        for n in 'bench carex carex_edge chest_closed chest_open fence fern hedge log rock shed toetoe tree tree_small trough tussock'.split():
            P.append((f'{T}scenery_source/{n}.png', f'assets/objects/{n}'))
    if batch == 'plants':
        for n in 'harakeke hukihuki kanuka kauri kowhai mahoe mangeao manuka miro pukatea tanekaha titoki'.split():
            P.append((f'{T}plant_source/{n}_pot.png', f'assets/seedlings/{n}'))
            P.append((f'{T}plant_source/{n}_tree.png', f'assets/objects/tree_{n}_0' if os.path.exists(f'assets/objects/tree_{n}_0.png') else f'assets/seedlings/{n}_ground'))
        P += [(f'{T}plant_source/pot_empty.png', 'assets/seedlings/pot_empty'), (f'{T}plant_source/pot_young.png', 'assets/seedlings/pot_young')]
    if batch == 'icons':
        for n in 'drop fert heart lunch snack speed sweet'.split():   # gloves, traps and whetstone were redrawn after this source
            P.append((f'{T}icon_source/{n}.png', f'assets/gen/{n}'))
        for n in 'seed_drop seed_pickup'.split(): P.append((f'{T}icon_source/{n}.png', f'assets/objects/{n}'))
        # tool_* icons are newer than icon_source, so they are left alone
    if batch == 'fx':
        for n in ['flies', 'mildew', 'rust']:
            for i in range(3):
                if (n, i) != ('rust', 0): P.append((f'{T}fx_source/fx_{n}_{i}.png', f'assets/gen/fx_{n}_{i}'))
    return P
def derive_shake(out, name):
    """the shake frames of the dry trees are the standing frame with the upper rows nudged 1 px left or right: rebuild them from the new frame 0"""
    old = [np.array(Image.open(f'assets/objects/tree_{name}_{i}.png').convert('RGBA')).astype(int) for i in range(3)]
    new0 = np.array(Image.open(f'{out}/objects/tree_{name}_0.png').convert('RGBA'))
    for k in (1, 2):
        res = new0.copy(); last = 0
        for y in range(new0.shape[0]):
            if old[0][y, :, 3].any():
                best = min((-2, -1, 0, 1, 2), key=lambda dx: np.abs(np.roll(old[0][y], dx, axis=0) - old[k][y]).sum()); last = best
            res[y] = np.roll(new0[y], last, axis=0)
        R.fill_small_holes(Image.fromarray(res, 'RGBA'), 300).save(f'{out}/objects/tree_{name}_{k}.png')   # the nudged rows can leave a gap or two
if __name__ == '__main__':
    batch = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else 'assets'
    R.run(out, pairs(batch), 64, True)
    if batch == 'plants':
        for n in 'kauri kowhai miro pukatea tanekaha titoki'.split(): derive_shake(out, n)
    print(batch, len(pairs(batch)), 'sprites ->', out)
