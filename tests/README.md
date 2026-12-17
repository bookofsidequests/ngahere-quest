# Browser tests (Playwright, headless Chromium)

These are the checks used while building. They load the game from a local server and poke the real page, so they double as examples of the debug hooks.

```
cd /home/user/ngahere-quest
python3 -m http.server 8123 &        # the tests expect http://localhost:8123 (it can die between turns: restart it)
cd tests && node boot.js             # run any test from this folder
```

Needs `playwright` (`require('playwright')` must resolve). Screenshots go to `tests/shots/` (not committed).

| File | What it checks |
| --- | --- |
| `boot.js` | The game loads, sprites load, no console errors |
| `walk.js` | Starts a game and walks, so the 8 frame ranger walk cycle runs |
| `irrigation_rules.js` | The moisture rules: best gaps grow fully, too far apart goes thirsty, too close goes soggy |
| `irrigation_ui.js` | Buy the tank and irrigation at the order board, set a dial, spray a zone (needs the dry ticket: the test sets it) |
| `benches.js` | Bench steps: gating on irrigation, buying both steps, pot counts, zone moisture on the new pots, old 12 pot saves |
| `tradescantia.js` | Barberry is gone, tradescantia and blackberry exist with sprites, 19 foes, weeds placed on the ngahere map |
| `spray_tickets.js` | The three spray tickets count and unlock, and the controller rows lock and unlock |
| `debug_tickets.js` | The debug menu ticket shortcuts |
| `pressure_messages.js` | The morning pest pressure line, locked and unlocked |
| `hunt_layouts_bot.js` | A greedy bot beats all three Stoat Queen hunt layouts (plain node, no browser) |
| `dig_out.js` | Dig a planted plant out of a restoration zone: pot it up (x1.5 when grown) or keep the seed, sell the potted plant, and opened stages stay open |
| `daily_weeds.js` | After the Rat King weeds grow daily (4 ngahere cap 12, 3 awa cap 8), not before, not on paths, and they survive save and reload |
| `update_banner.js` | The title screen update banner: hidden when current or offline, shown when `version.json` is newer, and Update now reloads |
| `visit_ping.js` | The anonymous visit log: off by default, one ping per visit with a stable random id, never in debug or with Do Not Track |
| `visit_script.js` | Runs the Apps Script in node with fake Google services: repeats within 20 minutes skipped, bad ids refused, daily cap enforced (plain node) |
| `bench_pots_tap.js` | Every nursery pot (including the bench step ones) is hit by a tap on its sprite, not the shed or order board, and pot 23 can be walked up to |
| `mahoe_regrow.js` | The tutorial mahoe seed (the only mahoe on the ground) grows back about 40% a night after the Rat King, never before |
| `grove_trees.js` | The grown forest: one planted species at a time grows into a seed tree, and all of them can be shaken again every new day |
| `lib.js` | Helpers: `helpers(page)` gives `settle`, `tapWorld`, `go`, `battleBtn` |

Useful debug hooks on the page: `NQ.S` (state), `NQ.G.approach(entity)`, `NQ.G.processNight()`, `NQ.G.night()`, `NQ.G.newDay()`, `NQ.G.maps`, `NQ.G.countWeeds(res)`, `NQ.G.bumpTicket(zone, n)`, `NQ.tix()`. Add `?debug` to the URL for the Debug menu (it never saves).

Note: the page now ships with the real visit log address. Tests that open the game without `?debug` and without stubbing it (for example `daily_weeds.js`) would add rows to the real Sheet if the network lets them through. The cloud sandbox blocks that host, but on a normal machine route `**/script.google.com/**` to a stub first.
