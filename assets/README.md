# Ngahere Quest: pixel assets (draft v1)

All sprites are code-drawn true pixel art: transparent PNG, binary alpha (no anti-aliasing), one shared 66-colour palette,
1px outline (dark brown X for animals and objects, dark green K for plants, dark navy J for aquatic), top-left light.

## Density
Art is drawn at 2x Stardew density. One map tile = 32x32 px. The ranger is 40x72 including padding (about 2 tiles tall).
Render with `image-rendering: pixelated` and scale by whole numbers only.

## Anchors
Sprite frames have a 2px empty margin. Anchor bottom-centre (feet or base) to the tile position.
Trees use a fixed origin across their 3 frames (0 idle, 1 shake right, 2 shake left), so swap frames in place with no offset.

## Folders
characters (ranger, 4 directions x 4 frames), bosses (Rat King), pests (8), critters (11), weeds (10), seedlings (potted and planted),
tiles (9 seamless 32x32), objects (trees, plants, buildings, props, grasses), ui (tap marker, arrow, bubble, 6 tool icons).

`manifest.json` lists every asset with name, category, file, dimensions, frames and status.
Per-stage manifests (manifest_stage1..7a.json) keep extra fields such as buff days and weed zones.

## Notes
- Water has 2 frames (water_0, water_1). Swap every ~0.5s.
- Ultra rare trees (kauri, tanekaha) have sparkles baked in. Kārearea glow is not a separate overlay yet.
- Stream-bank and grass-to-path edge tiles are not drawn. Layer tiles and carex_edge instead.
