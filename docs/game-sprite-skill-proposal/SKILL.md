---
name: game-sprite
description: Turn an illustration, sprite sheet or photo into pixel art game sprites with transparent backgrounds. Use whenever Sam asks for a game sprite, pixel art, 8-bit or Stardew-style art from an image, or wants to fix a sprite's cut-out, size, palette or highlights.
---

# Game sprite

Illustration in, transparent pixel sprites out. Script: `scripts/sprite.py` (Pillow, numpy, opencv).

## 0. Check the input
Flat illustrations convert well. Photos shrink into mush, so make a flat illustration first (the `flatten-image` skill), then come back.

## 1. Cut out, then look
```
python3 scripts/sprite.py cutout input.png --out work/name.png
```
Open `name_check.png` (removed areas show magenta) before converting. A bad cut-out ruins everything after it.

| Problem | Fix |
|---|---|
| Background left behind | raise `--tolerance`, or `--remove X,Y,W,H` |
| Parts of the subject eaten | lower `--tolerance`, or `--keep X,Y,W,H` |
| White gaps between leaves or handles | `--holes` (check pale flowers survive) |
| Busy photo background | `--method grabcut --box X,Y,W,H`, then add `--keep` / `--remove` hints |
| Pale halo | `--shrink 2` |
| Thin stems vanish | `--shrink 0` |
| Specks / lost tiny parts | raise / lower `--min-area` |
| Still wrong | edit a black and white mask (white = keep) and pass `--mask mask.png` |

Coordinates are in input pixels. For `grabcut`, draw the box tight around the subject, not the whole photo. Try up to three fixes. If it is still wrong, show Sam the check image, say which area is failing, and ask what to keep or remove.

## 2. Convert
```
python3 scripts/sprite.py convert work/*.png --out sprites --size 128 --polish --accents cream,orange
```
- Sizes: plants and trees 128, birds and animals 64, tool icons 32. Pixel-style characters for a game are 16x32 and drawn by hand. A painted character mock-up can be converted with `--uniform` (see below) when the game wants a bigger sprite, for example 72 for the ranger in Ngahere Quest.
- Convert everything that shares a screen in ONE command so it shares a palette (default 48 colours).
- A sheet laid out in rows and columns: `--grid 2x2` (it cuts along the emptiest gaps). Check no subject got sliced. Messy layouts: crop each subject into its own file.
- A sheet where the figures do not sit on a tidy grid (walk cycles, mixed layouts): `--grid auto` finds each figure and numbers them in reading order (rows, then left to right). Check the count matches what you expect.
- Animation frames of one character (walk, run, idle): add `--uniform`. Every frame gets the same scale, the head is lined up and the feet sit on the bottom edge, so the character never changes size or wobbles between frames. Use `--grid auto --uniform` for a whole walk sheet in one command. Without `--uniform` each frame is fitted to the size on its own and a wide stride shrinks the whole character.
- `--polish` is for foliage only. Leave it off for tools, animals and objects.
- `--accents` picks flower and berry colours to make pop: cream, orange, red, purple, blue. Choose from what the plant really has. If branches change colour, drop that accent.

## 3. Review
Look at the preview before sending. Check: identifying features still readable (leaf shape, flower, bark), no freckly highlights, no colour bleed. Send the preview and the PNGs, and say plainly what is still rough.

## Style rules
- One light source, top left. Coloured outlines, never flat black.
- Never mix pixel sizes on one screen: draw each asset at its final size instead of scaling it.

## Refining
When Sam gives feedback that should apply every time, propose an update to this skill.
