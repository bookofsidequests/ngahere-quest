# Ngahere Quest

A small 8-bit native conservation game. Collect seeds, spot critters, pull weeds, restore the ngahere.

**Play:** https://bookofsidequests.github.io/ngahere-quest/ (best on a phone; it autosaves so you can play in sittings)
A printable QR card is in [`share.html`](share.html).

## How it plays

- **Tap the ground to walk, tap things to use them.** Desktop click works the same way.
- Start in the nursery (a short tutorial), then head into the ngahere for your first seed.
- The work day runs 7:30am to 4:00pm in about 15 real minutes. The clock pauses while you read, use menus or sit in a battle screen, but each battle action costs a few game minutes. At 4pm you are sent home and the night happens whether you are ready or not.
- Pot a seed, water it, then **Knock off work**. Watered seeds germinate overnight. Rarer seeds take longer (common 1 night, rare 2, ultra rare 3).
- Find all 12 native seeds: shake the trees, search the ground, and spot critters for buffs.
- Weeds and pests have battle screens. Each enemy has its own set of options: a best tool, slower and riskier "in a pinch" options that cost more energy, and decoys. The wrong tool can make some weeds spread.
- Won battles often drop loot: snacks, fertiliser, speed grow, or a battle boost (pocket whetstone: next hit +1 damage, grippy gloves: next action cannot fumble, lolly: next action is free). Boosts are used from the battle menu. Your first win always drops one.
- Energy drains as you walk, fight, plant, water and shake trees. At zero you pass out, even mid-battle, and wake at the shed minus your buffs and some loot. Knock off work refills it. You can eat a snack in a battle or from the Pouch (+2 energy, you restock to 3 each morning, and apples turn up on the ngahere floor), and lunch at the shed (once a day) or a lost lunchbox in the ngahere gives a small boost.
- Critters are shy: only 2 or 3 are out each day (and the ones you keep missing get a boost), a faint twinkle hints where one hides, each sits somewhere different, you only see one when you are nearly on top of it, and it slips away if you do not tap it quickly. Many pests ambush you from ferns, tussock and carex that rustle as you approach.
- Rats are the constant enemy. Each seedling has 3 hearts: rats that get past your traps chew them overnight, and at zero the seedling dies (you get the seed back). Clearing rats from the ngahere means fewer raiders.
- Rabbits chew seedlings too, but only get in through holes in the nursery fence. They gnaw new holes over time, so walk the fence and tap broken panels to mend them. Chewed seedlings recover if left alone.
- The Rat King only comes out of his den once the whole ngahere is done: all 12 seedlings up, all 11 critters in your field guide, and every kind of pest and weed (19 in all) beaten at least once. The Guide and the banner show your progress. Any nursery pest you have not met yet gets a nudge to turn up, so you cannot get stuck waiting.
- The final fight: He telegraphs each move (summon rats, swarm charge, cheese cannon). Traps catch charging rats, a fence blocks one attack, the spray bottle scatters the swarm, you can boot a rat back at him, and two or more traps can be sprung together.
- Sound is off by default (toggle on the title screen or HUD). The game autosaves to this device's browser storage (when you knock off work, change area or finish an action). Use Continue on the title screen to resume. Clearing site data or switching browser starts fresh.

## Chapter 2: the restoration plot

After the Rat King, a fence comes down at the east end of the ngahere's mid path and the restoration plot opens. It has 16 cells in four stages (pioneers, understorey, canopy, shade layer). The loop is: beat three nasty weeds, clear the plot in one move at the planning table, plant out your grown seedlings, spread mulch, set the edge traps, and release the plants as weeds creep back each night. A stage unlocks once enough plants in the stage before are established (planted, two nights in, not choked by weeds). Progress shows on the Restoration tab of the Guide. Tap a planted patch and choose **Dig it out** to lift a plant (1 energy) and put something else in. You can pot it up in an empty nursery pot as a grown plant, worth more the longer it was in the ground (x1 seedling, x1.15 sapling, x1.3 young tree, x1.5 grown plant, `MATURITY` in `js/game.js`; the usual price drop for repeat sales still applies), or just keep the seed. A stage that has been reached stays open even after you dig plants out.

- State lives in `S.c2` (created with defaults if a save does not have it, so old saves load fine). The rules are in the "CHAPTER 2" block of `js/game.js`, the stage and species tables are `N.C2` and `N.SEEDS2` in `js/data.js`, and the map is `N.buildPlot` in `js/maps.js`.
- The four shade seeds (kawakawa, patē, whauwhaupaku, kōtukutuku) are pickups in the ngahere that only appear once chapter 2 is open. They are not part of `N.SEEDS`, so the chapter 1 counts stay at 12.
- Placeholder art for now: the plot reuses existing tiles and sprites, and the shade seedlings borrow chapter 1 pictures.
- The shade house: a small map through a gate in the west fence of the nursery (opens after the Rat King), 8 extra pots (pot slots 12 to 19, which are added to `S.pots` once chapter 2 opens). Kawakawa and patē only grow there. Any ordinary seedling can start there but has to be moved to an open nursery pot for two nights to harden off before it can be planted out. Rats and rabbits can not get in, and flies and mildew are about 1.5 times as likely.
- Not built yet: the new biome, and real art.

## Run it locally

No build step. Any static server works:

```
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` straight from disk also works, apart from the "Save certificate" button.

## Hosting

GitHub Pages, deployed from the root of `main`. Push to `main` and it is live.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Page shell: canvas, HUD, dialogs, battle UI, title screen |
| `css/style.css` | All UI styling |
| `js/assetlist.js` | Generated list of sprite names to preload |
| `js/data.js` | Species, critters, weeds, pests, tool pairings, text |
| `js/util.js` | RNG, asset loader, tiny generated sprites, sound |
| `js/maps.js` | Nursery and ngahere layouts |
| `js/ui.js` | Dialogs, menus, field guide, pouch, ending certificate |
| `js/music.js` | Synthesised music (nursery, ngahere, battle, Rat King, ending) and ambient birds, stream and wind |
| `js/battle.js` | The one reusable battle screen (weeds, pests, Rat King) |
| `js/game.js` | State, tap-to-move, interactions, day cycle |
| `assets/` | The pixel sprite pack (see `assets/README.md`) |
| `qr.png`, `share.html`, `tools/make_qr.py` | QR code for the link |
| `tools/bump_version.py` | Cache-busting version stamp (run before each push) |
| `tools/convert_rat_king.py` | Builds the Rat King battle sprite and dialogue portrait from the approved mock-up cut-out in `tools/rat_king_source/` |
| `tools/convert_critters.py` | The shared sprite converter: shrinks a cut-out, keeps a small palette, cleans outlines and stray pixels |
| `tools/cut_*_sheet.py`, `tools/*_source/` | Cut-outs from the mock-up sheets (critters, weeds, pests, plants, scenery, icons, effects) and the scripts that made them |
| `tools/convert_player.py`, `tools/fix_player_eyes.py`, `tools/convert_battle_player.py` | The conservationist: 16 walk frames, the front-view face, and the battle pose |
| `tools/make_conservationist.py`, `tools/make_nz_possum.py`, `tools/fix_mockup_critters.py` | Older helpers, superseded by the mock-up conversions above (kept for history) |

## Art pipeline

The art started as a generated pack and was then replaced, piece by piece, with pixel-art mock-up sheets converted by the scripts in `tools/`. Each sheet is cut into single sprites (saved in a `tools/*_source/` folder), then `tools/convert_critters.py` shrinks them to game size. Run from the repo root.

- **Map and battle pairs:** weeds and pests have a small sprite for the map (`name_small.png`) and a big one for battles and the Guide.
- **Seed trees:** each has three frames, and the shake frames are the first frame with the canopy shifted a pixel each way.
- **Item icons:** `assets/gen/*.png` override the little icons that used to be drawn in code (`js/util.js`). Rust, mildew and fly overlays for infected pots are `assets/gen/fx_*.png`.
- After adding or renaming PNGs, regenerate `js/assetlist.js`, then run `python3 tools/bump_version.py`.

## Cache busting

Scripts, styles and sprites carry a `?v=` stamp so phones always load the latest build. Run `python3 tools/bump_version.py` before each push.

## Rendering notes

- Art is drawn at 2x Stardew density: one tile is 32x32 px.
- The canvas uses `image-rendering: pixelated` and scales by whole numbers only (the scale is chosen per screen so pixels stay crisp).
- Sprites are anchored bottom centre and y-sorted so the player walks behind trees.

## Tuning

Everything balance-related is in `js/data.js` (germination nights, buff days, enemy health, tool pairings) and the top of `processNight()` in `js/game.js` (rat raids, overnight problems).

## Testing shortcuts

Add `?debug` to the link (for example `.../ngahere-quest/?debug`) and a yellow Debug button appears in game. It can jump straight to the Rat King, hand out every tool and seed, germinate everything, refill energy, or spot every critter. For chapter 2 it can jump to the restoration plot or the shade house, grow the four shade seeds, run a night on the plot, or fill and finish the whole plot. Debug games never write to the save.

## Sound

All sound is generated in code with the Web Audio API (no audio files). It is off until the player taps Sound. Music volume is `bus.gain` and ambience is `ambBus.gain` near the top of `setup()` in `js/music.js`; the tunes are the `TRACKS` tables in the same file.

### Chapter 2, phase 3: the grown forest and the awa

- Finish all four stages and get every patch to 0 weeds, then knock off for the night. The plot transforms in place into mature forest.
- The east edge of the grown forest opens onto the awa (stream and wetland map).
- Four new critters: korimako, kotare (common), weta (rare), puriri moth (ultra rare). They reuse older buff effects.
- New pests in the awa: stoats and a feral cat. They do not count towards the chapter 1 totals.
- Debug menu: "finish the plot and grow the forest", "go to the awa", "spot the four new critters".
- Art is placeholder for the new critters and pests (`tools/make_c2_placeholders.py`) until Elliot's sheets arrive.

### Part A art (Elliot)

`tools/cut_partA_sheet.py` slices `tools/partA_source/sheet.png` into `assets/plot/`: plot tiles, growth stages, mulch, gates, shade house, shade pots, stage medals and the certificate. In the game now: plot tiles, young-stage growth pictures, mulch heap, the four shade seedling pots and the stage medals in the Guide. Cut but not wired yet: gates, shade house, mesh tiles, vines, mulch bag, certificate.

`tools/cut_shade_parts.py` slices the shade house parts sheet into `assets/shade/`. The shade house map now uses its soil floor, cloth wall panels, posts, bench and props. Gates, the corner and the two whole-room pictures are cut but not used yet.

`tools/cut_partB_sheet.py` slices Elliot's Part B sheet: the four new critters and the stoat replace the placeholders, the sheet water tiles are not used, the game keeps the original pack water, and the awa scenery lives in `assets/awa/`. Not used yet: bank tiles, bridge, gate, gravel, forest floor, the spread-wing moth. Still needs art: the feral cat.

### Selling plants

After the Rat King, tap a grown plant in a nursery or shade house pot and choose Sell. The seed is used up, so you find another (seed trees can be shaken again and seeds regrow on the forest floor). Common pays $6, rare $14, ultra rare $30; selling the same species again in one day pays less (down to a quarter). Chapter 1 progress is kept. Spend money at the order board by the shed: e-bike ($200, about a third faster, and it carries one plant a day to the restoration zone) or ute ($600, nearly twice as fast). Chapter 2 (restoration plot and shade house) opens once the Rat King is beaten, so you can clear and prepare the plot. Planting out needs wheels: an e-bike (one plant a day) or a ute (no limit). Saves from before this change that already unlocked chapter 2 keep it. Placeholder board art.

### Riding

Once you own an e-bike or ute a Ride button appears (Hop off when mounted). While riding you move faster (e-bike a third, ute 70%), wandering pests and ambush clumps leave you alone, and you cannot collect, fight, plant, water or open chests (tap anything and it says to hop off first). The order board and the knock off bench still work. The Ride button is hidden in the nursery and the shade house, and you hop off automatically when you walk into either. Art: `tools/cut_vehicles.py` cuts the vehicle sheet (it has a checkerboard baked in) into `assets/vehicles/`.

Debug menu extras: give $1000, fill the nursery with grown plants (for selling), get the e-bike, get the ute.

### The grown forest

When the plot transforms, the planting grid disappears and the whole map becomes dense forest with a dirt trail west to east (to the awa). Each morning there is a 70% chance that one of the species you planted has grown into a tree somewhere in the forest (`S.c2.grove`). Shake it for seeds like any seed tree (seeds are renewable after the Rat King).

When a weed spreads in battle, a copy of it now pops up beside it on the battle screen (up to two) and its health bar grows by half its starting health, and the same number of new weeds appear on the map afterwards. Running away does not stop the spread.

### Wetland seeds (chapter 3, first part)

Four wetland seeds are collectable in the awa (placeholder art): pūrei and tī kōuka are shaken, swamp astelia clumps are shaken for their berries, and kahikatea cones are far too high, so you need the pole snips from the chest on the north bank of the awa first. The seeds grow in nursery pots like the others and can be sold, but they are flagged `wet` and cannot go in the dry restoration plot. The wetland zone itself is not built yet. Planned: it also accepts harakeke, hukihuki, pukatea and mānuka.

### The wetland zone (level 2 restoration)

A second restoration zone off the north-east of the awa, over the river by the wooden bridge, behind a fence that comes down when all four wetland seeds have germinated (or been sold or planted), all four chapter 2 critters are spotted, and the stoat and feral cat are in the field guide. It runs on the same rules as the dry plot (`zoneDefaults`, `ZONES` in game.js, state in `S.c3`): clear it, mulch, traps, release, planting out needs the e-bike or ute. The zone has a river running west to east through the middle, a bridge near the door and six patches on each bank (twelve in all). Three stages: edge and shelter (pūrei, tī kōuka, harakeke, mānuka, need 3), damp understorey (swamp astelia, hukihuki, need 2), swamp canopy (kahikatea, pukatea, need 2). The three nasty weeds are two crack willows and a blackberry (placeholder art, the pole snips work on willow). Wetland species cannot go in the dry plot and the other way round for the dry only species. The Guide has a Wetland tab. Debug menu: "Wetland: go to the wetland zone". The boss is not built yet.

### The Stoat Queen (level 2 boss): three hunts on their own maps

When every stage of the wetland zone is established (`S.c3.done`) a lair appears at the north-east with a `!`. Tapping it takes you to the first of three small hunt maps (progress in `S.c3.boards`): the reed maze, the pack and the cat, then the Queen. The layouts are ASCII in `P.LAYOUTS` (`js/puzzle.js`): `#` hedge, `R` rock, `T` fixed tunnel trap, `S` stoat, `Q` Queen, `C` cat, `P` your start. `N.buildHunt` builds the map, and `enterHunt`, `startHunt`, `huntAct`, `huntDraw` in game.js run it. The rules are pure functions in puzzle.js. No saving happens on a hunt map, walking a hunt map costs no energy, and passing out, clocking out or knocking off ends the hunt first.

- Step based: the creatures take one step each time you take a step (or press Wait). No timer.
- The tunnels are fixed. You carry limited lures, fence panels and a dog that barks things one step away. Pick one from the panel and tap a tile right next to you.
- Stoats smell a lure from five tiles, walk to it and eat it (then need the next lure in range). With nothing to smell the pack nose about with the odd wander step. A creature that steps on a tunnel is caught.
- Fences block stoats, not the cat. The Queen will not enter a tunnel while any of her pack is free and ignores lures beside a tunnel, so lead the pack in first.
- Every layout was checked with a simple bot (lay lures along the shortest path to the tunnel) and wins with 5 to 9 lures.
- Restart resets the round, Hint shows the tip, Leave goes back to the wetland. After the third hunt she is recovering and cannot be fought again (`S.c3.bossDone`).

Debug menu: "Wetland: finish the zone and face the Stoat Queen puzzle", or jump straight into any hunt with "Stoat Queen: hunt 1 / 2 / 3".

The debug menu (`?debug`) is grouped by stage: Chapter 1, Selling and vehicles, Chapter 2 restoration plot and shade house, Chapter 2 forest and awa, Level 2 wetland zone, and the three Stoat Queen hunts. Headings are `{ header: ... }` items in `debugMenu` (game.js).

### The wetland grows up

After the third hunt is won (`S.c3.bossDone`) a "Years later..." scene turns the wetland zone into swamp forest (`S.c3.transformed`, `applyWetTransform`): the planting grid, traps and planning table go, both banks become dense forest with a trail along each, and the lair stays. Each morning a planted species can appear as a seed tree among them (`growGrove(ZONES.wet)`, saved in `S.c3.grove`), the same as the dry plot. Debug: "Wetland: turn it into a swamp forest now".

Debug menu also has "Play the restoration plot transformation" and "Play the wetland transformation": each sets up a fully planted, weed free zone and plays the Years later scene so you can watch it without grinding. The scenes are `playPlotTransform` and `playWetTransform` in game.js, shared with the real game.

## Nursery irrigation (water tank, irrigation, zone spray)

After the Rat King you can sell plants and spend money at the order board. Two nursery upgrades are there: a **water tank** ($120) and then **irrigation** ($250). Once irrigation is in, tap the tank (or the controller box in the shade house) to set how often each zone is watered: the dry bench (left), the wet bench (right) and the shade house.

- Each pot holds moisture from 0 to 3. A watering fills it to 3, each night a zone loses some (dry 1, wet 3, shade 1.5), and seeds only grow while the pot still has moisture. So each zone has one best gap (dry every 3 days, wet every day, shade every 2). These are game numbers in `IRR` in `js/game.js`.
- Too far apart and pots go thirsty (growth stalls). Too close and the soil is still damp when the water comes again, which can bring pests (flies, liverwort, and mildew in the shade house). The morning report says what each zone did, and the controller shows last night's reading.
- **Spray tickets (achievements):** each zone's spray is locked until you earn that zone's ticket by weeding. **Dry zone:** 30 weeds beaten with hand tools only (by hand, loppers, silky saw, pole snips). **Wet zone:** 50 weeds beaten with the weed eater, baking soda or cut and paste gel, and clearing a restoration zone in one go counts as 1. **Shade house:** 80 weeds beaten with the loppers or the silky saw. A battle can count towards more than one zone. Progress shows in the Guide and on the controller. Goals live in `TICKETS` in `js/game.js`, tickets in `S.tickets`, counts in `S.stats.cnt`.
- When mildew or flies build up, the controller has a **Spray the whole zone** button ($8): a sweep with the spray bottle clears every sick pot in that zone and protects them for a few nights.
- Hand watering still works and old saves are unaffected. Debug menu: "Nursery: buy the tank and irrigation", "give every zone mildew and flies", "run a night now".

### More nursery pots (bench steps)

Two steps at the order board, each needs irrigation first and step 2 needs step 1: **Bench step 1 ($150)** and **Bench step 2 ($300)**. Each adds four open nursery pots (two on the dry bench, two on the wet bench) for 20 in all, plus the 8 in the shade house. They sit on the same sprinklers as the rest of their bench, so a zone keeps one watering gap.

- Pot slots 20 to 27 (`BENCH_STEPS`, `BENCH_ZONE` in `js/game.js`; positions in `N.buildNursery`). Slots 12 to 19 stay the shade house. `isShadeSlot(i)` replaces the old `i >= 12` checks. `S.benches` (0, 1 or 2) says how many steps are owned, and `ensurePots(28)` adds the blank pots lazily, so old saves load as before.
- New pots are hardening off targets, rat and rabbit targets and sellable like the rest. Prices and the number of pots are by feel, so tune from play.
- Debug menu: "Nursery: buy the tank, irrigation and both bench steps". Test: `tests/benches.js`.

### Updates signup (Google Sheet)

`updates.html` is a small signup form (linked from `share.html`) that posts to a Google Apps Script web app, which appends the email to a private Google Sheet ("Ngahere Quest updates signups" in Sam's Drive). The script is `docs/mailing-list/apps_script.gs`: paste it into the Sheet's own script editor, deploy as a web app (Execute as me, access Anyone), and put the URL in `SIGNUP_URL` in `updates.html`. Until `SIGNUP_URL` is set the form says signups are not switched on. The Sheet id and every address stay out of the repo. Updates are sent by hand from the Sheet (bcc, with a way to be removed).

### Tradescantia replaces barberry (14 Dec)

The chapter 1 barberry weed is now tradescantia (`tradescantia` in `js/data.js`): a soft mat you roll up by hand (best), loppers and spray only slow it, and the weed eater leaves scraps that root and spread. Same ngahere spots and the same slot in the 19 foes. Art is cut from Elliot's mock-up by `tools/cut_tradescantia.py` (source `tools/weed_source/tradescantia_sheet.png`). Old saves carry a seen or learned barberry over (`S.seen` and `S.learned`). The wetland blackberry keeps the old prickly barberry fight as its own entry. The old barberry sprites are still in `assets/weeds/` but unused.

## Daily weeds (after the Rat King)

Once the Rat King is beaten, new weeds sprout in random open spots every morning: about 4 in the ngahere (at most 12 of these daily weeds alive at once) and 3 in the awa once it is open (at most 8). Species are `WEEDS_NGAHERE` and `WEEDS_AWA` in `js/game.js`, placement is `growWeeds()` (not on paths, gravel, water, doorways or right beside you). They are saved like the spread weeds (`sp0.` ids) and count towards the spray tickets the normal way. Chapter 1 before the Rat King is unchanged. Debug menu: "Weeds: grow a day's worth now".

## Update banner

`tools/bump_version.py` also writes `version.json` (the latest version). When the title screen opens, or the tab comes back into view, the page fetches `version.json` (no cache). If it is newer than the version that page loaded (`NQ.VERSION`), a yellow "A new version of Ngahere Quest is ready" banner with an **Update now** button appears above the ranger. The button reloads the game from a fresh address (`?u=<version>`), and saves are kept. Nothing shows when the site is offline or up to date. Test: `tests/update_banner.js`.

## Anonymous visit log (switched on 17 Dec 2026)

The game can log visits to a private Google Sheet, with no names, emails or saves. The first time a device opens the title screen it makes a random 16 character id and keeps it in `localStorage` (`ngq-anon`, separate from the save). Once per visit (not per reload, 30 minute window per tab) the page sends the id, the game version and touch or mouse to a Google Apps Script web app, which adds a row: date, time (NZ), id, version, input. It never runs in `?debug`, when the browser's Do Not Track is on, or while `N.VISIT_URL` is empty, and when it is on the title screen says "Visits are counted anonymously".

It is on now: `N.VISIT_URL` in `js/game.js` holds Sam's deployed web app address. To set it up again (or point it at another Sheet): make a NEW Google Sheet (not the signups one), Extensions > Apps Script, paste `docs/visit-log/apps_script.gs`, Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone), copy the web app URL into `N.VISIT_URL` near the top of `js/game.js`, then run `python3 tools/bump_version.py` and push. "Anyone" only means anyone can send a visit to the web address (the players' browsers have to); nobody can read the Sheet through it. The URL is public once it is in the repo, so someone could post junk rows, which is why the script logs the same device only once every 20 minutes and stops at 2000 rows a day (`MIN_GAP_SECONDS` and `DAILY_CAP` at the top of the script). If junk still gets through, deploy a new version and change the URL.

Handy Sheet formulas (put them on a second tab, with the log on `Sheet1`): total visits `=COUNTA(Sheet1!C2:C)`, different devices `=COUNTUNIQUE(Sheet1!C2:C)`, visits and devices per day `=QUERY(Sheet1!A2:C,"select A, count(C), count(C) group by A label count(C) 'Visits'")` (use `COUNTUNIQUE` per day with a pivot table if you want exact unique devices per day), and versions in use `=QUERY(Sheet1!D2:D,"select D, count(D) group by D")`. To see what the log is doing on any device, open the game with `?visitcheck` on the address: the title screen then says "Visit log: sending...", "sent", "off (Do Not Track...)" or "FAILED to send" (it also ignores the once-per-visit limit, though the Sheet script still logs a device once every 20 minutes). Sam's Sheet ("Ngahere Quest AnonVisitLog") also has a **Summary** tab, added on 17 Dec 2026: totals (visits, different devices, today), a per day table, a last 14 days table that feeds a column chart of visits and different devices, a chart of visits by game version and a touch or mouse pie. It is all formulas reading `Sheet1`, so leave `Sheet1` as the first tab (the script writes to the first tab). Test: `tests/visit_ping.js`.
