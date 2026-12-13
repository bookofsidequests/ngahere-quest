# Proposed update to the game-sprite skill

Found while testing it on the ranger walk sheet (3 rows x 8 frames, transparent background) for Ngahere Quest, 12 Dec 2026.

## What went wrong
1. `--grid 3x8` returned 18 sprites instead of 24 and two stray specks. It cuts along the emptiest gaps, which fails when figures have different widths and hats overhang.
2. Every sprite is scaled on its own to fit `--size`, so a walking frame with a wide stride came out smaller than a standing frame. In an animation the character changes size from frame to frame.
3. The skill says characters are 16x32 and drawn by hand, with no route for a painted character mock-up.

## What the update does
- `--grid auto`: finds each figure (connected blobs of the alpha channel, with a small gap allowance) and numbers them in reading order, rows then left to right.
- `--uniform`: one shared scale for all the frames (set by the biggest figure), the head lined up on the centre line (so the body does not wobble) and the feet on the bottom row.
- SKILL.md gets two bullets for these and a softer line about characters.

## Result on the same sheet
`convert ranger_cut.png --size 72 --grid auto --uniform`: 24 of 24 frames in one command, hat and body the same size in every frame, no stray sprites. Before: 18 sprites, mixed sizes, 2 specks.

## Files
- `game-sprite-update.patch`: a unified diff against the current `scripts/sprite.py` and `SKILL.md`.
- `proposal/`: the patched copies, ready to drop in.

## Not changed
The palette, outline, polish and accent steps. Existing commands behave exactly as before (the new options are off unless asked for).
