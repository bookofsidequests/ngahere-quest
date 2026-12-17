'use strict';
/* game.js: state, renderer, tap-to-move, interactions, the day cycle, and boot. */
(function (N) {
  var T = N.T, $ = function (id) { return document.getElementById(id); }, ui = N.ui;
  var cv = $('game'), g = cv.getContext('2d');
  N.VISIT_URL = 'https://script.google.com/macros/s/AKfycbxZxbTubtbJu1BfqBM6VZ6AnS_v2M0GHREofbNhKiC_yIu-lyFAVTbavQu9224nzP24og/exec';   // paste the web app URL from docs/visit-log/apps_script.gs here to switch the anonymous visit log on
  var G = N.G = { map: null, maps: {}, t: 0, cam: { x: 0, y: 0 }, player: null, follower: null, mode: 'title', Z: 1, LW: 0, LH: 0,
    busy: false, pending: null, marker: null, noEnc: 0, tNow: 0, hudT: 0 };
  var S = null; // game state (also N.S)

  // ================= STATE =================
  function newState(name) {
    var pots = []; for (var i = 0; i < 12; i++) pots.push({ seed: null, prog: 0, germ: false, water: 0, over: false, fert: false, prob: null, hp: 3 });
    return { name: name, day: 1, map: 'nursery', tools: {}, seeds: [], got: {}, fert: 0, speed: 0, pots: pots, traps: [false, false, false, false],
      buffs: {}, spotted: {}, seen: {}, learned: {}, stage: 0, potsOut: false, denOpen: false, won: false, energy: 12, maxEnergy: 12, lunchDay: 0, cuppaDay: 0, tiredDay: 0, critMiss: {}, snacks: 3, clock: 450, jokeN: {}, boosts: { whetstone: 0, gloves: 0, sweet: 0 },
      stats: { weeds: 0, pests: 0, trapped: 0, shakes: 0 }, hints: {}, shedGift: false };
  }
  N.spotCount = function () { return N.CRITTERS.filter(function (c) { return S.spotted[c.id]; }).length; };   // chapter 1 critters only
  N.seedsFound = function () { return N.SEEDS.filter(function (s) { return S.got[s.id]; }).length; };   // the four chapter 2 shade seeds are not counted
  // selling: rarer plants pay more, and selling the same species again in one day pays less
  var PRICE = { common: 6, rare: 14, ultra: 30 }, RIDES = { ebike: { name: 'E-bike', cost: 200, sub: 'A third faster. Carries one plant a day to the restoration zone.' }, ute: { name: 'Ute', cost: 600, sub: 'Nearly twice as fast, and it hauls plants for big restoration jobs.' } };
  function priceOf(id, bonus) { var n = (S.soldToday && S.soldToday[id]) || 0; return Math.max(1, Math.round(PRICE[N.seed[id].tier] * Math.max(0.25, 1 - 0.25 * n) * (bonus || 1))); }   // bonus: a plant grown on in the ground is worth up to 1.5 times as much
  var MATURITY = [1, 1.15, 1.3, 1.5];   // dug out as a seedling, sapling, young tree or grown plant
  async function sellPlant(e, p) {
    var sd = N.seed[p.seed], pr = priceOf(sd.id, p.bonus);
    if (!S.won) { ui.toast(sd.maori + ' is up and thriving. Keep your plants until the ngahere is restored. Selling opens after the Rat King.', 3600); return; }
    var ch = await ui.choose(sd.maori + ' is up and thriving', 'Sell it, or keep growing it. If you sell, the seed goes with it. Find another to grow more.', [
      { value: 'sell', label: 'Sell for $' + pr, sub: N.TIER[sd.tier].label + (p.bonus > 1 ? ', grown on in the ground (x' + p.bonus + ')' : '') + (S.soldToday && S.soldToday[sd.id] ? ', price down: you already sold one today' : ''), icon: sd.sprite },
      { value: 'keep', label: 'Keep it', sub: 'Leave it in the pot.' }]);
    if (ch !== 'sell') return;
    S.money = (S.money | 0) + pr; S.soldIds = S.soldIds || {}; S.soldIds[sd.id] = true; S.soldToday = S.soldToday || {}; S.soldToday[sd.id] = (S.soldToday[sd.id] || 0) + 1;
    p.seed = null; p.prog = 0; p.germ = false; p.prob = null; p.water = 0; p.fert = false; p.hp = 3; p.shaded = false; p.hard = 0; p.bonus = 0;   // the seed is used up
    N.audio.play('good'); N.spend(0.25); ui.hud();
    ui.toast('Sold ' + sd.maori + ' for $' + pr + '. Seed trees and the forest floor grow more every day.', 3600);
    if (!S.hints.sold) { S.hints.sold = true; await ui.say(['Your first sale! Money builds up in the corner of the screen.', 'Spend it at the order board by the shed. An e-bike gets you around faster.']); }
  }
  // chapter 2 opens once the Rat King is beaten AND you own the ute to haul plants out to the restoration zone
  function checkC2Unlock() {
    var c = c2(); if (c.unlocked || !S.won) return false;   // the plot and the shade house open once the Rat King is beaten; planting out needs wheels
    c.unlocked = true; c2(); refreshOcc(); return true;
  }
  function toggleRide() {
    if (!S.ride) return;
    if (G.riding) { G.riding = false; ui.toast('Hopped off. You can collect and fight again.', 2200); }
    else if (G.map.id === 'shade' || G.map.id === 'nursery') { ui.toast('No riding in the ' + (G.map.id === 'shade' ? 'shade house' : 'nursery') + '. Hop on outside.', 2800); return; }
    else if (G.battle || N.battleActive()) return;
    else { G.riding = true; G.player.path = []; ui.toast('Riding the ' + (S.ride === 'ute' ? 'ute' : 'e-bike') + '. No collecting, fighting or planting until you hop off.', 3400); }
    ui.hud();
  }
  async function tapOrderBoard() {
    var m = S.money | 0;
    var items = Object.keys(RIDES).map(function (k) { var r = RIDES[k]; return { value: k, icon: 'vehicles/' + k + '_right_0', wideIcon: true, label: r.name + ' ($' + r.cost + ')', sub: S.ride === k ? 'You own this one.' : r.sub, disabled: S.ride === k || m < r.cost || (k === 'ebike' && S.ride === 'ute') }; });
    var q = irrState();
    items.push({ header: 'Nursery upgrades' });
    items.push({ value: 'tank', label: 'Water tank ($' + TANK_COST + ')', sub: q.tank ? 'You own this one.' : 'A big tank beside the shed. The water for irrigation.', icon: 'gen/watertank', disabled: q.tank || m < TANK_COST });
    items.push({ value: 'pipes', label: 'Irrigation ($' + PIPES_COST + ')', sub: q.pipes ? 'You own this one.' : (q.tank ? 'Pipes and sprinklers for the dry, wet and shade zones. Set how often each is watered.' : 'Needs the water tank first.'), icon: 'gen/sprinkler', disabled: q.pipes || !q.tank || m < PIPES_COST });
    var bs = benchSteps();
    BENCH_STEPS.forEach(function (b, k) { items.push({ value: 'bench' + (k + 1), label: 'Bench step ' + (k + 1) + ' ($' + b.cost + ')', sub: bs > k ? 'You own this one.' : (!q.pipes ? 'Needs irrigation first.' : (bs < k ? 'Needs bench step ' + k + ' first.' : 'Four more nursery pots, two on each bench, on the same sprinklers.')), icon: 'seedlings/pot_empty', disabled: bs > k || !q.pipes || bs < k || m < b.cost }); });
    var ch = await ui.choose('Order board. You have $' + m, 'Sell grown plants to the nursery trade, then spend it here.', items);
    if (ch === 'tank') { S.money = m - TANK_COST; q.tank = true; N.audio.play('good'); ui.hud(); await ui.say(['A water tank! It goes in beside the shed.', 'Next up is irrigation, to run pipes from it out to your benches.']); return; }
    if (ch === 'pipes') { S.money = m - PIPES_COST; q.pipes = true; N.audio.play('good'); ui.hud(); await ui.say(['Irrigation is in! Sprinklers now cover the dry bench, the wet bench and the shade house.', 'Tap the water tank to set how often each zone is watered. They all dry out at different speeds, so watch what your pots do and adjust.', 'Too long between waterings and the pots go thirsty. Too soon and the soil stays damp, which invites flies, mildew and moss. Your morning report tells you how each zone went.', 'If mildew or flies build up, the same panel can spray the whole zone. But each zone\'s spray is locked until you earn its spray ticket by weeding. Check the Guide to see what each zone needs.']); return; }
    if (ch === 'bench1' || ch === 'bench2') { var st = BENCH_STEPS[ch === 'bench1' ? 0 : 1]; S.money = m - st.cost; S.benches = ch === 'bench1' ? 1 : 2; ensurePots(28); refreshOcc(); N.audio.play('good'); ui.hud(); await ui.say(['New bench pots are in, two on the dry bench and two on the wet bench.', 'They run on the same sprinklers as the rest of their bench, so each zone keeps its own watering gap.' + (ch === 'bench1' ? ' A second step is on the order board when you want more.' : ' That is every pot the nursery has room for.')]); return; }
    if (!ch) return; var r = RIDES[ch]; S.money = m - r.cost; S.ride = ch; N.audio.play('good'); ui.hud(); await ui.say(['You bought the ' + r.name.toLowerCase() + '. Tap Ride to hop on.', 'It is quick, but you cannot collect, fight, plant or water while you ride. Hop off to get stuff done.']);
    if (ch === 'ute') await ui.say(S.won ? 'The ute is loaded up and ready to haul plants. Carry as many out to the restoration plot as you like.' : 'A ute can haul a lot of plants. Finish restoring the ngahere and the restoration plot opens up.');
    else if (ch === 'ebike') await ui.say(S.won ? 'Wheels! The e-bike can carry one plant a day out to the restoration plot. A ute would carry as many as you like.' : 'Nice wheels. Once the ngahere is restored you can haul one plant a day out to the restoration plot.');
  }

  // ================= NURSERY IRRIGATION =================
  // A water tank, then irrigation: three zones (dry bench, wet bench, shade house), each watered every X days by itself.
  // Each pot holds moisture (0 to 3). The sprinklers fill a pot to 3, each night a zone loses some (its evaporation), and a seed only grows
  // while its pot still has moisture. So every zone has one best interval, which is 3 divided by how fast it dries (dry 3 days, wet 1 day, shade 2 days).
  // Too far apart and pots go thirsty. Too close and the soil is still damp when the water comes again, which invites pests. The player works it out.
  var CAP = 3, IRR = { dry: { name: 'Dry zone', evap: 1 }, wet: { name: 'Wet zone', evap: 3 }, shade: { name: 'Shade house', evap: 1.5 } };
  // Bench steps: extra open nursery pots, bought after irrigation. Each step adds two dry bench pots (left) and two wet bench pots (right).
  var BENCH_STEPS = [{ cost: 150, slots: [20, 21, 22, 23] }, { cost: 300, slots: [24, 25, 26, 27] }], BENCH_ZONE = { 20: 'dry', 21: 'dry', 22: 'wet', 23: 'wet', 24: 'dry', 25: 'dry', 26: 'wet', 27: 'wet' };
  var TANK_COST = 120, PIPES_COST = 250, SPRAY_COST = 8, SPRAY_HIGH = 3;
  // spray tickets: one per irrigation zone, each earned by a different kind of weeding (an achievement, no quiz). A weed counts when the right tools were used in the fight.
  // Clearing a restoration zone in one go counts as 1 for the wet zone.
  var TICKETS = {
    dry: { goal: 30, how: 'weeds beaten with hand tools only (by hand, loppers, silky saw, pole snips)' },
    wet: { goal: 50, how: 'weeds beaten with the weed eater, baking soda or cut and paste gel (clearing a restoration zone counts as 1)' },
    shade: { goal: 80, how: 'weeds beaten with the loppers or the silky saw' } };
  N.TICKETS = TICKETS;
  function tix() {   // the tickets earned, with older saves carried over (the first version had a single ticket that became the dry zone one)
    if (!S.tickets) S.tickets = { dry: !!S.sprayTicket, wet: false, shade: false };
    if (!S.stats.cnt) S.stats.cnt = { dry: S.stats.hand || 0, wet: 0, shade: 0 };
    return S.tickets;
  }
  N.tix = function () { return S ? tix() : {}; };
  async function bumpTicket(z, n) {
    var t = tix(), c = S.stats.cnt, tk = TICKETS[z]; if (t[z]) return;
    c[z] = (c[z] || 0) + n;
    if (c[z] >= tk.goal) { t[z] = true; N.audio.play('win'); await ui.say([IRR[z].name + ' spray ticket earned! ' + tk.goal + ' ' + tk.how + '.', 'You can use the ' + IRR[z].name.toLowerCase() + ' spray now. Tap the water tank once the irrigation is in.']); }
    else if (c[z] % 10 === 0) ui.toast(IRR[z].name + ' spray ticket: ' + c[z] + ' of ' + tk.goal + '.', 3000);
  }
  async function countWeeds(res) {
    if (!res || !res.uses) return; var u = res.uses;
    if (res.hand) await bumpTicket('dry', 1);
    if (u.weed_eater || u.baking_soda || u.gel) await bumpTicket('wet', 1);
    if (u.loppers || u.silky_saw) await bumpTicket('shade', 1);
  }
  function irrDefaults() { return { tank: false, pipes: false, every: { dry: 0, wet: 0, shade: 0 }, cnt: { dry: 0, wet: 0, shade: 0 }, last: {} }; }
  function irrState() { return S.irr || (S.irr = irrDefaults()); }
  // slots 0 to 5 the left bench, 6 to 11 the right bench, 12 to 19 the shade house, 20 to 27 the bench steps (see BENCH_STEPS)
  function isShadeSlot(i) { return i >= 12 && i < 20; }
  function potZone(i) { return isShadeSlot(i) ? 'shade' : (i < 6 ? 'dry' : (i < 12 ? 'wet' : (BENCH_ZONE[i] || 'dry'))); }
  function blankPot() { return { seed: null, prog: 0, germ: false, water: 0, over: false, fert: false, prob: null, hp: 3 }; }
  function ensurePots(n) { while (S.pots.length < n) S.pots.push(blankPot()); }   // new slots appear lazily so old saves keep working
  function benchSteps() { return S.benches | 0; }
  function zoneOn(z) { return !!(S.irr && S.irr.pipes && S.irr.every[z] > 0); }
  function wetPot(p) { return p.water > 0 || p.fert || (p.moist || 0) > 0; }
  function sickPots(z) { var o = []; S.pots.forEach(function (p, i) { if (potZone(i) === z && p.seed && (p.prob === 'powdery_mildew' || p.prob === 'sciarid_fly')) o.push(i); }); return o; }
  // at the start of a night: zones that are due get topped up. Returns a little report per zone for the morning clues.
  function irrigate() {
    var out = {}; if (!S.irr || !S.irr.pipes) return out;
    Object.keys(IRR).forEach(function (z) {
      var ev = S.irr.every[z]; if (!(ev > 0)) return;
      var due = (S.irr.cnt[z] % ev) === 0; S.irr.cnt[z]++;
      var r = out[z] = { watered: due, damp: 0, seeded: 0 };
      S.pots.forEach(function (p, i) {
        if (potZone(i) !== z || !p.seed || !potVisible(i)) return;
        r.seeded++;
        if (!due) return;
        if ((p.moist || 0) >= 1) { r.damp++; if (Math.random() < 0.45) p.over = true; }   // watered again while still damp: it can go soggy
        p.moist = CAP;
      });
    });
    return out;
  }
  function readingText(z) {
    var l = S.irr.last[z], t = l === 'thirsty' ? 'Last night: pots went thirsty.' : (l === 'soggy' ? 'Last night: the soil was still damp.' : (l === 'good' ? 'Last night: looked just right.' : 'No reading yet.'));
    var sick = sickPots(z).length; if (sick) t += ' ' + sick + ' sick pot' + (sick > 1 ? 's' : '') + (sick >= SPRAY_HIGH ? ', pressure is high.' : '.');
    return t;
  }
  async function tapController() {
    var q = irrState();
    if (!q.pipes) { await ui.say(q.tank ? 'The water tank is full. Buy the irrigation at the order board to run pipes and sprinklers to the benches.' : 'You need a water tank first.'); return; }
    var zones = ['dry', 'wet'].concat(S.c2 && S.c2.unlocked ? ['shade'] : []), here = G.map.id === 'shade' ? ['shade'] : ['dry', 'wet'];
    var items = [{ header: 'Water each zone every...' }];
    zones.forEach(function (z) { var ev = q.every[z]; items.push({ value: 'set:' + z, label: IRR[z].name + ': ' + (ev ? 'every ' + (ev > 1 ? ev + ' days' : 'day') : 'off'), sub: readingText(z), icon: 'gen/drop' }); });
    items.push({ header: 'Spray the whole zone ($' + SPRAY_COST + ')' });
    here.forEach(function (z) { var n = sickPots(z).length, ok = tix()[z], tk = TICKETS[z]; items.push({ value: 'spray:' + z, label: IRR[z].name + (n ? ': ' + n + ' sick' : ': nothing to treat'), sub: !ok ? 'Locked. Earn this zone\'s spray ticket: ' + tk.goal + ' ' + tk.how + ' (' + Math.min(tk.goal, S.stats.cnt[z] || 0) + ' so far).' : (n ? 'One go clears mildew and flies and keeps them off for a few nights.' : 'No mildew or flies in this zone.'), icon: 'ui/tool_spray_bottle', disabled: !ok || !n || (S.money | 0) < SPRAY_COST }); });
    var ch = await ui.choose('Irrigation controller', 'Each zone dries out at its own speed. Watch what the pots do and find the best gap.', items);
    if (!ch) return;
    var z = ch.split(':')[1];
    if (ch.indexOf('set:') === 0) {
      var v = await ui.choose(IRR[z].name + ': water every...', null, [0, 1, 2, 3, 4].map(function (n) { return { value: 'n' + n, label: n ? (n === 1 ? 'Every day' : 'Every ' + n + ' days') : 'Off', sub: n ? '' : 'No watering. Hand watering still works.', icon: 'gen/drop' }; }));
      if (v) { q.every[z] = +v.slice(1); q.cnt[z] = 0; N.audio.play('good'); ui.toast(IRR[z].name + (q.every[z] ? ': every ' + (q.every[z] > 1 ? q.every[z] + ' days' : 'day') + ', starting tonight.' : ': off.')); }
    } else if (ch.indexOf('spray:') === 0) await sprayZone(z);
  }
  // one click treats the whole zone: a little sweep with the spray bottle, then every sick pot is clear and protected for a few nights
  async function sprayZone(z) {
    var ents = G.map.ents.filter(function (e) { return e.type === 'pot' && potZone(e.slot) === z && !isHidden(e); }).sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    if (!ents.length || (S.money | 0) < SPRAY_COST) return;
    S.money -= SPRAY_COST; ui.hud(); G.busy = true; G.player.path = [];
    var mx = 0, my = 0; ents.forEach(function (e) { mx += e.x; my += e.y; }); G.camFocus = { x: G.player.x, y: G.player.y }; G.camTarget = { x: mx / ents.length, y: my / ents.length - 20 };
    await N.sleep(450);   // let the camera glide over first
    var sp = G.spray = { t0: performance.now(), dur: 900 + ents.length * 260, ents: ents, done: {} }, cleared = 0;
    N.audio.play('water');
    try {
      while (performance.now() - sp.t0 < sp.dur) {
        var idx = Math.floor(Math.min(1, (performance.now() - sp.t0) / sp.dur) * ents.length);
        for (var k = 0; k < idx; k++) if (!sp.done[k]) { sp.done[k] = performance.now(); var p = S.pots[ents[k].slot]; if (p.prob === 'powdery_mildew' || p.prob === 'sciarid_fly') { p.prob = null; cleared++; } if (p.seed) p.safe = 4; }
        await N.sleep(40);
      }
      for (var k2 = 0; k2 < ents.length; k2++) if (!sp.done[k2]) { sp.done[k2] = performance.now(); var p2 = S.pots[ents[k2].slot]; if (p2.prob === 'powdery_mildew' || p2.prob === 'sciarid_fly') { p2.prob = null; cleared++; } if (p2.seed) p2.safe = 4; }
      await N.sleep(500);
    } finally { G.spray = null; G.camTarget = 'player'; G.busy = false; }
    N.audio.play('good'); ui.toast(IRR[z].name + ' treated: ' + cleared + ' pot' + (cleared === 1 ? '' : 's') + ' cleared. Protected for a few nights.', 3200);
  }
  function sprayDraw(cx, cy) {
    var sp = G.spray; if (!sp) return;
    var now = performance.now(), age = now - sp.t0, n = sp.ents.length, pos = Math.min(n - 1, Math.min(1, age / sp.dur) * n), k = Math.floor(pos), f = pos - k;
    var a = sp.ents[k], b = sp.ents[Math.min(n - 1, k + 1)], x = a.x + (b.x - a.x) * f - cx, y = a.y - 30 + (b.y - a.y) * f - cy;
    sp.ents.forEach(function (e, i) {   // droplets falling on pots the spray has passed
      if (!sp.done[i]) return; var t = (now - sp.done[i]) / 700; if (t > 1) return;
      for (var j = 0; j < 6; j++) { g.fillStyle = 'rgba(190,235,255,' + (1 - t).toFixed(2) + ')'; g.fillRect(Math.round(e.x - cx - 12 + j * 5), Math.round(e.y - cy - 36 + t * 26 + (j % 2) * 5), 2, 3); }
      g.fillStyle = 'rgba(255,255,255,' + (1 - t).toFixed(2) + ')'; g.fillRect(Math.round(e.x - cx - 1), Math.round(e.y - cy - 46 - t * 8), 3, 3);
    });
    for (var j = 0; j < 10; j++) {   // the mist cloud
      var ph = age / 150 + j * 1.9, r = 6 + (j % 3) * 4 + Math.sin(ph) * 2;
      g.fillStyle = 'rgba(205,238,255,' + Math.max(0.1, 0.5 - j * 0.04).toFixed(2) + ')'; g.beginPath(); g.arc(x + Math.sin(ph * 1.3) * 18, y + 6 + ((age / 60 + j * 7) % 22), r, 0, 7); g.fill();
    }
    var ib = N.IMG['ui/tool_spray_bottle']; if (ib) g.drawImage(ib, Math.round(x - 18), Math.round(y - 30 + Math.sin(age / 90) * 2));
  }
  function germCount() { var sold = Object.keys(S.soldIds || {}).filter(function (id) { return !N.seed[id].shade && !S.pots.some(function (p) { return p.seed === id && p.germ; }) && !(S.c2 && S.c2.cells.some(function (c) { return c.st === 'planted' && c.sp === id; })); }).length; return Math.min(12, sold + S.pots.filter(function (p) { return p.germ && !N.seed[p.seed].shade; }).length + (S.c2 ? S.c2.cells.filter(function (c) { return c.st === 'planted' && !N.seed[c.sp].shade; }).length : 0)); }   // planted-out seedlings still count
  // the chapter 2 critters reuse the effects of older buffs: korimako shows seeds like tui, kotare clears snails like the duck, weta gives pickups like moko, puriri speeds germination like pekapeka
  var ALIAS = { tui: ['korimako'], duck: ['kotare'], moko: ['weta'], pekapeka: ['puriri'] };
  function buff(id) { if (!S) return false; if (S.buffs[id] > 0) return true; var al = ALIAS[id]; return !!al && al.some(function (a) { return S.buffs[a] > 0; }); }
  // ---- energy: walking, fighting, planting and so on all wear you down ----
  // ---- the work day: 7:30am to 4:00pm, 15 real minutes. Paused while reading, in menus and in battle screens;
  // each battle action costs a few game minutes instead. ----
  var CLOCK_RATE = 510 / 900, DAY_START = 450, DAY_END = 960;   // game minutes per real second, 7:30am, 4:00pm
  N.passTime = function (mins) { if (S) S.clock += mins; };
  N.clockText = function () {
    var m = Math.floor(S.clock), h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'pm' : 'am', h12 = h % 12 || 12;
    return h12 + ':' + (mm < 10 ? '0' : '') + mm + ap;
  };
  function checkTired() {
    if (S.energy <= 0.06) { S.faint = true; return; }
    if (S.energy < 3 && S.tiredDay !== S.day) { S.tiredDay = S.day; ui.toast('Running low on energy! Have lunch at the shed or knock off work before you pass out.', 3400); }
  }
  N.spend = function (n) {
    if (!S || !n) return;
    S.energy = Math.max(0, S.energy - n);
    checkTired(); ui.hud();
  };
  N.exhausted = function () { return S && S.energy <= 0.01; };
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ================= CANVAS / SCALE =================
  function resize() {
    var dpr = window.devicePixelRatio || 1, cw = cv.clientWidth || window.innerWidth, ch = cv.clientHeight || window.innerHeight;
    cv.width = Math.max(1, Math.round(cw * dpr)); cv.height = Math.max(1, Math.round(ch * dpr));
    // integer device pixels per art pixel, so pixel art stays crisp at any screen size
    var short = Math.min(cw, ch), tiles = short < 520 ? 9.5 : (short < 800 ? 12 : 16); // tiles along the short side
    G.Z = Math.max(1, Math.round((short / (tiles * T)) * dpr));
    G.LW = Math.ceil(cv.width / G.Z); G.LH = Math.ceil(cv.height / G.Z);
  }
  window.addEventListener('resize', resize);

  // ================= MAP / PLAYER =================
  function mapNow() { return G.map; }
  function refreshOcc() { for (var k in G.maps) G.maps[k].rebuildOcc(); }
  function potVisible(slot) { if (isShadeSlot(slot)) return !!(S.c2 && S.c2.unlocked && S.pots[slot]); if (slot >= 20) return !!(S.potsOut && S.pots[slot] && BENCH_STEPS.some(function (b, k) { return benchSteps() > k && b.slots.indexOf(slot) >= 0; })); return S.potsOut || (slot === 0 && S.stage >= 4); }   // pots 12 to 19 are in the shade house, 20 and up are bench steps
  function initWorld() {
    G.maps.nursery = N.buildNursery(); G.maps.ngahere = N.buildNgahere(); G.maps.plot = N.buildPlot(); G.maps.shade = N.buildShade(); G.maps.awa = N.buildAwa(); G.maps.wet = N.buildWet();
    G.maps.nursery.ents.forEach(function (e) {
      if (e.type === 'pot') e.hidden = function () { return !potVisible(e.slot); };
      if (e.type === 'trap') e.hidden = function () { return S.stage < 8; };
    });
    G.maps.shade.ents.forEach(function (e) { if (e.type === 'pot') e.hidden = function () { return !potVisible(e.slot); }; });
    refreshOcc();
    G.map = G.maps.nursery;
    G.player = { x: G.map.start[0] * T + 16, y: G.map.start[1] * T + 28, dir: 'down', path: [], anim: 0, moving: false };
    G.follower = { x: G.player.x - 20, y: G.player.y, flip: false };
    hookCritters(G.maps.ngahere); hookCritters(G.maps.plot); hookCritters(G.maps.awa);
    placeCritters(); placeCritters2(); spawnDaily(true);
  }
  function hookCritters(m) {   // critters only show when you are close, and not while they are out of sight for the day
    m.ents.forEach(function (e) {
      if (e.type === 'critter') e.hidden = function () { return !e.present || e.coolT > 0 || Math.hypot(e.x - G.player.x, e.y - G.player.y) > (S.spotted[e.critter] ? 3.2 : REVEAL[N.critter[e.critter].tier]) * T; };
    });
  }
  // Critters are shy: not all are out each day, you only see one when nearly on top of it,
  // and it slips away after a few seconds if you do not tap it.
  var REVEAL = { common: 3.4, rare: 2.5, ultra: 1.7 };   // tiles
  var WINDOW = { common: 6.5, rare: 5, ultra: 3.5 };   // seconds before it flits off
    function moveCritter(e, avoidCurrent) {
    var opts = e.spots.filter(function (c) { return !(avoidCurrent && c[0] === e.tx && c[1] === e.ty); });
    var c = opts[Math.floor(Math.random() * opts.length)];
    e.tx = c[0]; e.ty = c[1]; e.x = c[0] * T + T / 2; e.y = c[1] * T + 30;
  }
  // Only a few critters are out each day (a daily budget of 2 or 3), picked by rarity weight,
  // with a boost for ones that have been missing for days so every critter turns up eventually.
  var WEIGHT = { common: 3, rare: 2, ultra: 1 };
  function placeCritters() {
    S.critMiss = S.critMiss || {};
    var all = G.maps.ngahere.ents.filter(function (e) { return e.type === 'critter' && e.spots; });
    var budget = 2 + (Math.random() < 0.5 ? 1 : 0), chosen = {};
    for (var k = 0; k < budget; k++) {
      var pool = all.filter(function (e) { return !chosen[e.critter]; });
      var total = 0, wts = pool.map(function (e) { var w = WEIGHT[N.critter[e.critter].tier] + 3 * (S.critMiss[e.critter] || 0); total += w; return w; });
      var r = Math.random() * total, pick = pool[pool.length - 1];
      for (var i = 0; i < pool.length; i++) { r -= wts[i]; if (r <= 0) { pick = pool[i]; break; } }
      chosen[pick.critter] = true;
    }
    all.forEach(function (e) {
      moveCritter(e, false);
      e.present = !!chosen[e.critter];
      S.critMiss[e.critter] = e.present ? 0 : (S.critMiss[e.critter] || 0) + 1;
      e.coolT = 0; e.revealT = 0;
    });
  }
  // chapter 2: one or two of the four new critters are out each day, across the transformed forest and the awa
  function placeCritters2() {
    S.critMiss = S.critMiss || {};
    var all = []; ['plot', 'awa'].forEach(function (id) { G.maps[id].ents.forEach(function (e) { if (e.type === 'critter' && e.spots) all.push(e); }); });
    if (!all.length) return;
    var budget = 1 + (Math.random() < 0.5 ? 1 : 0), chosen = {};
    for (var k = 0; k < budget && k < all.length; k++) {
      var pool = all.filter(function (e) { return !chosen[e.critter]; });
      var total = 0, wts = pool.map(function (e) { var w = WEIGHT[N.critter[e.critter].tier] + 3 * (S.critMiss[e.critter] || 0); total += w; return w; });
      var r = Math.random() * total, pick = pool[pool.length - 1];
      for (var i = 0; i < pool.length; i++) { r -= wts[i]; if (r <= 0) { pick = pool[i]; break; } }
      chosen[pick.critter] = true;
    }
    all.forEach(function (e) { moveCritter(e, false); e.present = !!chosen[e.critter]; S.critMiss[e.critter] = e.present ? 0 : (S.critMiss[e.critter] || 0) + 1; e.coolT = 0; e.revealT = 0; });
  }
  function updateCritters(dt) {
    if ((G.map.id !== 'ngahere' && G.map.id !== 'plot' && G.map.id !== 'awa') || G.busy || ui.blocking) return;
    G.map.ents.forEach(function (e) {
      if (e.type !== 'critter') return;
      if (e.coolT > 0) { e.coolT -= dt; return; }
      if (isHidden(e)) { e.revealT = 0; return; }
      e.revealT = (e.revealT || 0) + dt;
      if (e.revealT > WINDOW[N.critter[e.critter].tier] * (S.spotted[e.critter] ? 1.6 : 1)) {
        e.revealT = 0; e.coolT = 15; moveCritter(e, true);
        if (!S.spotted[e.critter]) ui.toast('Something slipped away into the bush...', 1800);
      }
    });
  }
  function isHidden(e) { return e.dead || (e.hidden && e.hidden()); }
  function pcell() { return [Math.floor(G.player.x / T), Math.floor(G.player.y / T)]; }

  // ---- pathfinding: BFS over walkable cells, 8 directions, no corner cutting ----
  var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];
  function bfs(m, sx, sy, goalFn) {
    var W = m.w, prev = new Int32Array(W * m.h).fill(-2), q = [sy * W + sx]; prev[q[0]] = -1;
    for (var qi = 0; qi < q.length; qi++) {
      var cur = q[qi], cx = cur % W, cy = (cur / W) | 0;
      if (goalFn(cx, cy) && qi > 0) { var path = []; while (cur >= 0 && prev[cur] !== -1) { path.push([cur % W, (cur / W) | 0]); cur = prev[cur]; } return path.reverse(); }
      if (qi === 0 && goalFn(cx, cy)) return [];
      for (var d = 0; d < 8; d++) {
        var nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
        if (!m.walk(nx, ny) || prev[ny * W + nx] !== -2) continue;
        if (d >= 4 && (!m.walk(cx + DIRS[d][0], cy) || !m.walk(cx, cy + DIRS[d][1]))) continue;
        prev[ny * W + nx] = cur; q.push(ny * W + nx);
      }
    }
    return null;
  }
  function walkToCell(cx, cy) {
    var m = G.map; if (!m.inb(cx, cy)) return false;
    var pc = pcell();
    var path = bfs(m, pc[0], pc[1], function (x, y) { return x === cx && y === cy; });
    if (!path) { // nearest reachable cell to the tap
      var best = null, bd = 1e9;
      var reach = bfsAll(m, pc[0], pc[1]);
      reach.forEach(function (c) { var d = Math.hypot(c[0] - cx, c[1] - cy); if (d < bd) { bd = d; best = c; } });
      if (!best || bd > 4) return false;
      path = bfs(m, pc[0], pc[1], function (x, y) { return x === best[0] && y === best[1]; });
    }
    G.player.path = path || []; G.pending = null; return true;
  }
  function bfsAll(m, sx, sy) {
    var W = m.w, seen = new Uint8Array(W * m.h), q = [[sx, sy]]; seen[sy * W + sx] = 1;
    for (var qi = 0; qi < q.length; qi++) {
      var c = q[qi];
      for (var d = 0; d < 4; d++) { var nx = c[0] + DIRS[d][0], ny = c[1] + DIRS[d][1]; if (m.walk(nx, ny) && !seen[ny * W + nx]) { seen[ny * W + nx] = 1; q.push([nx, ny]); } }
    }
    return q;
  }

  // ================= ENTITY HELPERS =================
  function sprKey(e) {
    switch (e.type) {
      case 'chest': return e.open ? 'objects/chest_open' : 'objects/chest_closed';
      case 'tree': return e.mature || 'objects/tree_' + e.seed + '_' + treeFrame(e);   // grove shrubs have one picture
      case 'trap': return S.traps[e.slot] ? 'gen/trap_set' : 'gen/trap_spot';
      case 'ptrap': return c2().traps[e.slot] ? 'gen/trap_set' : 'gen/trap_spot';
      case 'pot': return potKey(S.pots[e.slot]);
      case 'pickup': return e.kind === 'seed' ? 'objects/seed_pickup' : (e.kind === 'fert' ? 'gen/fert' : (e.kind === 'lunch' ? 'gen/lunch' : (e.kind === 'snack' ? 'gen/snack' : 'gen/speed')));
      default: return e.img;
    }
  }
  function treeFrame(e) {
    if (!e.shakeT) return 0;
    var t = e.shakeT, f = [1, 2, 1, 2, 1, 2][Math.min(5, Math.floor(t / 0.11))];
    return t > 0.66 ? 0 : f;
  }
  function potKey(p) {
    if (p.prob && N.ENEMIES[p.prob] && N.ENEMIES[p.prob].kind === 'weed') return N.ENEMIES[p.prob].sprite + '_small';   // small plant on the map, big one in battle and the guide
    if (!p.seed) return 'seedlings/pot_empty';
    var sd = N.seed[p.seed];
    if (p.germ) return sd.sprite;
    if (p.prog <= 0) return 'seedlings/pot_empty';
    if (N.TIER[sd.tier].germ === 3 && p.prog >= 2) return 'seedlings/pot_young';
    return 'seedlings/pot_sprout';
  }
  function entRect(e) {
    var im = N.IMG[sprKey(e)]; if (!im) return null;
    return { x: e.x - im.width / 2, y: e.y - im.height + 2, w: im.width, h: im.height, key: sprKey(e) };
  }
  function treeAvailable(e) { return e.type === 'tree' && (!S.got[e.seed] || S.won) && !e.shaken && !(N.seed[e.seed] && N.seed[e.seed].tool && !S.tools[N.seed[e.seed].tool]); }   // no sparkle until you own the tool it needs

  // ================= DRAWING =================
  function drawImg(key, x, y, flip, alpha) {
    var im = N.IMG[key]; if (!im) return;
    var dx = Math.round(x - im.width / 2 - G.cam.x), dy = Math.round(y - im.height + 2 - G.cam.y);
    if (alpha != null) g.globalAlpha = alpha;
    if (flip) { g.save(); g.translate(dx + im.width, dy); g.scale(-1, 1); g.drawImage(im, 0, 0); g.restore(); }
    else g.drawImage(im, dx, dy);
    if (alpha != null) g.globalAlpha = 1;
  }
  var PEST_FACES_RIGHT = {};   // every pest sprite faces left
  function drawEnt(e) {
    var t = G.t / 1000;
    switch (e.type) {
      case 'pot': drawPot(e); return;
      case 'cell': drawCellPlant(e); return;
      case 'critter': drawImg(sprKey(e), e.x, e.y + Math.round(Math.sin(t * 2 + e.tx) * 1.5), false); return;
      case 'wander': {
        var fly = e.enemy === 'wasp' || e.enemy === 'magpie';
        drawImg(sprKey(e), e.x, e.y + (fly ? Math.round(Math.sin(t * 6 + e.tx) * 3) - 8 : 0), !!e.flip !== !!PEST_FACES_RIGHT[e.enemy]);
        return;
      }
      case 'pickup': drawImg(sprKey(e), e.x, e.y + Math.round(Math.sin(t * 3 + e.tx) * 2), false); return;
      case 'den': drawImg('objects/log', e.x, e.y, false); return;
      case 'fence':
        if (e.broken) {   // gnawed through: just the two end posts remain
          var fi = N.IMG['objects/fence'], fdx = Math.round(e.x - fi.width / 2 - G.cam.x), fdy = Math.round(e.y - fi.height + 2 - G.cam.y);
          g.drawImage(fi, 0, 0, 14, fi.height, fdx, fdy, 14, fi.height); g.drawImage(fi, fi.width - 12, 0, 12, fi.height, fdx + fi.width - 12, fdy, 12, fi.height);
        } else drawImg(sprKey(e), e.x, e.y, false);
        return;
      case 'deco': if (e.ambush && Math.hypot(e.x - G.player.x, e.y - G.player.y) < 4.5 * T) { drawImg(sprKey(e), e.x + Math.round(Math.sin(t * 38 + e.tx) * 1.6), e.y, false); return; } drawImg(sprKey(e), e.x, e.y, false); return;
      case 'exit': return;
      default: drawImg(sprKey(e), e.x, e.y, false);
    }
  }
  function drawPot(e) {
    var p = S.pots[e.slot], key = potKey(p);
    drawImg(key, e.x, e.y, false);
    // pests that live on pots: rust, mildew and flies grow with the plant (small seed pot, young plant, hurt plant)
    var st = !p.germ ? 0 : (p.hp >= 3 ? 1 : 2), pyy = e.y - (p.germ ? 26 : 14);
    if (p.prob === 'myrtle_rust') drawImg('gen/fx_rust_' + st, e.x, pyy, false);
    else if (p.prob === 'powdery_mildew') drawImg('gen/fx_mildew_' + st, e.x, pyy, false);
    else if (p.prob === 'sciarid_fly') { var jt = Math.floor(G.t / 140) + e.slot; drawImg('gen/fx_flies_' + st, e.x + ((jt * 7) % 5 - 2), e.y - 34 + ((jt * 3) % 3 - 1), false); }
    if ((p.water > 0 || (p.moist || 0) > 0) && !p.germ) drawImg('gen/drop', e.x + 16, e.y - 36, false);
    if (p.seed && p.hp < 3) { var hh = N.IMG['gen/heart']; for (var hi = 0; hi < p.hp; hi++) g.drawImage(hh, Math.round(e.x - p.hp * 6 + hi * 12 - G.cam.x), Math.round(e.y - 70 - G.cam.y)); }
  }
  var WALK_FPS_MUL = 1.4;   // walk frames per second = 9 * this (was 18, felt too quick)
  function drawPlayer() {
    var p = G.player;
    if (G.riding && S.ride) {   // the ute or e-bike replaces the walking sprite; front and back views have no frames
      var vf = p.moving ? Math.floor(p.anim) % 4 : 0, vk = 'vehicles/' + S.ride + '_' + ((p.dir === 'up' || p.dir === 'down') ? p.dir : p.dir + '_' + vf);
      if (N.IMG[vk]) { drawImg(vk, p.x, p.y, false); return; }
    }
    var frames = { up: 'up', down: 'down', left: 'left', right: 'right' };
    var f = p.moving ? Math.floor(p.anim * WALK_FPS_MUL) % 8 : 0;   // 8-frame walk cycle; WALK_FPS_MUL tunes the cadence (p.anim runs at 9/s)
    drawImg('characters/ranger/' + frames[p.dir] + '_walk_' + f, p.x, p.y, false);
  }
  function drawFollower() {
    var f = G.follower, t = G.t / 1000;
    drawImg('critters/piwakawaka', f.x, f.y - 14 + Math.round(Math.sin(t * 9) * 3), f.flip);
  }

  function drawWorld() {
    var m = G.map, Z = G.Z, LW = G.LW, LH = G.LH, t = G.t;
    g.setTransform(Z, 0, 0, Z, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = '#101a13'; g.fillRect(0, 0, LW, LH);
    // camera
    var mw = m.w * T, mh = m.h * T, p = G.player;
    if (G.camTarget) {   // the camera glides to a spot of interest (the zone being sprayed) and back to the player afterwards
      var cf = G.camFocus || (G.camFocus = { x: p.x, y: p.y }), ct = G.camTarget === 'player' ? p : G.camTarget;
      cf.x += (ct.x - cf.x) * 0.12; cf.y += (ct.y - cf.y) * 0.12;
      if (G.camTarget === 'player' && Math.hypot(p.x - cf.x, p.y - cf.y) < 2) { G.camTarget = null; G.camFocus = null; }
    }
    var tx = (G.camFocus ? G.camFocus.x : p.x) - LW / 2, ty = (G.camFocus ? G.camFocus.y : p.y) - 24 - LH / 2;
    tx = mw <= LW ? (mw - LW) / 2 : Math.max(0, Math.min(mw - LW, tx));
    // let the camera scroll a little past the bottom edge so the button bar never covers map edge tiles
    var padB = Math.ceil((72 + (HUNT && HUNT.ui ? HUNT.ui.offsetHeight + 6 : 0)) * (window.devicePixelRatio || 1) / Z), padT = Math.ceil(112 * (window.devicePixelRatio || 1) / Z); // clear the button bar and the top HUD
    ty = mh + padB + padT <= LH ? (mh - LH) / 2 : Math.max(-padT, Math.min(mh + padB - LH, ty));
    G.cam.x = Math.round(tx); G.cam.y = Math.round(ty);
    var cx = G.cam.x, cy = G.cam.y;
    // tiles
    var x0 = Math.max(0, Math.floor(cx / T)), y0 = Math.max(0, Math.floor(cy / T)), x1 = Math.min(m.w - 1, Math.floor((cx + LW) / T)), y1 = Math.min(m.h - 1, Math.floor((cy + LH) / T));
    var wf = Math.floor(t / 500) % 2;
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var id = m.tile[y * m.w + x], key = id === N.TILE_WATER ? (wf ? 'tiles/water_1' : 'tiles/water_0') : N.TILES[id];
      g.drawImage(N.IMG[key], x * T - cx, y * T - cy);
    }
    if (m.id === 'plot' || m.id === 'wet') drawPlotGround(m, cx, cy);
    if (m.id === 'awa') drawBridge(cx, cy, 14, 8, 3, 4);
    if (m.id === 'wet') drawBridge(cx, cy, 4, 8, 3, 3);
    // glows under pots (frog buff)
    if (buff('pepeketua') && m.id === 'nursery') drawPotGlows(m);
    // entities, y-sorted
    var list = [];
    m.ents.forEach(function (e) {
      if (isHidden(e) || e.type === 'exit') return;
      if (e.x < cx - 140 || e.x > cx + LW + 140 || e.y < cy - 40 || e.y > cy + LH + 190) return;
      list.push({ y: e.y, e: e });
    });
    list.push({ y: p.y, player: true });
    if (buff('piwakawaka')) list.push({ y: G.follower.y + 1, follower: true });
    list.sort(function (a, b) { return a.y - b.y; });
    var _huntDt = (G.t - (G._huntT || G.t)) / 1000; G._huntT = G.t;
    list.forEach(function (it) { if (it.player) drawPlayer(); else if (it.follower) drawFollower(); else drawEnt(it.e); });
    sprayDraw(cx, cy);
    huntDraw(cx, cy, Math.min(0.1, _huntDt));
    if (m.id === 'shade') { g.fillStyle = 'rgba(10,50,30,0.30)'; g.fillRect(0, 0, LW, LH); }   // shade cloth overhead
    drawOverlays(m);
    // light: cool early on, warming up through the afternoon
    var late = Math.max(0, Math.min(1, (S.clock - 840) / 120)), early = Math.max(0, 1 - (S.clock - 450) / 50);
    if (late > 0) { g.fillStyle = 'rgba(255,130,40,' + (late * 0.17).toFixed(3) + ')'; g.fillRect(0, 0, LW, LH); }
    else if (early > 0) { g.fillStyle = 'rgba(120,170,255,' + (early * 0.1).toFixed(3) + ')'; g.fillRect(0, 0, LW, LH); }
    // tap marker
    if (G.marker) {
      var mk = G.marker, age = (t - mk.t) / 1000;
      if (age > 0.6) G.marker = null; else drawImg2('ui/tap_marker_' + (Math.floor(age * 8) % 2), mk.x - 22, mk.y - 22);
    }
  }
  function drawImg2(key, x, y) { var im = N.IMG[key]; if (im) g.drawImage(im, Math.round(x - G.cam.x), Math.round(y - G.cam.y)); }
  function drawPotGlows(m) {
    var a = 0.25 + 0.15 * Math.sin(G.t / 220);
    m.ents.forEach(function (e) {
      if (e.type !== 'pot' || isHidden(e)) return;
      var p = S.pots[e.slot], col = null;
      if (p.prob === 'powdery_mildew') col = '120,220,90'; else if (p.seed && !p.germ && p.water === 0 && !((p.moist || 0) > 0)) col = '90,170,255';
      if (!col) return;
      g.fillStyle = 'rgba(' + col + ',' + a + ')';
      g.beginPath(); g.ellipse(e.x - G.cam.x, e.y - 4 - G.cam.y, 30, 12, 0, 0, 7); g.fill();
    });
  }
  function drawOverlays(m) {
    var t = G.t / 1000, cx = G.cam.x, cy = G.cam.y, p = G.player;
    var tui = buff('tui');
    m.ents.forEach(function (e) {
      if (isHidden(e)) return;
      var im, bob = Math.round(Math.sin(t * 5) * 3);
      if (e.type === 'tree' && treeAvailable(e)) {
        // faint sparkle on shakeable trees
        for (var k = 0; k < 3; k++) {
          var ph = t * 1.6 + k * 2.1 + e.tx, a = Math.max(0, Math.sin(ph));
          if (a > 0.05) { g.globalAlpha = 0.85 * a; g.drawImage(N.IMG['gen/lantern'], Math.round(e.x - 30 + k * 28 + Math.sin(k * 7 + e.ty) * 8 - cx), Math.round(e.y - 90 - k * 12 - cy)); g.globalAlpha = 1; }
        }
        if (tui && Math.hypot(e.x - p.x, e.y - p.y) < 320) drawImg2('ui/arrow_down', e.x - 16, e.y - 150 + bob);
      }
      if (e.type === 'pickup' && e.kind === 'seed') {
        if (tui && Math.hypot(e.x - p.x, e.y - p.y) < 320) drawImg2('ui/arrow_down', e.x - 16, e.y - 66 + bob);
        g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4 + e.tx); g.drawImage(N.IMG['gen/lantern'], Math.round(e.x + 10 - cx), Math.round(e.y - 46 - cy)); g.globalAlpha = 1;
      }
      if (e.type === 'critter' && !S.spotted[e.critter]) {
        g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5 + e.tx); g.drawImage(N.IMG['gen/lantern'], Math.round(e.x + 14 - cx), Math.round(e.y - 44 - cy)); g.globalAlpha = 1;
      }
      if (e.type === 'den' && S.won) drawImg2('ui/bubble_alert', e.x - 17, e.y - 80 + bob);
      if (e.type === 'queenden' && S.c3 && S.c3.done && !S.c3.bossDone) drawImg2('ui/bubble_alert', e.x - 17, e.y - 80 + bob);   // only the arrow before the fight; the ! comes after
      if (e.type === 'fence' && e.broken) drawImg2('ui/bubble_alert', e.x - 17, (e.ty <= 2 ? e.y + 6 : e.y - 78) + bob);
      if (e.type === 'pot' && S.pots[e.slot].prob) { var im2 = N.IMG[sprKey(e)]; drawImg2('ui/bubble_alert', e.x - 17, e.y - im2.height - 30 + bob); }
    });
    // a faint twinkle where a critter is hiding, once you are within a few tiles
    m.ents.forEach(function (e) {
      if (e.type !== 'critter' || !e.present || e.coolT > 0 || !isHidden(e)) return;
      var d = Math.hypot(e.x - p.x, e.y - p.y), near = (N.critter[e.critter].tier === 'ultra' ? 4 : 6.5) * T;
      if (d > near) return;
      var a = (0.25 + 0.3 * Math.sin(t * 4 + e.tx)) * (1 - d / near * 0.6);
      g.globalAlpha = Math.max(0, a); g.drawImage(N.IMG['gen/lantern'], Math.round(e.x - 4 - cx), Math.round(e.y - 22 - cy)); g.globalAlpha = 1;
    });
    // objective arrow
    var tg = objTarget();
    if (tg && tg.map === m.id) {
      var bobA = Math.round(Math.sin(t * 5) * 4), ax, ay;
      if (tg.ent) { var r = entRect(tg.ent); ax = tg.ent.x - 16; ay = (r ? r.y : tg.ent.y - 40) - 38 + bobA; if (tg.ent.type === 'exit') { ax = tg.ent.cells[0][0] * T + T - 16; ay = tg.ent.cells[0][1] * T - 20 + bobA; } }
      if (ax != null) drawImg2('ui/arrow_down', ax, ay);
    }
  }

  // ================= OBJECTIVES =================
  function ent(mapId, id) { return G.maps[mapId].byId(id); }
  function objTarget() {
    if (!S || S.won) return null;
    var st = S.stage, here = S.map;
    function go(mapId, id) { // target on a map; if we are elsewhere, point at the exit
      if (here === mapId) return { map: mapId, ent: ent(mapId, id) };
      return { map: here, ent: ent(here, here === 'nursery' ? 'exit_n' : 'exit_s') };
    }
    if (S.denOpen) return go('ngahere', 'den');
    if (st === 0) return go('nursery', 'chestA');
    if (st === 1) return go('nursery', 'tutWeed');
    if (st === 2 || st === 3) { return S.got.mahoe ? go('nursery', 'pot0') : go('ngahere', 'tutSeed'); }
    if (st === 4 || st === 5 || st === 6) return go('nursery', 'pot0');
    if (st === 7) return go('nursery', 'bench');
    return null;
  }
  N.objectiveText = function () {
    if (!S) return '';
    var holes = S.stage >= 8 && G.maps.nursery ? G.maps.nursery.ents.filter(function (f) { return f.type === 'fence' && f.broken; }).length : 0;
    var base = objectiveBase();
    return holes ? 'Fence broken (' + holes + ' hole' + (holes > 1 ? 's' : '') + '): tap the red ! panels to mend. ' + base : base;
  };
  function objectiveBase() {
    var st = S.stage;
    if (S.won && S.c3 && S.c3.bossDone) return 'Both restorations are done. Explore the forests and the awa, and shake the trees you planted for seed.';
    if (S.won && S.c3 && S.c3.done && !S.c3.bossDone) return 'The wetland is restored! Something stirs in the reeds at the north end. Find the Stoat Queen\'s lair.';
    if (S.won) {   // the banner goes once the player has found the restoration plot or shade house
      var c = c2(); if (!c.unlocked) return 'Ngahere restored! Keep exploring if you like.';
      if (['plot', 'shade', 'awa'].indexOf(S.map) >= 0) c.seen = true;
      if (!c.seen && !S.ride) return 'Ngahere restored! The restoration plot is open at the east end of the mid path. Clear it, then sell plants to buy an e-bike or ute to haul plants out.';
      if (c.seen) return c.transformed ? 'Explore the grown forest and the awa. New critters are about.' : (c.done ? 'The plot is planted. Get every patch to 0 weeds, then knock off.' : (S.ride ? 'Restore the plot: four stages, weed free. The shade house helps.' : 'Clear and prepare the plot. To plant you need an e-bike or ute: sell plants and buy one at the order board.'));
      return 'Ngahere restored! Keep exploring if you like.';
    }
    if (S.denOpen) return 'All 12 seedlings are up! Find the Rat King\'s den at the top of the ngahere.';
    if (st === 0) return 'Walk to the chest by the shed and tap it.';
    if (st === 1) return 'Tap the mossy pot and deal with it. Use the spray bottle.';
    if (st === 2) return 'Go through the gate at the top and find a seed in the ngahere.';
    if (st === 3) return 'Find the glowing seed in the clearing.';
    if (st === 4) return 'Take the seed back to the nursery and tap the empty pot to plant it.';
    if (st === 5) return 'Tap the empty pot by the path to plant your seed.';
    if (st === 6) return 'Tap the pot to water it.';
    if (st === 7) return 'Seeds grow overnight. Tap Knock off work (or the bench) to end the day.';
    var n = N.seedsFound(), gc = germCount();
    if (n < 12) return 'Find the other seeds (' + n + '/12). Shake trees, check the ground, spot critters.';
    var inPouch = S.seeds.length;
    if (inPouch) return 'Plant your seeds in empty pots, water them, set traps, then knock off work. (' + gc + '/12 up)';
    var k = N.kingProgress();
    return 'Restore the ngahere: seedlings ' + gc + '/12, critters ' + k.crit + '/11, pests and weeds beaten ' + k.foes + '/' + k.foesTotal + '.';
  };
  function setStage(n) { if (n > S.stage) { S.stage = n; if (n >= 6) S.potsOut = true; refreshOcc(); ui.hud(); } }
  function hintOnce(key, lines, opt) { if (S.hints[key]) return Promise.resolve(); S.hints[key] = true; return ui.say(lines, opt); }

  // ================= INPUT =================
  function toWorld(clientX, clientY) {
    var r = cv.getBoundingClientRect();
    var lx = (clientX - r.left) * (cv.width / r.width) / G.Z, ly = (clientY - r.top) * (cv.height / r.height) / G.Z;
    return { x: lx + G.cam.x, y: ly + G.cam.y };
  }
  cv.addEventListener('pointerdown', function (ev) {
    if (G.mode !== 'play' || ui.blocking || N.battleActive() || G.busy) return;
    ev.preventDefault();
    onTap(toWorld(ev.clientX, ev.clientY));
  });
  // On phones the click that follows a tap lands on whatever has appeared under the finger. A tap on a pot opens a menu
  // straight away, so that trailing click used to press a menu option before you could see it. Swallow clicks on
  // overlays that arrive right after a tap that started on the game canvas.
  var canvasDown = false, lastCanvasUp = 0;
  cv.addEventListener('pointerdown', function () { canvasDown = true; }, true);
  ['pointerup', 'pointercancel'].forEach(function (t) { window.addEventListener(t, function () { if (canvasDown) { canvasDown = false; lastCanvasUp = performance.now(); } }, true); });
  document.addEventListener('click', function (ev) {
    if (performance.now() - lastCanvasUp < 450 && ev.target.closest && ev.target.closest('.overlay, #dialog, #battle, #modal')) { ev.stopPropagation(); ev.preventDefault(); }
  }, true);
  function entArea(e) { var r = entRect(e); return r ? r.w * r.h : 1e9; }
  function hitEnt(w) {
    var m = G.map, best = null, bestY = -1e9;
    m.ents.forEach(function (e) {
      if (isHidden(e) || e.type === 'deco' || e.type === 'exit') return;
      if (e.type === 'cell') { if (w.x >= e.tx * T && w.x < (e.tx + 2) * T && w.y >= e.ty * T && w.y < (e.ty + 2) * T && e.y > bestY) { bestY = e.y; best = e; } return; }
      var r = entRect(e); if (!r) return;
      var pad = (r.w < 64 && r.h < 80) ? 8 : 0;
      if (w.x < r.x - pad || w.x > r.x + r.w + pad || w.y < r.y - pad || w.y > r.y + r.h + pad) return;
      if (r.w >= 64 || r.h >= 64) { if (!N.opaqueAt(r.key, w.x - r.x, w.y - r.y)) { if (!(pad && 0)) return; } }
      if (e.y > bestY || (e.y === bestY && best && r.w * r.h < entArea(best))) { bestY = e.y; best = e; }   // on a tie the smaller thing in front wins (a pot against the shed)
    });
    return best;
  }
  function onTap(w) {
    G.marker = { x: w.x, y: w.y, t: G.t }; G.lastTap = w;
    N.audio.play('tap');
    if (HUNT && huntTap(w)) return;
    var e = hitEnt(w);
    if (HUNT && (!e || e.type !== 'exit')) e = null;   // during the hunt a tap only walks, apart from the way out
    if (e) { approach(e); return; }
    if (!walkToCell(Math.floor(w.x / T), Math.floor(w.y / T))) ui.toast('You cannot get there.');
  }

  function nearEnt(e) {
    var pc = pcell(), cells = e.cells || [[e.tx, e.ty]];
    if (e.solid || e.adj) return cells.some(function (c) { return Math.max(Math.abs(c[0] - pc[0]), Math.abs(c[1] - pc[1])) <= 1; });
    return Math.hypot(e.x - G.player.x, e.y - G.player.y) < 30;
  }
  function approach(e) {
    var m = G.map;
    if (e.type === 'critter' || e.type === 'wander' || e.type === 'fence') e.adj = !m.walk(e.cx != null ? e.cx : e.tx, e.cy != null ? e.cy : e.ty);
    if (nearEnt(e)) { faceTo(e); G.player.path = []; interact(e); return; }
    var cells = e.cells || [[e.tx, e.ty]], pc = pcell(), path;
    if (e.solid || e.adj) {
      path = bfs(m, pc[0], pc[1], function (x, y) { return cells.some(function (c) { return Math.max(Math.abs(c[0] - x), Math.abs(c[1] - y)) <= 1; }); });
    } else {
      var gx = e.cx != null ? e.cx : e.tx, gy = e.cy != null ? e.cy : e.ty;
      path = bfs(m, pc[0], pc[1], function (x, y) { return x === gx && y === gy; });
    }
    if (!path) { ui.toast('You cannot reach that. Something is in the way.'); return; }
    G.player.path = path; G.pending = e;
  }
  function faceTo(e) {
    var dx = e.x - G.player.x, dy = e.y - G.player.y;
    G.player.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }

  // ================= UPDATE =================
  function update(dt) {
    var m = G.map, p = G.player;
    if (S.faint && !G.busy && !ui.blocking && !N.battleActive()) { passOut(); return; }
    if (!ui.blocking && !G.busy && !S.won && !N.battleActive()) {
      S.clock += dt * CLOCK_RATE;
      if (S.clock >= 930 && !G.warn30) { G.warn30 = true; ui.toast('3:30pm. Half an hour until knock off. Head back to the nursery!', 3600); }
      if (S.clock >= 950 && !G.warn10) { G.warn10 = true; ui.toast('3:50pm. Ten minutes left!', 3000); }
      if (S.clock >= DAY_END) { clockOut(); return; }
    }
    G.noEnc = Math.max(0, G.noEnc - dt);
    G.hudT += dt; if (G.hudT > 0.5) { G.hudT = 0; ui.hud(); }
    // movement along path
    if (p.path.length && !G.busy && !ui.blocking) {
      var n = p.path[0], tx = n[0] * T + 16, ty = n[1] * T + 28, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
      var spd = 118 * (G.riding ? (S.ride === 'ute' ? 1.7 : 1.35) : 1) * (buff('piwakawaka') ? 1.15 : 1) * (S.energy <= 0.01 ? 0.6 : 1), st = spd * dt;
      p.moving = true; p.anim += dt * 9;
      if (d <= st) {
        p.x = tx; p.y = ty; p.path.shift(); onCellEnter();
        if (!p.path.length) { p.moving = false; onArrive(); }
      } else { p.x += dx / d * st; p.y += dy / d * st; }
      if (d > 0.5) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    } else { p.moving = false; }
    // follower
    var f = G.follower, fx = p.x + (p.dir === 'left' ? 22 : -22), fy = p.y + 4;
    if (G.map.id !== (G.followerMap || G.map.id)) { f.x = fx; f.y = fy; }
    f.x += (fx - f.x) * Math.min(1, dt * 4); f.y += (fy - f.y) * Math.min(1, dt * 4); f.flip = fx < f.x - 1 ? false : (fx > f.x + 1 ? true : f.flip);
    G.followerMap = G.map.id;
    G.kingT = (G.kingT || 0) + dt;
    if (G.kingT > 1) { G.kingT = 0; if (!S.denOpen && !S.won && !G.busy && !ui.blocking && !N.battleActive() && S.stage >= 8) checkAllGerminated(); else if (S.won && S.c2 && S.c2.transformed && !(S.c3 && S.c3.unlocked) && !G.busy && !ui.blocking && !N.battleActive() && wetReady()) unlockWet(); }
    updateCritters(dt);
    // entities
    m.ents.forEach(function (e) {
      if (isHidden(e)) return;
      if (e.type === 'wander') updateWander(e, dt, m);
      if (e.type === 'tree' && e.shakeT) {
        e.shakeT += dt;
        if (e.pendingSeed && e.shakeT > 0.7) { var sid = e.pendingSeed; e.pendingSeed = null; giveSeed(sid, true); }
        if (e.shakeT > 0.9) e.shakeT = 0;
      }
    });
    // auto pickups and encounters
    if (!G.busy) {
      m.ents.forEach(function (e) {
        if (G.busy || isHidden(e)) return;
        if (e.type === 'deco' && e.ambush && G.noEnc <= 0 && !G.riding && S.stage >= 3 && Math.hypot(e.x - p.x, e.y - p.y) < 36) { G.player.path = []; ambushFight(e); }
        else if (e.type === 'pickup' && Math.hypot(e.x - p.x, e.y - p.y) < 22) interact(e);
        else if (e.type === 'wander' && G.noEnc <= 0 && !G.riding && Math.hypot(e.x - p.x, e.y - p.y) < 26 && S.stage >= 3) { G.player.path = []; interact(e); }
      });
    }
  }
  function updateWander(e, dt, m) {
    if (e.tgt) {
      var tx = e.tgt[0] * T + 16, ty = e.tgt[1] * T + 30, dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy), st = e.spd * dt;
      if (d <= st) { e.x = tx; e.y = ty; e.cx = e.tgt[0]; e.cy = e.tgt[1]; e.tx = e.cx; e.ty = e.cy; e.tgt = null; e.wait = 0.5 + Math.random() * 2; }
      else { e.x += dx / d * st; e.y += dy / d * st; if (Math.abs(dx) > 0.5) e.flip = dx > 0; }
    } else {
      e.wait -= dt;
      if (e.wait <= 0) {
        var dd = DIRS[Math.floor(Math.random() * 4)], nx = e.cx + dd[0], ny = e.cy + dd[1];
        if (m.walk(nx, ny) && Math.hypot(nx - e.home[0], ny - e.home[1]) <= 3.5) e.tgt = [nx, ny]; else e.wait = 0.3;
      }
    }
  }
  function onCellEnter() {
    var pc = pcell(), m = G.map;
    if (HUNT) huntStep();
    if (m.id !== 'hunt') { S.energy = Math.max(0, S.energy - (m.id === 'ngahere' ? 0.045 : 0.025)); checkTired(); }   // walking the hunt maps is free: the hunt is a puzzle, not a chore
    for (var i = 0; i < m.ents.length; i++) {
      var e = m.ents[i];
      if (e.type === 'exit' && !isHidden(e) && e.cells.some(function (c) { return c[0] === pc[0] && c[1] === pc[1]; })) { changeMap(e); return; }
    }
  }
  function onArrive() {
    var e = G.pending; G.pending = null;
    if (!e || isHidden(e)) return;
    if (nearEnt(e)) { faceTo(e); interact(e); }
    else if (e.type === 'wander') approach(e); // it wandered off: chase it
  }
  async function changeMap(ex) {
    if (G.busy) return; G.busy = true; G.player.path = []; G.pending = null;
    var f = $('fade'); f.classList.add('quick'); f.firstChild.textContent = ''; f.classList.add('on');
    await N.sleep(260);
    endHunt();
    if (ex.to === 'shade' || ex.to === 'nursery') G.riding = false;
    G.map = G.maps[ex.to]; S.map = ex.to; if (ex.to === 'plot' || ex.to === 'shade' || ex.to === 'awa') c2().seen = true; ui.hud(); var p = G.player; N.audio.scene((ex.to === 'plot' || ex.to === 'wet') ? 'ngahere' : (ex.to === 'shade' ? 'nursery' : (ex.to === 'awa' ? 'ngahere' : ex.to)));
    p.x = ex.spawn[0] * T + 16; p.y = ex.spawn[1] * T + 28; p.dir = ex.dir; G.noEnc = 3;
    G.follower.x = p.x; G.follower.y = p.y;
    ui.hud();
    await N.sleep(120); f.classList.remove('on'); await N.sleep(300); f.classList.remove('quick');
    G.busy = false; N.save();
    if (ex.to === 'awa') { await hintOnce('awa', ['The awa, a stream and wetland beyond your forest. New critters live here, and so do stoats and feral cats. They hunt the birds, so set traps and keep your wits about you.']); }
    else if (ex.to === 'wet') { await hintOnce('wet', ['The wetland zone. A boggy clearing where your wetland plants go back into the ground.', 'Beat the three nasty weeds (willow and blackberry) round the edge, then clear and mulch it at the planning table, like the first plot. Pole snips are great on willow.', 'Plant the edge and shelter plants first, then the damp understorey, then the swamp canopy.']); }
    else if (ex.to === 'shade') { await hintOnce('shade', ['The shade house. Shade plants (kawakawa, patē) only grow in here. Everything else can start here too, but must harden off in the open nursery for two nights before planting out.', 'It is humid in here, so flies and mildew love it. Check the pots every day.']); }
    else if (ex.to === 'plot') { await hintOnce('plot', ['The restoration plot. This is where your seedlings go back into the ground for good.', 'First, beat the three nasty weeds round the edge. Then use the planning table to clear the whole plot. Plant the pioneers first: each stage unlocks the next.', 'To haul plants out here you need wheels. An e-bike takes one plant a day, a ute takes as many as you like. Sell plants and buy one at the order board by the nursery shed.']); }
    else if (ex.to === 'ngahere' && S.won) { await hintOnce('c2gate', ['The fence at the east end of the mid path has come down. The restoration plot is through there.']); }
    if (ex.to === 'ngahere') { setStage(3 > S.stage && S.stage === 2 ? 3 : S.stage); await hintOnce('ngahere', ['This is the ngahere, the forest. Seeds, critters and trouble all live here.', 'Glowing seeds lie on the ground. Some trees drop seeds when tapped. Pests wander about: tap them to fight, or keep away.']); }
    else if (S.stage === 4 || (S.stage >= 2 && S.got.mahoe && S.stage < 6 && S.stage !== 5)) { setStage(5); }
  }

  // ================= INTERACTIONS =================
  var TOOL_LINES = {
    spray_bottle: 'Spray bottle. Good for moss, honeysuckle, bindweed, wasps and anything fungal.',
    baking_soda: 'Baking soda. A liverwort killer. Water less afterwards.',
    silky_saw: 'Silky saw. For woody weeds like privet.',
    loppers: 'Loppers. For woolly nightshade and vines like moth plant.',
    weed_eater: 'Weed eater. Loud. Careful: on some weeds it only makes things worse.',
    gel: 'Cut and paste gel. Precise and tidy. Great for climbing asparagus.',
    pole_snips: 'Pole snips. A long pole with a cutter on top. For snipping cones and seed heads from tall trees, like kahikatea.'
  };
  async function interact(e) {
    if (G.busy || ui.blocking) return;
    if (G.riding) { ui.toast('Hop off first. You cannot collect, fight, plant or water from the ' + (S.ride === 'ute' ? 'ute' : 'e-bike') + '.', 3000); return; }
    G.busy = true;
    try {
      switch (e.type) {
        case 'chest': await openChest(e); break;
        case 'pickup': await takePickup(e); break;
        case 'tree': await shakeTree(e); break;
        case 'critter': await spotCritter(e); break;
        case 'weed': await fightWeed(e); break;
        case 'wander': await fightWander(e); break;
        case 'pot': await tapPot(e); break;
        case 'trap': toggleTrap(e); break;
        case 'cell': await tapCell(e); break;
        case 'ptrap': toggleCellTrap(e); break;
        case 'plotsign': await tapPlanning(); break;
        case 'shop': await tapOrderBoard(); break;
        case 'tank': await tapController(); break;
        case 'mulchpile': takeMulch(); break;
        case 'fence': mendFence(e); break;
        case 'shed': await tapShed(); break;
        case 'bench': G.busy = false; await knockOffRequest(); break;
        case 'den': await tapDen(); break;
        case 'queenden': await tapQueen(); break;
      }
    } finally { G.busy = false; ui.hud(); if (!N.battleActive()) N.save(); }
  }

  async function openChest(e) {
    if (e.open) { ui.toast('Empty. Nice chest though.'); return; }
    e.open = true; S.tools[e.tool] = true; N.audio.play('good');
    await ui.say(['You found the ' + N.ACTIONS[e.tool].label + '!', TOOL_LINES[e.tool]], { pic: N.ACTIONS[e.tool].icon, picScale: 2 });
    if (e.id === 'chestA') {
      setStage(1);
      await ui.say(['Weeds and pests have battle screens. Pick the right tool and you win. The wrong tool can make some weeds spread, so check the field guide.', 'See that mossy pot? Give it a go.']);
    }
  }
  async function takePickup(e) {
    e.dead = true; refreshOcc();
    if (e.kind === 'seed') {
      giveSeed(e.seed, false);
      if (e.id === 'tutSeed') {
        setStage(4);
        await ui.say(['Your first seed: ' + N.seed.mahoe.maori + ' (' + N.seed.mahoe.common + ').', 'Back to the nursery with it. Find an empty pot, plant it and water it.']);
      } else { await ui.say(['You found a ' + N.seed[e.seed].maori + ' seed!', N.TIER[N.seed[e.seed].tier].label + ' seed. Take it to the nursery and plant it.'], { pic: N.seed[e.seed].sprite }); }
    } else if (e.kind === 'fert') { S.fert++; N.audio.play('good'); ui.toast('Fertiliser +1'); await hintOnce('fert', ['Fertiliser! Tap a watered pot in the nursery to use it. That pot will grow even if you forget to water tomorrow.']); }
    else if (e.kind === 'snack') { S.snacks = Math.min(9, S.snacks + 1); N.audio.play('good'); ui.toast('Found a snack! (' + S.snacks + ' in your pouch)'); await hintOnce('snack', ['A snack! Open your Pouch and tap Eat one to get +2 energy any time, or eat one mid-battle.']); }
    else if (e.kind === 'lunch') { S.energy = Math.min(S.maxEnergy, S.energy + 3); N.audio.play('good'); ui.toast('A lost lunchbox! +3 energy'); }
    else { S.speed++; N.audio.play('good'); ui.toast('Speed grow +1'); await hintOnce('speed', ['Speed grow! Tap a planted pot in the nursery to take a whole night off its germination.']); }
  }
  function giveSeed(id, announce) {
    S.seeds.push(id); S.got[id] = true; N.audio.play('seed'); ui.hud();
    if (announce) ui.toast('A ' + N.seed[id].maori + ' seed drops out!', 2600);
  }
  async function shakeTree(e) {
    var sd = N.seed[e.seed];
    if (sd.tool && !S.tools[sd.tool]) { ui.toast('The ' + sd.maori + ' cones are far too high to reach. You need a long pole with a cutter.', 3600); return; }
    if (S.got[e.seed] && !S.won) { ui.toast('You already have a ' + sd.maori + ' seed. Let the tree rest.'); return; }   // after the Rat King seeds are renewable
    if (e.shaken) { ui.toast('This tree has nothing more today. Try again after you knock off work.'); return; }
    e.shaken = true; e.shakeT = 0.001; S.stats.shakes++; N.audio.play('hit'); N.spend(1);
    var chance = sd.tier === 'common' ? 1 : (sd.tier === 'rare' ? (buff('kereru') ? 1 : 0.6) : (buff('kereru') ? 0.7 : 0.35));
    if (Math.random() < chance) e.pendingSeed = e.seed;
    else { await N.sleep(900); ui.toast('A few leaves fall. No seed this time. Try again tomorrow.'); }
    if (e.pendingSeed) await N.sleep(1000);
  }
  async function spotCritter(e) {
    var c = N.critter[e.critter], first = !S.spotted[c.id], days = N.TIER[c.tier].buff;
    S.spotted[c.id] = true; S.buffs[c.id] = Math.max(S.buffs[c.id] || 0, days); N.audio.play('spot'); N.spend(0.5);
    applyBuffEffects();
    var lines = [(first ? 'New in your field guide: ' : 'Spotted again: ') + N.critterName(c), c.text];
    if (c.dayJoke) { var jk = S.jokeN['c_' + c.id] || 0; if (jk < c.dayJoke.length) { lines.push(c.dayJoke[jk]); S.jokeN['c_' + c.id] = jk + 1; } }
    lines.push('Buff: ' + c.buff + '\nLasts ' + days + ' day' + (days > 1 ? 's' : '') + '.');
    await ui.say(lines, { pic: c.sprite });
    if (N.spotCount() === 11 && !S.hints.allCritters) { S.hints.allCritters = true; await ui.say('Field guide critter page: complete! Every critter spotted.'); }
  }
  function applyBuffEffects() {
    var ng = G.maps.ngahere, nu = G.maps.nursery;
    function clear(m, kinds) { m.ents.forEach(function (e) { if (e.type === 'wander' && kinds.indexOf(e.enemy) >= 0) e.dead = true; if (e.type === 'deco' && e.ambush && kinds.indexOf(e.ambush) >= 0) e.ambush = null; }); }
    if (buff('karearea')) clear(ng, ['rat', 'magpie']);
    if (buff('kahu')) { clear(ng, ['possum']); clear(nu, ['rabbit']); }
    if (buff('piwakawaka')) clear(ng, ['wasp']);
    if (buff('duck')) S.pots.forEach(function (p) { if (p.prob === 'snail') p.prob = null; });
    refreshOcc();
  }

  // ---- battles ----
  function bgFor() { return (G.map.id === 'nursery' || G.map.id === 'shade') ? 'tiles/mulch_floor' : 'tiles/forest_floor'; }   // the plot uses the forest floor too
  async function fightWeed(e) {
    var res = await N.startBattle(e.enemy, { bg: bgFor() });
    if (res.result === 'faint') return; // you collapse; the pass-out takes over
    if (res.result === 'flee') { G.noEnc = 3; if (res.spread) spreadWeed(e, res.spread); return; }   // run away and it still spreads
    e.dead = true; S.stats.weeds++; refreshOcc(); N.audio.play('good'); await countWeeds(res);
    if (e.id === 'tutWeed') { setStage(2); await ui.say(['Nice work! Now head through the gate at the top of the nursery.', 'Somewhere in the ngahere a seed is waiting. Find it and bring it back.']); }
    if (res.spread) spreadWeed(e, res.spread);
  }
  async function fightWander(e) {
    var res = await N.startBattle(e.enemy, { bg: bgFor() });
    if (res.result === 'faint') return;
    if (res.result === 'flee') { G.noEnc = 6; return; }
    e.dead = true; S.stats.pests++; refreshOcc(); N.audio.play('good');
    if (res.spread) spreadWeed(e, res.spread);
  }
  async function ambushFight(e) {
    if (G.busy || ui.blocking) return;
    G.busy = true;
    try {
      var enemy = e.ambush, clump = (e.img.split('/')[1] || 'clump'); e.ambush = null;
      N.audio.play('bad');
      var res = await N.startBattle(enemy, { bg: bgFor(), intro: cap(N.ENEMIES[enemy].ambush || 'a pest') + ' bursts out of the ' + clump + '!' });
      if (res.result === 'faint') return;
      if (res.result === 'flee') { G.noEnc = 6; return; }
      S.stats.pests++; N.audio.play('good');
      if (res.spread) { var apc = pcell(); spreadWeed({ tx: apc[0], ty: apc[1], enemy: enemy }, res.spread); }   // the ones that spread really do multiply: new weeds appear nearby
    } finally { G.busy = false; ui.hud(); if (!N.battleActive()) N.save(); }
  }
  function assignAmbush() {
    var ng = G.maps.ngahere;
    ng.ents.forEach(function (e) { if (e.type === 'deco') e.ambush = null; });
    var clumps = ng.ents.filter(function (e) { return e.type === 'deco' && !e.dead && /objects\/(fern|carex|tussock|toetoe)$/.test(e.img) && Math.hypot(e.tx - 19.5, e.ty - 31) > 9; });
    for (var i = clumps.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = clumps[i]; clumps[i] = clumps[j]; clumps[j] = t; }
    var plan = [];
    if (!buff('karearea')) plan.push(['rat', 5]);
    if (!buff('kahu')) plan.push(['possum', 3]);
    if (!buff('piwakawaka')) plan.push(['wasp', 3]);
    var k = 0; plan.forEach(function (pl) { for (var n = 0; n < pl[1] && k < clumps.length; n++) clumps[k++].ambush = pl[0]; });
  }
  function mendFence(e) {
    if (!e.broken) {
      var nb = G.maps.nursery.ents.filter(function (f) { return f.type === 'fence' && f.broken; }).length;
      ui.toast(nb ? 'This panel is solid. ' + nb + ' broken panel' + (nb > 1 ? 's' : '') + ' to fix elsewhere.' : 'The fence is solid all the way round. Rabbits hate that.');
      return;
    }
    e.broken = false; N.audio.play('good'); N.spend(0.5);
    var left = G.maps.nursery.ents.filter(function (f) { return f.type === 'fence' && f.broken; }).length;
    ui.toast(left ? 'Fence mended. ' + left + ' more to go.' : 'Fence mended. No more holes!');
  }
  function spreadWeed(e, n) {
    var m = G.map, placed = 0;
    for (var tries = 0; tries < 40 && placed < n; tries++) {
      var cx = e.tx + Math.round((Math.random() - 0.5) * 6), cy = e.ty + Math.round((Math.random() - 0.5) * 6);
      if (!m.walk(cx, cy) || m.t(cx, cy) === N.TILE_WATER || m.t(cx, cy) === 3 || m.t(cx, cy) === 4) continue;
      var pc = pcell(); if (Math.abs(pc[0] - cx) + Math.abs(pc[1] - cy) < 2) continue;
      m.add(N.E('weed', 'weeds/' + e.enemy + '_small', cx, cy, { id: 'sp' + Math.random(), enemy: e.enemy, solid: true })); m.rebuildOcc(); placed++;
    }
    if (placed) ui.toast(cap(N.ENEMIES[e.enemy].name.toLowerCase()) + ' has spread nearby.', 2600);
  }
  function potNeighbours(slot) {
    var room = isShadeSlot(slot) ? G.maps.shade : G.maps.nursery, me = room.byId('pot' + slot), out = [];
    room.ents.forEach(function (e) { if (e.type === 'pot' && e.slot !== slot && !isHidden(e) && Math.abs(e.tx - me.tx) <= 2 && Math.abs(e.ty - me.ty) <= 3) out.push(e.slot); });
    return out;
  }
  function spreadPots(slot, enemy, n) {
    var nb = potNeighbours(slot).filter(function (s) { return !S.pots[s].prob && (enemy !== 'myrtle_rust' || isMyrtle(S.pots[s])); }), placed = 0;
    while (nb.length && placed < n) { var s = nb.splice(Math.floor(Math.random() * nb.length), 1)[0]; S.pots[s].prob = enemy; placed++; }
    if (placed) ui.toast('It has spread to a neighbouring pot.', 2600);
  }

  // ---- pots, traps, shed ----
  async function tapPot(e) {
    var p = S.pots[e.slot];
    if (p.prob) {
      var en = N.ENEMIES[p.prob], res = await N.startBattle(p.prob, { bg: bgFor(), host: p.seed, hostKey: potKey(p) });
      if (res.result === 'faint' || res.result === 'flee') return;
      var was = p.prob; p.prob = null; if (en.kind === 'weed') S.stats.weeds++; else S.stats.pests++;
      N.audio.play('good'); await countWeeds(res);
      if (res.spread) spreadPots(e.slot, was, res.spread);
      return;
    }
    if (!p.seed) {
      if (!S.seeds.length) { ui.toast('An empty pot. Find a seed in the ngahere first.'); return; }
      var inShade = isShadeSlot(e.slot);
      var pick = await ui.choose('Plant which seed?', inShade ? 'The shade house. Shade plants love it here. Everything else must be hardened off in the open before it goes out.' : 'Rarer seeds take more nights to germinate.', S.seeds.map(function (id) {
        var s = N.seed[id], tender = s.strict && !inShade;
        return { value: id, label: s.maori + ' (' + s.common + ')', sub: tender ? 'Needs shade. Plant it in the shade house.' : N.TIER[s.tier].label + ', ' + N.TIER[s.tier].germ + ' night' + (N.TIER[s.tier].germ > 1 ? 's' : ''), icon: s.sprite, disabled: tender };
      }));
      if (!pick) return;
      S.seeds.splice(S.seeds.indexOf(pick), 1); p.seed = pick; p.prog = 0; p.hp = 3; p.shaded = inShade; p.hard = 0; p.bonus = 0; N.audio.play('seed'); N.spend(0.5);
      if (S.stage < 6) { setStage(6); await ui.say(N.seed[pick].maori + ' is planted. Now tap the pot to water it. The rest of your pots are out too.'); }
      else ui.toast(N.seed[pick].maori + ' planted. Water it!');
      return;
    }
    if (p.germ) {
      var gs = N.seed[p.seed];
      if (isShadeSlot(e.slot) && !gs.shade) {   // a normal seedling started in the shade house: move it out to harden off
        var mv = await ui.choose(gs.maori + ' is up', 'Grown in shade, it is soft. Put it in an open nursery pot for two nights to harden off before planting out.', [{ value: 'move', label: 'Move to a nursery pot', sub: 'Needs an empty pot in the nursery.', icon: gs.sprite }]);
        if (mv === 'move') {
          var free = -1; for (var fi = 0; fi < S.pots.length; fi++) if (!isShadeSlot(fi) && potVisible(fi) && !S.pots[fi].seed) { free = fi; break; }
          if (free < 0) { ui.toast('No empty pot in the nursery. Plant something out first.', 3000); return; }
          S.pots[free] = p; S.pots[free].hard = 0; S.pots[e.slot] = blankPot();
          N.audio.play('good'); N.spend(0.25); ui.toast(gs.maori + ' is out in the open. Two nights, then it can go to the plot.', 3200);
        }
        return;
      }
      if (!(p.shaded && !gs.shade && !isShadeSlot(e.slot))) { await sellPlant(e, p); return; }   // grown plants can be sold
      var hardNote = (p.shaded && !gs.shade && !isShadeSlot(e.slot)) ? ' Hardening off: ' + Math.min(2, p.hard || 0) + '/2 nights.' : '';
      ui.toast(gs.maori + (p.hp < 3 ? ' is up but chewed. Health ' + p.hp + '/3. It will recover.' : ' is up and thriving. Nice one!') + hardNote, 3000); return;
    }
    var sd = N.seed[p.seed], left = N.TIER[sd.tier].germ - p.prog;
    if (p.water === 0 && !(S.fert + S.speed)) { waterPot(p); return; }
    var items = [
      { value: 'water', label: p.water === 0 ? 'Water it' : 'Water again', sub: p.water === 0 ? 'Needed every day until it germinates.' : 'Already watered. Overwatering grows liverwort and moss.', icon: 'gen/drop' },
      { value: 'speed', label: 'Speed grow (x' + S.speed + ')', sub: 'Takes a night off right now.', icon: 'gen/speed', disabled: S.speed < 1 },
      { value: 'fert', label: 'Fertiliser (x' + S.fert + ')', sub: p.fert ? 'Already fertilised.' : 'Grows tonight even if it is dry.', icon: 'gen/fert', disabled: S.fert < 1 || p.fert }
    ];
    var ch = await ui.choose(sd.maori + ': ' + left + ' night' + (left > 1 ? 's' : '') + ' to go' + (p.hp < 3 ? ', health ' + p.hp + '/3' : ''), null, items);
    if (ch === 'water') waterPot(p, true);
    else if (ch === 'speed') {
      S.speed--; p.prog++; N.audio.play('seed'); N.spend(0.25);
      if (p.prog >= N.TIER[sd.tier].germ) { p.germ = true; await ui.say(sd.maori + ' bursts into life!'); await checkAllGerminated(); } else ui.toast('Speed grow! One night closer.');
    } else if (ch === 'fert') { S.fert--; p.fert = true; N.audio.play('good'); N.spend(0.25); ui.toast('Fertiliser worked in.'); }
  }
  function waterPot(p, again) {
    if (again && p.water > 0) { p.over = true; ui.toast('Soggy! Overwatering can grow weeds.'); N.audio.play('bad'); }
    else ui.toast('Watered.');
    N.audio.play('water'); N.spend(0.25); p.water = buff('tuna') ? 2 : 1;
    if (S.stage === 6) { setStage(7); }
  }
  function toggleTrap(e) {
    S.traps[e.slot] = !S.traps[e.slot]; N.audio.play(S.traps[e.slot] ? 'good' : 'tap'); if (S.traps[e.slot]) N.spend(0.25);
    ui.toast(S.traps[e.slot] ? 'Trap set. It will catch one rat overnight.' : 'Trap packed away.');
  }
  async function tapShed() {
    if (!S.shedGift) {
      S.shedGift = true; S.fert++; S.speed++; N.audio.play('good');
      await ui.say(['The tool shed. Traps, fence panels, a thermos and half a sandwich.', 'There is a bag of fertiliser and a bottle of speed grow in here too. Take them!'], { pic: 'gen/fert', picScale: 2 });
      await ui.say('Tap a planted pot to use them. You can find more lying around the ngahere.');
    } else if (S.lunchDay !== S.day) {
      S.lunchDay = S.day; S.energy = Math.min(S.maxEnergy, S.energy + 4); N.audio.play('good'); ui.hud();
      await ui.say(N.pick(['Lunch! A cheese sandwich, slightly squashed. Delicious. (+4 energy)', 'Lunch! Leftover pasta, eaten cold on an upturned bucket. (+4 energy)', 'Lunch! A mandarin and half a muesli bar. Peak conservation. (+4 energy)']));
    } else ui.toast('You already had lunch today. The shed is out of sandwiches.');
  }

  // ---- the Rat King ----
  // the level 2 boss: the Stoat Queen, once the wetland zone is fully restored. It is a hunt on the wetland map itself (rules in puzzle.js):
  // creatures take a step each time you do, and you lay lures, fences and tunnel traps beside you to herd them into the tunnels.
  var HUNT = null;
  async function tapQueen() {
    var c = c3(); if (!c.done) return;
    if (c.bossDone) { await ui.say(['The lair is quiet. A very small, very tired voice mutters from the reeds.', '"Go away. I am recovering my strength."']); return; }
    if (HUNT) { ui.toast('The hunt is on! Finish it or tap Leave first.', 2600); return; }
    var bi = c.boards || 0;
    var intros = [
      ['The reeds rustle. Stoats, a whole pack of them, slinking out along the bank.', 'You cannot fight a pack like that. But stoats follow their noses. There is a tunnel trap by the river. Lead them to it with lures.'],
      ['The pack is back, and the feral cat has come with them.', 'The cat follows lures too, and she climbs fences. There are two tunnels now. Use fences to steer the stoats, and the dog if you need to push her.'],
      ['The Stoat Queen steps out of the reeds. Crown of twigs, red cape, sharp eyes.', '"You planted my swamp. You pulled my willows. Now you will leave."', 'She is clever and wary. She will not walk into a tunnel while her pack is free. Catch the pack first.']
    ];
    await ui.say(intros[bi], bi === 2 ? { pic: 'bosses/stoat_queen_portrait' } : undefined);
    await enterHunt(bi);
  }
  async function enterHunt(bi) {
    var f = $('fade'); f.classList.add('quick'); f.firstChild.textContent = ''; f.classList.add('on'); await N.sleep(260);
    G.maps.hunt = N.buildHunt(bi); G.map = G.maps.hunt; var info = G.map.huntInfo;
    G.player.x = info.start[0] * T + 16; G.player.y = info.start[1] * T + 28; G.player.path = []; G.player.dir = 'right'; G.riding = false;
    G.follower.x = G.player.x; G.follower.y = G.player.y; G.noEnc = 9999; refreshOcc(); ui.hud();
    startHunt(bi); await N.sleep(120); f.classList.remove('on'); await N.sleep(300); f.classList.remove('quick');
  }
  async function leaveHunt() {   // back out to the wetland, standing in front of the lair
    var wasBusy = G.busy; G.busy = true; endHunt();
    var f = $('fade'); f.classList.add('quick'); f.firstChild.textContent = ''; f.classList.add('on'); await N.sleep(260);
    G.map = G.maps.wet; S.map = 'wet'; G.player.x = 22 * T + 16; G.player.y = 4 * T + 28; G.player.path = []; G.player.dir = 'down'; G.follower.x = G.player.x; G.follower.y = G.player.y; G.noEnc = 3; refreshOcc(); ui.hud();
    await N.sleep(120); f.classList.remove('on'); await N.sleep(300); f.classList.remove('quick'); G.busy = wasBusy;
  }
  function startHunt(bi) {
    var r = N.Puzzle.ROUNDS[bi], info = G.map.huntInfo;
    var cfg = { w: info.w, h: info.h, blocked: info.blocked, traps: info.traps, stoats: info.stoats, queen: info.queen, cat: info.cat, inv: r.inv };
    HUNT = { bi: bi, cfg: cfg, state: N.Puzzle.init(cfg), tool: 'walk', last: pcell(), start: pcell(), ui: null, vis: {}, msg: 'Tap Hint if you are not sure what to do.' };
    buildHuntUI(); huntRender();
  }
  function endHunt() { if (HUNT && HUNT.ui && HUNT.ui.parentNode) HUNT.ui.parentNode.removeChild(HUNT.ui); HUNT = null; }
  function huntRestart() { var h = HUNT; h.state = N.Puzzle.init(h.cfg); h.vis = {}; h.tool = 'walk'; h.msg = ''; var s0 = h.start; G.player.x = s0[0] * T + 16; G.player.y = s0[1] * T + 28; G.player.path = []; h.last = s0; huntRender(); }
  function buildHuntUI() {
    var h = N.h, root = h('div', 'hunt-ui panel'), P = N.Puzzle;
    HUNT.info = h('div', 'hunt-info'); root.appendChild(HUNT.info);
    var tools = h('div', 'hunt-tools'); HUNT.btn = {};
    [['walk', 'Walk', null], ['lure', 'Lure', 'gen/lure'], ['fence', 'Fence', 'objects/fence'], ['bark', 'Dog', 'gen/dog']].forEach(function (t) {
      if (t[0] !== 'walk' && !P.ROUNDS[HUNT.bi].inv[t[0]]) return;
      var b = h('button', 'btn small'); if (t[2]) { var im = ui.imgEl(t[2], 0); im.className = 'px hunt-ico'; b.appendChild(im); }
      var lb = h('span', null, t[1]); b.appendChild(lb);
      b.onclick = function () { if (t[0] === 'bark') { huntBark(); return; } HUNT.tool = t[0]; HUNT.msg = t[0] === 'walk' ? '' : 'Tap a tile right next to you.'; huntRender(); };
      HUNT.btn[t[0]] = { b: b, lb: lb, name: t[1] }; tools.appendChild(b);
    });
    root.appendChild(tools);
    var acts = h('div', 'hunt-acts');
    [['Wait', function () { huntAct({ t: 'wait' }); }], ['Hint', function () { HUNT.msg = P.ROUNDS[HUNT.bi].hint; huntRender(); }], ['Restart', huntRestart], ['Leave', function () { leaveHunt(); }]].forEach(function (a) { var b = h('button', 'btn small', a[0]); b.onclick = a[1]; acts.appendChild(b); });
    root.appendChild(acts); HUNT.msgEl = h('div', 'hunt-msg'); root.appendChild(HUNT.msgEl);
    document.body.appendChild(root); HUNT.ui = root;
  }
  function huntRender() {
    var h = HUNT; if (!h) return; var s = h.state, left = s.units.filter(function (u) { return u.alive; }).length;
    h.info.textContent = 'Hunt ' + (h.bi + 1) + ': ' + N.Puzzle.ROUNDS[h.bi].name + '   Caught ' + (s.units.length - left) + '/' + s.units.length + '   Step ' + s.turn;
    for (var k in h.btn) { var n = s.inv[k], b = h.btn[k]; b.lb.textContent = b.name + (k === 'walk' ? '' : ' x' + n); b.b.className = 'btn small' + (h.tool === k ? ' on' : '') + (k !== 'walk' && n < 1 ? ' off' : ''); }
    var st = N.Puzzle.status(s);
    h.msgEl.textContent = st === 'lost' ? 'Out of lures. Tap Restart to try again.' : (h.msg || '');
  }
  function huntAct(a) {
    var h = HUNT; if (!h) return false; var before = h.state.caught, ns = N.Puzzle.act(h.state, a);
    if (!ns) { h.msg = 'You cannot do that there.'; huntRender(); return false; }
    h.state = ns; h.msg = ns.caught > before ? (ns.caught - before) + ' caught!' : '';
    huntRender();
    if (N.Puzzle.status(ns) === 'win') { var hh = h; setTimeout(function () { if (HUNT === hh) huntWin(); }, 700); }
    return true;
  }
  function huntBark() { var pc = pcell(); huntAct({ t: 'bark', x: pc[0], y: pc[1] }); }
  function huntStep() { if (HUNT && N.Puzzle.status(HUNT.state) === 'play') huntAct({ t: 'wait' }); }     // a step of yours is a step of theirs
  function huntTap(w) {   // returns true when the tap was used for placing something
    var h = HUNT; if (h.tool === 'walk') return false;
    var tx = Math.floor(w.x / T), ty = Math.floor(w.y / T), pc = pcell();
    if (Math.max(Math.abs(tx - pc[0]), Math.abs(ty - pc[1])) > 1 || (tx === pc[0] && ty === pc[1])) { h.msg = 'Stand right next to the spot, then tap it.'; huntRender(); return true; }
    if (huntAct({ t: h.tool, x: tx, y: ty })) { N.audio.play('good'); h.tool = 'walk'; huntRender(); }
    return true;
  }
  async function huntWin() {
    var h = HUNT, bi = h.bi, c = c3(); G.busy = true;
    try {
      await leaveHunt();
      c.boards = bi + 1; N.audio.play('good');
      if (c.boards < 3) { await ui.say(bi === 0 ? 'Every stoat in the pack is caught. But something bigger is stirring in the reeds. Tap the lair again.' : 'Pack and cat are both dealt with. One more to go: the Stoat Queen herself. Tap the lair again.'); N.save(); return; }
      c.bossDone = true; N.audio.scene('ngahere'); N.audio.play('win'); ui.hud();
      await ui.fade('The wetland is quiet.\nThen the korimako starts up.', function () { return N.sleep(600); });
      await ui.say(['The Stoat Queen is caught, and the stoats are gone. The birds have the wetland to themselves again.', 'Level two of the restoration is done. Well done, ' + S.name + '. The ngahere has never looked better.']);
      await playWetTransform();
      N.save();
    } finally { G.busy = false; }
  }
  var HUNT_SPR = { stoat: ['pests/stoat_small', 46], queen: ['bosses/stoat_queen', 60], cat: ['pests/feral_cat_small', 46] };
  function huntDraw(cx, cy, dt) {
    var h = HUNT; if (!h || G.map.id !== 'hunt') return; var s = h.state;
    function at(x, y) { return [x * T - cx, y * T - cy]; }
    s.fences.forEach(function (f) { var p = at(f[0], f[1]), im = N.IMG['objects/fence']; g.drawImage(im, Math.round(p[0] - 2), Math.round(p[1] + 6), 36, Math.round(36 * im.height / im.width)); });
    s.traps.forEach(function (t) { var p = at(t[0], t[1]); g.drawImage(N.IMG['gen/tunnel'], Math.round(p[0]), Math.round(p[1])); });
    s.lures.forEach(function (l) { var p = at(l[0], l[1]); g.drawImage(N.IMG['gen/lure'], Math.round(p[0] + 4), Math.round(p[1] + 4), 22, 22); });
    s.units.forEach(function (u, i) {
      var v = h.vis[i] || (h.vis[i] = { x: u.x, y: u.y, flip: false }), k = Math.min(1, dt * 9);
      if (u.alive) { if (u.x > v.x + 0.05) v.flip = true; else if (u.x < v.x - 0.05) v.flip = false; v.x += (u.x - v.x) * k; v.y += (u.y - v.y) * k; } else { v.x = u.x; v.y = u.y; return; }
      var spr = HUNT_SPR[u.kind], im = N.IMG[spr[0]], w = spr[1], hh = Math.round(w * im.height / im.width), p = at(v.x, v.y);
      var bob = Math.round(Math.abs(Math.sin(G.t / 220 + i * 1.7)) * 2);   // a little hop so they never look frozen
      g.save(); g.translate(Math.round(p[0] + T / 2), Math.round(p[1] + T - 2 - bob)); if (v.flip) g.scale(-1, 1);
      g.drawImage(im, -w / 2, -hh, w, hh); g.restore();
    });
  }
  async function tapDen() {
    if (!S.denOpen) return;
    if (S.won) { await ui.say(['The log is quiet. A very small, very tired voice mutters from inside.', '"Go away. I am recovering my strength."']); return; }   // he cannot be fought twice
    await ui.say(['The log rustles. Something small and very smug steps out.', 'It is the Rat King. Gold crown, red cape, bandaged tail stub. He lost most of his tail to a trap long ago and has never forgiven the nursery.', '"Another do-gooder? My rats have eaten better seedlings than yours, ' + S.name + '."'], { pic: 'bosses/rat_king_portrait', name: 'Rat King' });
    var res = await N.startBattle('rat_king', { bg: 'tiles/forest_floor' });
    if (res.result !== 'win') return;
    S.won = true; checkC2Unlock(); refreshOcc(); N.audio.play('win'); ui.hud();
    await ui.fade('The ngahere is quiet.\nThen the tūī starts up.', function () { return N.sleep(600); });
    ui.ending();
  }

  // ---- 4pm: the day ends whether you are ready or not ----
  // if the day ends in the middle of a hunt (pass out, clock out, knock off), the hunt ends and you are back on the wetland map first
  function abortHunt() {
    var wasHunt = G.map && G.map.id === 'hunt'; endHunt();
    if (wasHunt) { G.map = G.maps.wet; S.map = 'wet'; G.player.x = 22 * T + 16; G.player.y = 4 * T + 28; G.player.path = []; refreshOcc(); }
  }
  async function clockOut() {
    abortHunt();
    if (G.busy || ui.blocking) return;
    G.busy = true; G.player.path = []; G.pending = null;
    await ui.say(['4:00pm. Time to knock off work!', S.map === 'nursery' ? 'Pack up the tools. The day is done.' : 'You trudge back to the nursery with your tools.']);
    if (S.map !== 'nursery') {
      await ui.fade('Walking back to the nursery...', function () {
        G.map = G.maps.nursery; S.map = 'nursery'; N.audio.scene('nursery');
        G.player.x = 16 * T + 16; G.player.y = 8 * T + 28; G.player.dir = 'down'; G.follower.x = G.player.x; G.follower.y = G.player.y; refreshOcc(); ui.hud();
      });
    }
    G.busy = false;
    await night();
  }

  // ---- running out of energy: you pass out and wake at the shed, minus some loot and all buffs ----
  async function passOut() {
    abortHunt();
    S.faint = false; G.busy = true; G.player.path = []; G.pending = null;
    var inNg = G.map.id === 'ngahere', lost = [], dropped = [];
    if (inNg) {
      var pc = pcell(), cells = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
      var n = Math.min(2, S.seeds.length);
      for (var i = 0; i < n; i++) {
        var id = S.seeds.splice(Math.floor(Math.random() * S.seeds.length), 1)[0], c = cells[i + 1] || [0, 0];
        var cx = pc[0] + c[0], cy = pc[1] + c[1];
        if (!G.map.walk(cx, cy)) { cx = pc[0]; cy = pc[1]; }
        G.map.add(N.E('pickup', 'objects/seed_pickup', cx, cy, { kind: 'seed', seed: id, id: 'pk0.' + Math.random() }));
        dropped.push(N.seed[id].maori);
      }
    }
    S.clock += 60; // you were out cold for an hour
    var f = Math.ceil(S.fert / 2), sp = Math.ceil(S.speed / 2);
    S.fert -= f; S.speed -= sp;
    if (f) lost.push(f + ' fertiliser'); if (sp) lost.push(sp + ' speed grow');
    var nb = Object.keys(S.buffs).length; S.buffs = {};
    await ui.fade('Everything goes dark...', function () {
      G.map = G.maps.nursery; S.map = 'nursery'; N.audio.scene('nursery');
      G.player.x = 16 * T + 16; G.player.y = 8 * T + 28; G.player.dir = 'down';
      G.follower.x = G.player.x; G.follower.y = G.player.y; S.energy = 6; refreshOcc(); ui.hud();
    });
    var lines = ['You wake up on a bag of potting mix beside the shed. A sparrow is staring at you, concerned. You were out cold for an hour.'];
    var l2 = [];
    if (nb) l2.push('All ' + (nb > 1 ? nb + ' ' : '') + 'buff' + (nb > 1 ? 's' : '') + ' wore off.');
    if (lost.length) l2.push('You lost ' + lost.join(' and ') + ' on the way back.');
    if (dropped.length) l2.push('You dropped ' + dropped.join(' and ') + ' seed' + (dropped.length > 1 ? 's' : '') + ' where you fell. Go and find ' + (dropped.length > 1 ? 'them' : 'it') + '.');
    if (!l2.length) l2.push('At least you had nothing to lose.');
    lines.push(l2.join('\n'), 'You are at half energy. Have lunch, and knock off work before you do that again!');
    await ui.say(lines);
    G.busy = false; N.save();
  }

  // ================= DAY CYCLE =================
  async function knockOffRequest() {
    if (G.busy || ui.blocking || G.mode !== 'play') return;
    if (S.map !== 'nursery') { ui.toast('Head back to the nursery to knock off work.'); return; }
    var dry = S.pots.filter(function (p) { return p.seed && !p.germ && p.water === 0 && !p.fert && !p.prob && !((p.moist || 0) > 0); }).length;
    var growing = S.pots.filter(function (p) { return p.seed && !p.germ; }).length;
    var trapsSet = S.traps.filter(Boolean).length, lines = [];
    if (S.stage < 7) lines.push('You have not finished the tutorial jobs yet. You can still knock off if you like.');
    if (dry) lines.push(dry + ' pot' + (dry > 1 ? 's are' : ' is') + ' dry. Dry pots will not grow tonight.');
    if (S.stage >= 8 && growing && !trapsSet && !buff('ruru') && !buff('karearea')) lines.push('No traps set. Rats may raid your seeds overnight.');
    else if (S.stage >= 8) lines.push('Traps set: ' + trapsSet + ' of 4.');
    lines.push('Ready to knock off for the day?');
    var yes = await ui.confirm('Knock off work?', lines.join('\n\n'), 'Knock off', 'Not yet');
    if (yes) await night();
  }
  var MYRTLES = ['manuka', 'kanuka'];                       // the only seeds myrtle rust can infect (Myrtaceae)
  function isMyrtle(p) { return !!p.seed && MYRTLES.indexOf(p.seed) >= 0; }
  function problemCount() { return S.pots.filter(function (p) { return p.prob; }).length; }
  function processNight() {
    var rep = [], nu = G.maps.nursery, ng = G.maps.ngahere, i;
    var growers = S.pots.map(function (p, i) { return { p: p, i: i }; }).filter(function (o) { return o.p.seed && !o.p.germ; });
    var irr = irrigate(), newly = [], dryList = [], blocked = [];
    // growth
    growers.forEach(function (o) {
      var p = o.p;
      if (p.prob) { blocked.push(o.i); return; }
      if (wetPot(p)) {
        var gain = 1 + ((buff('pekapeka') && Math.random() < 0.5) ? 1 : 0);
        p.prog += gain;
        if (p.prog >= N.TIER[N.seed[p.seed].tier].germ) { p.germ = true; newly.push(o.i); }
      } else dryList.push(o.i);
    });
    newly.forEach(function (i) { rep.push('Pot ' + (i + 1) + ': ' + N.seed[S.pots[i].seed].maori + ' has germinated!'); });
    if (blocked.length) rep.push(blocked.length + ' pot' + (blocked.length > 1 ? 's' : '') + ' did not grow because something is wrong with ' + (blocked.length > 1 ? 'them' : 'it') + '.');
    var thirstZ = { dry: 0, wet: 0, shade: 0 }, plainDry = [];
    dryList.forEach(function (i) { var z = potZone(i); if (zoneOn(z)) thirstZ[z]++; else plainDry.push(i); });
    if (plainDry.length) rep.push(plainDry.length + ' dry pot' + (plainDry.length > 1 ? 's' : '') + ' did not grow. Water them each day!');
    // the irrigated zones lose moisture overnight, then the morning clues say how each zone went (the player works out the best gap)
    S.pots.forEach(function (p, i) { var z = potZone(i); if (zoneOn(z) && p.moist) p.moist = Math.max(0, p.moist - IRR[z].evap); });
    Object.keys(irr).forEach(function (z) {
      var r = irr[z];
      if (thirstZ[z] > 0) { S.irr.last[z] = 'thirsty'; rep.push(IRR[z].name + ': ' + thirstZ[z] + ' pot' + (thirstZ[z] > 1 ? 's' : '') + ' went thirsty. The soil dried out before the next watering.'); }
      else if (r.watered && r.damp > 0) { S.irr.last[z] = 'soggy'; rep.push(IRR[z].name + ': the soil was still damp when the sprinklers came on again. Soggy soil invites pests.'); }
      else if (r.seeded > 0) S.irr.last[z] = 'good';
      var sk = sickPots(z).length; if (sk >= SPRAY_HIGH) rep.push(IRR[z].name + ': ' + sk + ' pots have mildew or flies. Pest pressure is high. ' + (tix()[z] ? 'Spray the zone from ' + (z === 'shade' ? 'the controller box here.' : 'the water tank panel.') : 'Its spray is still locked until you earn that zone\'s spray ticket (see the Guide).'));
    });
    // ---- pests that chew seedlings: rats get in unless trapped, rabbits only through holes in the fence ----
    var attacked = {};
    var planted = S.pots.map(function (p, i) { return i; }).filter(function (i) { return S.pots[i].seed && !isShadeSlot(i) && potVisible(i); });   // the shade house keeps rats and rabbits out
    function chew(who) {
      var live = planted.filter(function (i) { return S.pots[i].seed; });
      if (!live.length) return false;
      var pi = live[Math.floor(Math.random() * live.length)], pp = S.pots[pi], nm = N.seed[pp.seed].maori;
      attacked[pi] = true; pp.hp--;
      if (pp.hp <= 0) {
        S.seeds.push(pp.seed); pp.seed = null; pp.prog = 0; pp.germ = false; pp.prob = null; pp.water = 0; pp.fert = false; pp.hp = 3;
        rep.push('A ' + who + ' destroyed the ' + nm + ' seedling in pot ' + (pi + 1) + '! You salvaged the seed. Replant it.');
      } else rep.push('A ' + who + ' chewed the ' + nm + ' in pot ' + (pi + 1) + '. Health ' + pp.hp + '/3.');
      return true;
    }
    var set = S.traps.filter(Boolean).length;
    if (S.day >= 2 && S.stage >= 8) {
      if (buff('ruru')) rep.push('The ruru kept watch all night. Rats stayed out.');
      else if (buff('karearea')) rep.push('The kārearea circled overhead. Rats stayed away.');
      else {
        var alive = ng.ents.filter(function (e) { return (e.type === 'wander' && e.enemy === 'rat' && !e.dead) || e.ambush === 'rat'; }).length;
        var R = Math.min(3, 1 + Math.floor(alive / 4));
        var caught = Math.min(set, R); S.stats.trapped += caught;
        if (caught) rep.push(caught + ' rat' + (caught > 1 ? 's were' : ' was') + ' caught in your traps.');
        var loose = R - caught, bitten = 0;
        for (i = 0; i < loose; i++) if (chew('rat')) bitten++;
        if (!caught && !bitten) rep.push('A quiet night. No rats got in.');
        else if (bitten) rep.push('Set more traps to keep the rats off your seedlings!');
      }
      // rabbits: one may already be inside; others have to find a hole in the fence
      if (!buff('kahu')) {
        var inside = nu.ents.filter(function (e) { return e.type === 'wander' && e.enemy === 'rabbit' && !e.dead; }).length;
        for (i = 0; i < inside; i++) chew('rabbit');
        if (Math.random() < 0.6) {
          var fences = nu.ents.filter(function (f) { return f.type === 'fence'; }), holes = fences.filter(function (f) { return f.broken; });
          if (holes.length) { if (!chew('rabbit')) rep.push('A rabbit got in through the fence but found nothing to eat.'); else rep.push('(It got in through a hole in the fence. Mend the broken panels!)'); }
          else if (Math.random() < 0.5) { var intact = fences[Math.floor(Math.random() * fences.length)]; intact.broken = true; rep.push('A rabbit gnawed a hole in the fence. Tap the broken panel to mend it.'); }
          else rep.push('A rabbit sniffed all round the fence but could not get in.');
        }
      }
    } else if (S.day === 1) rep.push('The first night is quiet.');
    S.traps = [false, false, false, false];
    // myrtle rust eats the new growth of a mānuka or kānuka seedling that is up: a heart a night until sprayed
    S.pots.forEach(function (p, i) {
      if (p.prob !== 'myrtle_rust' || !p.seed || !p.germ) return;
      var nm = N.seed[p.seed].maori; attacked[i] = true; p.hp--;
      if (p.hp <= 0) { S.seeds.push(p.seed); p.seed = null; p.prog = 0; p.germ = false; p.prob = null; p.water = 0; p.fert = false; p.hp = 3; rep.push('Myrtle rust killed the ' + nm + ' seedling in pot ' + (i + 1) + '! You salvaged the seed. Replant it.'); }
      else rep.push('Myrtle rust is eating the new growth on the ' + nm + ' in pot ' + (i + 1) + '. Health ' + p.hp + '/3. Spray it!');
    });
    // chewed seedlings recover if they were left alone and are watered (or already up)
    var healed = 0;
    S.pots.forEach(function (p, i) { if (p.seed && !attacked[i] && p.hp < 3 && (p.germ || p.water > 0 || p.fert)) { p.hp++; healed++; } });
    if (healed) rep.push(healed + ' chewed seedling' + (healed > 1 ? 's are' : ' is') + ' recovering.');
    // watering and overwatering
    S.pots.forEach(function (p, i) {
      p.water = Math.max(0, p.water - 1); p.fert = false; if (p.safe > 0) p.safe--;
      if (p.over) { p.over = false; if (!p.prob) { p.prob = N.pick(p.safe > 0 ? ['liverwort', 'moss'] : (isShadeSlot(i) ? ['sciarid_fly', 'powdery_mildew', 'liverwort'] : ['liverwort', 'moss', 'sciarid_fly'])); rep.push('Soggy soil in pot ' + (i + 1) + ' brought ' + N.ENEMIES[p.prob].name.toLowerCase() + '.'); } }
    });
    // seedlings that grew in the shade house harden off in the open pots
    S.pots.forEach(function (p, i) { if (!isShadeSlot(i) && p.seed && p.germ && p.shaded && !N.seed[p.seed].shade) { p.hard = (p.hard || 0) + 1; if (p.hard === 2) rep.push(N.seed[p.seed].maori + ' in pot ' + (i + 1) + ' is hardened off and ready for the plot.'); } });
    // random trouble in the nursery (and the shade house, where it is humid)
    if (S.day >= 2 && S.stage >= 8) {
      var vis = S.pots.map(function (p, i) { return i; }).filter(function (i) { return potVisible(i); });
      vis.forEach(function (i) {
        var p = S.pots[i]; if (p.prob || problemCount() >= 4) return;
        var nb = potNeighbours(i), r = Math.random() * (isShadeSlot(i) ? 0.67 : 1);   // humid shade house: about 1.5 times the trouble
        var nearMildew = nb.some(function (s) { return S.pots[s].prob === 'powdery_mildew'; });
        var nearRust = nb.some(function (s) { return S.pots[s].prob === 'myrtle_rust'; });
        var nearFly = nb.some(function (s) { return S.pots[s].prob === 'sciarid_fly'; });
        var planted = p.seed && !p.germ, myrtle = isMyrtle(p), safe = p.safe > 0;   // a sprayed pot is protected from mildew and flies for a few nights
        var damp = !!p.seed && (!p.germ || p.water > 0);   // flies love damp soil: seedlings still coming up, or pots that were watered lately
        var humid = !!p.seed;                              // mildew can settle on any seedling, grown or not, but likes the young ones best
        if (!safe && humid && nearMildew && r < (planted ? 0.4 : 0.25)) p.prob = 'powdery_mildew';
        else if (myrtle && nearRust && r < 0.5) p.prob = 'myrtle_rust';
        else if (!safe && damp && nearFly && r < 0.2) p.prob = 'sciarid_fly';
        else if (myrtle && r < 0.12) p.prob = 'myrtle_rust';          // only mānuka and kānuka, seedlings too
        else if (r < 0.07) p.prob = N.pick(N.NURSERY_WEEDS);
        else if (!safe && humid && r < (planted ? 0.11 : 0.105)) p.prob = 'powdery_mildew';   // young seedlings about 4% a night, grown ones about 3.5%
        else if (!safe && damp && r < 0.15) p.prob = 'sciarid_fly';   // flies about 4% a night on damp pots
        else if (planted && !buff('duck') && r < 0.18) p.prob = 'snail';
      });
      var missing = ['liverwort', 'moss', 'oxalis', 'powdery_mildew', 'myrtle_rust', 'snail', 'sciarid_fly'].filter(function (id) { return !S.learned[id] && !(id === 'snail' && buff('duck')); });
      if (S.day >= 3 && missing.length && problemCount() < 4 && Math.random() < 0.5) {
        var want = missing[Math.floor(Math.random() * missing.length)], isWeed = N.ENEMIES[want].kind === 'weed';
        var cands = S.pots.map(function (p, i) { return i; }).filter(function (i) { var p = S.pots[i]; if (!potVisible(i) || p.prob) return false; if (isWeed) return true; if (want === 'myrtle_rust') return isMyrtle(p); if (want === 'sciarid_fly') return !!p.seed && (!p.germ || p.water > 0); if (want === 'powdery_mildew') return !!p.seed; return p.seed && !p.germ; });
        if (cands.length) S.pots[cands[Math.floor(Math.random() * cands.length)]].prob = want;
      }
      var added = S.pots.filter(function (p) { return p.prob; }).length;
      if (added) rep.push('Trouble in the nursery: ' + added + ' pot' + (added > 1 ? 's need' : ' needs') + ' attention.');
    }
    rep = rep.concat(plotNight());
    // buffs tick down
    var gone = [];
    Object.keys(S.buffs).forEach(function (id) { S.buffs[id]--; if (S.buffs[id] <= 0) { delete S.buffs[id]; gone.push(N.critter[id].maori); } });
    if (gone.length) rep.push('Buffs worn off: ' + gone.join(', ') + '. Spot them again to refresh.');
    return rep;
  }
  async function night() {
    abortHunt();
    G.busy = true; var rep = [], grow = c2().done && !c2().transformed && weedFree();   // finished and weed free when you knock off: the plot grows up
    await ui.fade('Knocking off for the night...', function () { rep = processNight(); S.day++; newDay(); ui.hud(); });
    var pages = ['Day ' + S.day + ' begins.'], cur = [];
    rep.forEach(function (l) { cur.push(l); if (cur.length === 2) { pages.push(cur.join('\n')); cur = []; } });
    if (cur.length) pages.push(cur.join('\n'));
    await ui.say(pages);
    if (grow) {
      await playPlotTransform();
    }
    if (S.stage === 7) {
      setStage(8);
      await ui.say(['Your first seedling is up! Nice work, ' + S.name + '.', 'Heads up: rats chew unprotected seedlings overnight. Each seedling has 3 hearts, and it dies at zero. The four trap spots are now out in the nursery. Tap one to set a trap before you knock off.', 'Rabbits chew seedlings too, but they can only get in through holes in the fence. They gnaw new holes over time. Walk the fence line and tap any broken panel to mend it.', 'Now find the other 11 seeds. Shake trees, check the ground, and spot critters for buffs. Weeds and pests will get in your way.']);
    }
    G.busy = false; N.save(); ui.toast('Game saved');
    await checkAllGerminated(); N.save();
  }
  // The Rat King only comes out once everything else is done: 12 seedlings up, every critter spotted,
  // and every kind of pest and weed beaten at least once.
  function foeIds() { return Object.keys(N.ENEMIES).filter(function (k) { return N.ENEMIES[k].kind !== 'boss' && !N.ENEMIES[k].c2; }); }   // chapter 2 pests do not count towards the Rat King
  N.kingProgress = function () {
    var foes = foeIds();
    return { germ: germCount(), crit: N.spotCount(), foes: foes.filter(function (k) { return S.learned[k]; }).length, foesTotal: foes.length,
      missing: foes.filter(function (k) { return !S.learned[k]; }) };
  };
  function kingReady() { var k = N.kingProgress(); return k.germ >= 12 && k.crit >= 11 && k.foes >= k.foesTotal; }
  // the wetland zone opens when all four wetland seeds are grown, every chapter 2 critter is spotted and the stoat and feral cat are in the guide
  function wetReady() {
    var seeds = N.SEEDS3.every(function (sd) { return S.pots.some(function (p) { return p.seed === sd.id && p.germ; }) || (S.soldIds && S.soldIds[sd.id]) || (S.c3 && S.c3.cells.some(function (c) { return c.st === 'planted' && c.sp === sd.id; })); });
    return seeds && N.CRITTERS2.every(function (c) { return S.spotted[c.id]; }) && !!S.learned.stoat && !!S.learned.feral_cat;
  }
  async function unlockWet() {
    var was = G.busy; G.busy = true; c3().unlocked = true; refreshOcc(); N.audio.play('win'); ui.hud();
    await ui.say(['All four wetland plants are up, every critter is in your guide and the stoat and the cat are known.', 'Out at the east end of the awa, a fence has come down. A wetland zone is waiting beyond it. Level two of the restoration starts there.']);
    G.busy = was; N.save();
  }
  async function checkAllGerminated() {
    if (S.denOpen || S.won) return;
    var k = N.kingProgress(), was;
    if (kingReady()) {
      S.denOpen = true; refreshOcc(); ui.hud();
      was = G.busy; G.busy = true;
      await ui.say(['Twelve seedlings up, every critter in your field guide, every pest and weed beaten.', 'But the ngahere goes quiet. Something has been watching your nursery all this time.', 'Head to the top of the ngahere. There is a log with a very bad aura.']);
      G.busy = was;
    } else if (k.germ >= 12 && !S.hints.allUp) {
      S.hints.allUp = true; was = G.busy; G.busy = true;
      await ui.say(['All twelve seedlings are up! Lovely work.', 'But the ngahere still feels unfinished. Spot every critter and beat every kind of pest and weed. The Guide shows how you are going.']);
      G.busy = was;
    }
  }
  function newDay() {
    // trees can be shaken again
    ['ngahere', 'awa', 'plot', 'wet'].forEach(function (mid) { if (G.maps[mid]) G.maps[mid].ents.forEach(function (e) {   // plot and wet hold the grown forest seed trees
      if (e.type === 'tree') e.shaken = false;
      if (S.won && e.type === 'pickup' && e.kind === 'seed' && e.dead && Math.random() < 0.4) e.dead = false;   // after the Rat King the forest floor grows new seeds, the tutorial māhoe seed too (it is the only māhoe source)
    }); });
    refreshOcc();
    S.soldToday = {}; growGrove(ZONES.dry); growGrove(ZONES.wet); S.clock = DAY_START; G.warn30 = G.warn10 = false;
    S.energy = S.maxEnergy; S.snacks = Math.max(S.snacks, 3); placeCritters(); placeCritters2(); spawnDaily(false); applyBuffEffects();
  }

  // ---- daily spawns (ngahere wanderers, pickups, nursery rabbit) ----
  function spawnWander(m, enemy, n, spd, region) {
    var cells = (region || m.spawnCells).slice(), made = 0;
    for (var tries = 0; tries < 200 && made < n && cells.length; tries++) {
      var c = cells[Math.floor(Math.random() * cells.length)];
      if (!m.walk(c[0], c[1])) continue;
      var occupied = m.ents.some(function (e) { return e.type === 'wander' && !e.dead && e.cx === c[0] && e.cy === c[1]; });
      if (occupied) continue;
      m.add(N.E('wander', 'pests/' + enemy + '_small', c[0], c[1], { enemy: enemy, home: [c[0], c[1]], cx: c[0], cy: c[1], spd: spd, wait: Math.random() * 2, id: 'w' + Math.random() })); made++;
    }
  }
  var WEEDS_NGAHERE = ['privet', 'woolly_nightshade', 'japanese_honeysuckle', 'tradescantia', 'convolvulus'], WEEDS_AWA = ['crack_willow', 'blackberry', 'tradescantia', 'convolvulus'];
  // grow up to n new weeds on map m, in random open spots (not paths, water, doorways or right beside you), keeping at most cap of these daily weeds alive
  function growWeeds(m, list, n, cap) {
    var alive = m.ents.filter(function (e) { return e.type === 'weed' && !e.dead && /^sp0\./.test(e.id || ''); }).length, made = 0, pc = (G.map === m) ? pcell() : null;
    n = Math.min(n, cap - alive);
    for (var tries = 0; tries < 300 && made < n; tries++) {
      var c = m.spawnCells[Math.floor(Math.random() * m.spawnCells.length)], x = c[0], y = c[1];
      if (!m.walk(x, y) || m.t(x, y) === N.TILE_WATER || m.t(x, y) === 3 || m.t(x, y) === 4) continue;
      if (pc && Math.abs(pc[0] - x) + Math.abs(pc[1] - y) < 3) continue;
      if (m.ents.some(function (e) { if (e.type !== 'exit' && !e.gate) return false; return (e.cells || [[e.tx, e.ty]]).some(function (q) { return Math.abs(q[0] - x) + Math.abs(q[1] - y) < 3; }); })) continue;
      var enemy = list[Math.floor(Math.random() * list.length)];
      m.add(N.E('weed', 'weeds/' + enemy + '_small', x, y, { id: 'sp' + Math.random(), enemy: enemy, solid: true })); m.rebuildOcc(); made++;
    }
    return made;
  }
  function spawnDaily(first) {
    var ng = G.maps.ngahere, nu = G.maps.nursery;
    ng.ents = ng.ents.filter(function (e) { return e.type !== 'wander'; });
    if (!buff('karearea')) { spawnWander(ng, 'rat', 3, 30); spawnWander(ng, 'magpie', 2, 40); }
    assignAmbush(); // the rest hide in ferns, tussock and carex
    if (S.c2 && S.c2.transformed && G.maps.awa) {   // chapter 2: stoats and feral cats hunt the birds along the awa
      var aw = G.maps.awa; aw.ents = aw.ents.filter(function (e) { return e.type !== 'wander'; });
      spawnWander(aw, 'stoat', 2, 34); if (Math.random() < 0.6) spawnWander(aw, 'feral_cat', 1, 38);
    }

    // after the Rat King new weeds sprout in random spots every day: about 4 in the ngahere (12 alive at most) and 3 in the awa (8 at most)
    if (S.won && !first) {
      var wk = growWeeds(ng, WEEDS_NGAHERE, 4, 12);
      if (S.c2 && S.c2.transformed && G.maps.awa) wk += growWeeds(G.maps.awa, WEEDS_AWA, 3, 8);
      if (wk && !S.hints.newweeds) { S.hints.newweeds = true; ui.toast('Weeds keep sprouting in the ngahere now. Tidy them up, it all counts towards your spray tickets.', 4200); }
    }

    // pickups
    var have = ng.ents.filter(function (e) { return e.type === 'pickup' && e.kind !== 'seed' && !e.dead; }).length;
    var n = Math.min(8 - have, 2 + (buff('moko') ? 2 : 0) + (first ? 1 : 0));
    for (var i = 0; i < n; i++) {
      var c = ng.spawnCells[Math.floor(Math.random() * ng.spawnCells.length)];
      if (!ng.walk(c[0], c[1])) continue;
      ng.add(N.E('pickup', null, c[0], c[1], { kind: Math.random() < 0.5 ? 'fert' : 'speed', id: 'pk' + Math.random() }));
    }
    if (!first && Math.random() < 0.45) { var lc = ng.spawnCells[Math.floor(Math.random() * ng.spawnCells.length)]; if (ng.walk(lc[0], lc[1])) ng.add(N.E('pickup', null, lc[0], lc[1], { kind: 'lunch', id: 'pk' + Math.random() })); }
    var snackHave = ng.ents.filter(function (e) { return e.type === 'pickup' && e.kind === 'snack' && !e.dead; }).length;
    for (var sn = 0; sn < (first ? 1 : 2) && snackHave < 4; sn++) {
      if (!first && Math.random() > 0.65) continue;
      var sc = ng.spawnCells[Math.floor(Math.random() * ng.spawnCells.length)];
      if (ng.walk(sc[0], sc[1])) { ng.add(N.E('pickup', null, sc[0], sc[1], { kind: 'snack', id: 'pk' + Math.random() })); snackHave++; }
    }
    // rabbit in the nursery from day 3
    if (S && S.day >= 3 && !buff('kahu') && Math.random() < (S.learned.rabbit ? 0.5 : 0.85) && !nu.ents.some(function (e) { return e.type === 'wander' && !e.dead; })) {
      spawnWander(nu, 'rabbit', 1, 30, [[5, 6], [14, 9], [9, 6], [11, 11], [4, 11]]);
    }
  }

  // ================= CHAPTER 2: THE RESTORATION PLOT =================
  // Opens after the Rat King. 16 cells, four stages (pioneers, understorey, canopy, shade layer). Each stage unlocks once enough
  // of the one before is "established" (planted, two nights in, and not choked by weeds). Weeds creep back every night.
  function zoneDefaults(def) {
    var cells = []; for (var i = 0; i < def.cells; i++) cells.push({ st: 'weedy', mulch: false, sp: null, nights: 0, weed: 0, hp: 3 });
    return { unlocked: false, prepped: false, cells: cells, traps: [false, false, false, false], mulch: 0, mulchDay: 0, mulchTaken: 0, done: false };
  }
  function c2Defaults() { return zoneDefaults(N.C2); }
  // the two restoration zones share their rules: the dry plot (S.c2) and the wetland zone beside the awa (S.c3)
  function c3() { if (!S.c3) S.c3 = zoneDefaults(N.C3); return S.c3; }
  var ZONES = { dry: { key: 'c2', mapId: 'plot', get def() { return N.C2; }, get st() { return c2(); } }, wet: { key: 'c3', mapId: 'wet', get def() { return N.C3; }, get st() { return c3(); } } };
  function curZone() { return G.map && G.map.id === 'wet' ? ZONES.wet : ZONES.dry; }
  function c2() {
    if (!S.c2) S.c2 = c2Defaults();
    if (!S.irr) S.irr = irrDefaults();
    if (S.c2.unlocked) while (S.pots.length < 20) S.pots.push({ seed: null, prog: 0, germ: false, water: 0, over: false, fert: false, prob: null, hp: 3 });   // 8 shade house pots
    return S.c2;
  }
  function stageOfSpecies(id, z) { var st = (z || ZONES.dry).def.stages; for (var i = 0; i < st.length; i++) if (st[i].species.indexOf(id) >= 0) return st[i].n; return 0; }   // 0 means it does not belong in this zone
  function growthOf(cell) { var tier = N.seed[cell.sp].tier; return cell.nights * (tier === 'common' ? 1 : (tier === 'rare' ? 0.9 : 0.8)); }   // rare plants grow a little slower
  function lookStage(cell) { var gr = growthOf(cell), l = gr < 2 ? 0 : (gr < 4 ? 1 : (gr < 6 ? 2 : 3)); return (l < 1 && isEstablished(cell)) ? 1 : l; }   // an established plant never looks like a bare seedling
  function isEstablished(cell) { return cell.st === 'planted' && cell.nights >= 2 && cell.weed < 2; }
  function stageInfo(n, z) {
    z = z || ZONES.dry; var st = z.def.stages[n - 1], est = 0, planted = 0;
    z.st.cells.forEach(function (c) { if (c.st === 'planted' && st.species.indexOf(c.sp) >= 0) { planted++; if (isEstablished(c)) est++; } });
    return { st: st, est: est, planted: planted, need: st.need, met: est >= st.need };
  }
  function unlockedStage(z) {   // a stage stays open once it has been reached, even if you later dig plants out to replant
    z = z || ZONES.dry; var n = 1; while (n < z.def.stages.length && stageInfo(n, z).met) n++;
    if (n > (z.st.maxOpen || 1)) z.st.maxOpen = n;
    return z.st.maxOpen || n;
  }
  N.plotInfo = function (which) {
    var z = which === 'wet' ? ZONES.wet : ZONES.dry, c = z.st, pl = plantedCells(z); return { transformed: !!c.transformed, weedFree: pl.filter(function (x) { return x.weed === 0; }).length, plantedCount: pl.length, unlocked: c.unlocked, prepped: c.prepped, done: c.done, open: unlockedStage(z), mulch: c.mulch, cells: c.cells, stages: z.def.stages.map(function (s) { return stageInfo(s.n, z); }) };
  };
  function plantedCells(z) { return (z || ZONES.dry).st.cells.filter(function (c) { return c.st === 'planted'; }); }
  function weedFree(z) { z = z || ZONES.dry; var p = plantedCells(z); return p.length >= z.def.cells && p.every(function (x) { return x.weed === 0; }); }
  // the finished plot grows up: rebuild it as a mature forest, open the doorway east, and bring in the forest critters
  // each morning in the grown forest, one of the plants you put in the ground may have grown into a tree you can shake for seed
  function growGrove(z) {
    z = z || ZONES.dry; var c = z.st, wet = z === ZONES.wet, mapId = z.mapId; if (!c.transformed || !G.maps[mapId]) return;
    c.grove = c.grove || [];
    var have = {}; c.grove.forEach(function (t) { have[t.id] = true; });
    var left = []; c.cells.forEach(function (cell) { if (cell.st === 'planted' && !have[cell.sp] && left.indexOf(cell.sp) < 0) left.push(cell.sp); });
    if (!left.length || Math.random() > 0.7) return;
    var m = G.maps[mapId], id = left[Math.floor(Math.random() * left.length)], spot = null;
    for (var tries = 0; tries < 300 && !spot; tries++) {
      var tx = 3 + Math.floor(Math.random() * (m.w - 6)), ty = 1 + Math.floor(Math.random() * (m.h - 3));
      if (wet) { if (ty >= 8 && ty <= 10) continue; if ([3, 4, 5, 7, 11, 13, 14, 15].indexOf(ty) >= 0) continue; if (tx >= 4 && tx <= 6) continue; if (tx >= 21 && ty <= 4) continue; }
      else if (ty >= 7 && ty <= 12) continue;
      if (G.map && G.map.id === mapId && Math.abs(G.player.x - (tx * T + 16)) < 80 && Math.abs(G.player.y - (ty * T + 28)) < 80) continue;   // not on top of the player
      if (m.occ[ty * m.w + tx] || m.wall[ty * m.w + tx]) continue;
      if (c.grove.some(function (t) { return Math.abs(t.tx - tx) < 3 && Math.abs(t.ty - ty) < 2; })) continue;
      spot = [tx, ty];
    }
    if (!spot) return;
    c.grove.push({ id: id, tx: spot[0], ty: spot[1] });
    var keep = G.map && G.map.id === mapId; G.maps[mapId] = wet ? N.buildWet() : N.buildPlot(); if (!wet) hookCritters(G.maps[mapId]);
    if (keep) G.map = G.maps[mapId];
    refreshOcc(); if (!wet) placeCritters2();
  }
  async function playPlotTransform() {
    await ui.fade('Years later...', function () { applyTransform(); return N.sleep(900); });
    await ui.say(['The restoration plot has grown up into a forest. Every plant you put in the ground is now a tree or a shrub, and the birds have found it.', 'There is a new doorway on the east side. Beyond it is the awa, a stream and wetland. New critters live there, and so do stoats and feral cats.']);
  }
  async function playWetTransform() {
    await ui.fade('Years later...', function () { applyWetTransform(); return N.sleep(900); });
    await ui.say(['The wetland has grown up into a swamp forest. Every plant you put in the ground is now a tree or a tussock, and the birds have found it.', 'Trees you planted will keep appearing among them. Shake them for seed.']);
  }
  // the wetland grows up once the Stoat Queen is beaten: the planting grid goes and both banks become swamp forest
  function applyWetTransform() {
    var c = c3(); c.transformed = true; c.done = true;
    var wasHere = G.map && G.map.id === 'wet';
    G.maps.wet = N.buildWet();
    if (wasHere) { G.map = G.maps.wet; G.player.x = G.map.start[0] * T + 16; G.player.y = G.map.start[1] * T + 28; G.player.path = []; }
    refreshOcc();
  }
  function applyTransform() {
    var c = c2(); c.transformed = true; c.done = true;
    var wasHere = G.map && G.map.id === 'plot';
    G.maps.plot = N.buildPlot(); hookCritters(G.maps.plot);
    if (wasHere) { G.map = G.maps.plot; G.player.x = G.map.start[0] * T + 16; G.player.y = G.map.start[1] * T + 28; G.player.path = []; }
    refreshOcc(); placeCritters2(); spawnDaily(false);
  }

  // ---- drawing (placeholder art: existing tiles and sprites, scaled and tinted) ----
  var CHIPS = [[6, 8], [22, 14], [40, 10], [52, 26], [12, 40], [34, 44], [48, 50], [20, 56], [56, 6], [30, 28]];
  function drawPlotGround(m, cx, cy) {
    var c = curZone().st; if (c.transformed) return;
    m.ents.forEach(function (e) {
      if (e.type !== 'cell') return;
      var cell = c.cells[e.slot], x = e.tx * T - cx, y = e.ty * T - cy, wild = !c.prepped || cell.st === 'weedy';
      var art = N.IMG[wild ? 'plot/cell_weedy' : (cell.mulch ? 'plot/cell_mulch' : 'plot/cell_bare')];   // Elliot's tiles; the old drawn ones are the fallback
      var key = wild ? 'tiles/grass_b' : 'tiles/mulch_floor';
      if (art) g.drawImage(art, x, y, 2 * T, 2 * T); else for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) g.drawImage(N.IMG[key], x + i * T, y + j * T);
      if (art) { /* the tile already carries its weeds or mulch */ } else if (wild) {
        g.fillStyle = 'rgba(40,90,20,0.38)'; g.fillRect(x, y, 2 * T, 2 * T);
        var tu = N.IMG['objects/tussock'];
        [[16, 40], [46, 44], [30, 26], [54, 22], [14, 14]].forEach(function (p) { g.drawImage(tu, x + p[0] - 16, y + p[1] - 14, 32, 25); });
      } else if (cell.mulch) {
        g.fillStyle = 'rgba(190,130,60,0.42)'; g.fillRect(x, y, 2 * T, 2 * T);
        CHIPS.forEach(function (p, k) { g.fillStyle = k % 2 ? '#a8702f' : '#d6a35e'; g.fillRect(x + p[0], y + p[1], 4, 2); });
      }
      g.strokeStyle = 'rgba(0,0,0,0.2)'; g.strokeRect(x + 0.5, y + 0.5, 2 * T - 1, 2 * T - 1);
    });
  }
  // the wooden bridge over the river in the awa: planks over the three-wide crossing, with posts and rails along both edges
  function drawBridge(cx, cy, bx, by, bw, bh) {
    var x0 = bx * T - cx, y0 = by * T - cy, w = bw * T, h = bh * T;
    g.fillStyle = '#3a2410'; g.fillRect(x0 - 4, y0 - 2, w + 8, h + 4);
    for (var r = 0; r < h / 8; r++) { g.fillStyle = r % 2 ? '#b8884a' : '#a87a3c'; g.fillRect(x0, y0 + r * 8, w, 7); g.fillStyle = '#6a4620'; g.fillRect(x0, y0 + r * 8 + 7, w, 1); }
    var post = N.IMG['plot/post'];
    [x0 - 4, x0 + w - 8].forEach(function (px) {
      g.fillStyle = '#7a5430'; g.fillRect(px + 2, y0 - 2, 4, h + 4);
      if (post) for (var k = 0; k < 3; k++) g.drawImage(post, px, y0 - 14 + k * (h / 2 - 8), 12, 28);
    });
  }
  var GROW_SET = { 1: 'shrub', 2: 'understorey', 3: 'canopy', 4: 'shade' };
  function drawCellPlant(e) {
    var z = curZone(), c = z.st, cell = c.cells[e.slot]; if (cell.st !== 'planted') return;
    var look = c.transformed ? 3 : lookStage(cell), key, sc = 1;
    if (look < 2 && N.IMG['plot/g_' + cell.sp + '_' + look]) key = 'plot/g_' + cell.sp + '_' + look;   // plants with their own growth pictures (the wetland species)
    else if (look === 0) key = 'seedlings/pot_sprout_ground';
    else if (look < 3 && N.IMG['plot/grow_' + GROW_SET[stageOfSpecies(cell.sp, z)] + '_1']) {   // Elliot's growth pictures for the young stages
      var set = GROW_SET[stageOfSpecies(cell.sp, z)], off = set === 'canopy' ? -1 : 0; key = 'plot/grow_' + set + '_' + (look + off);
    }
    else { key = N.matureKey(cell.sp); var m0 = N.IMG[key]; if (m0) { sc = Math.min(1, 84 / m0.width) * (look === 1 ? 0.45 : (look === 2 ? 0.72 : 1)); } }   // the same plant, growing up
    var im = N.IMG[key]; if (!im) return;
    var w = Math.round(im.width * sc), h = Math.round(im.height * sc), ax = e.x - G.cam.x, ay = e.y - 6 - G.cam.y;
    g.drawImage(im, Math.round(ax - w / 2), Math.round(ay - h + 2), w, h);
    var tu = N.IMG['objects/carex'];
    [[-24, 2], [22, 0], [0, 8]].slice(0, c.transformed ? 0 : cell.weed).forEach(function (p) { g.drawImage(tu, Math.round(ax + p[0] - 15), Math.round(ay + p[1] - 20), 30, 22); });   // weeds creeping in
    if (cell.hp < 3) { var hh = N.IMG['gen/heart']; for (var k = 0; k < cell.hp; k++) g.drawImage(hh, Math.round(ax - cell.hp * 6 + k * 12), Math.round(ay - h - 8)); }
  }

  // ---- tapping things on the plot ----
  async function tapCell(e) {
    var z = curZone(), c = z.st, cell = c.cells[e.slot];
    if (c.transformed) { ui.toast('A grown ' + N.seed[cell.sp].maori + ', planted by you. The forest is thriving.', 3000); return; }
    if (!c.prepped) { ui.toast('Overgrown! Clear the whole ' + (z === ZONES.wet ? 'zone' : 'plot') + ' first at the planning table.', 3000); return; }
    var mulchItem = { value: 'mulch', label: 'Spread mulch (x' + c.mulch + ')', sub: cell.mulch ? 'Already mulched.' : 'Stops weeds creeping back here.', icon: 'gen/mulch', disabled: c.mulch < 1 || cell.mulch };
    if (cell.st === 'planted') {
      var sd = N.seed[cell.sp], sn = stageOfSpecies(cell.sp, z) || 1, look = ['seedling', 'sapling', 'young tree', 'grown plant'][lookStage(cell)];
      var pick = await ui.choose(sd.maori + ' (stage ' + sn + ', ' + z.def.stages[sn - 1].name + ')',
        look + ', ' + cell.nights + ' night' + (cell.nights === 1 ? '' : 's') + ' in. Weeds ' + cell.weed + '/3, health ' + cell.hp + '/3.' + (isEstablished(cell) ? ' Established.' : (cell.weed >= 2 ? ' Choked by weeds, it has stopped growing.' : '')), [mulchItem, { value: 'dig', label: 'Dig it out', sub: 'Clears the patch so you can plant something else. Pot it up to sell it for more, or keep the seed.', icon: 'objects/seed_pickup' }]);
      if (pick === 'mulch') spreadMulch(cell);
      else if (pick === 'dig') await digOut(cell, sd);
      return;
    }
    var ch = await ui.choose('Cleared patch', 'Bare soil, ready for a plant.', [{ value: 'plant', label: 'Plant a seedling', sub: S.ride ? 'Pick a grown seedling from the nursery pots.' : 'Needs an e-bike or a ute to haul the plants out.' }, mulchItem]);
    if (ch === 'mulch') spreadMulch(cell); else if (ch === 'plant') await plantOut(cell);
  }
  // lift a plant out to make room for another (the stage you reached stays open). The seed comes back to the pouch.
  async function digOut(cell, sd) {
    var free = -1; S.pots.forEach(function (p, i) { if (free < 0 && !p.seed && potVisible(i) && !isShadeSlot(i)) free = i; });
    var mult = MATURITY[lookStage(cell)], items = [];
    if (free >= 0) items.push({ value: 'pot', label: 'Dig it out and pot it up', sub: 'It goes into an empty nursery pot as a grown plant you can sell or plant out again. ' + (mult > 1 ? 'Worth ' + mult + ' times as much for the time it spent in the ground.' : 'It is still a seedling, so no bonus yet.'), icon: sd.sprite });
    items.push({ value: 'seed', label: 'Dig it out and keep the seed', sub: free < 0 ? 'No empty nursery pot, so you get the seed back.' : 'Just the seed back in your pouch.', icon: 'objects/seed_pickup' });
    var ch = await ui.choose('Dig out the ' + sd.maori + '?', 'The patch goes back to bare soil. The stages you have already opened stay open.', items);
    if (!ch) return;
    if (ch === 'pot') { var np = blankPot(); np.seed = cell.sp; np.germ = true; np.prog = N.TIER[sd.tier].germ; np.hp = cell.hp || 3; np.bonus = mult; S.pots[free] = np; } else S.seeds.push(cell.sp);
    cell.st = 'cleared'; cell.sp = null; cell.nights = 0; cell.weed = 0; cell.hp = 3;
    N.spend(1); N.passTime(10); N.audio.play('good'); ui.hud(); refreshOcc();
    ui.toast(ch === 'pot' ? sd.maori + ' is potted up in the nursery' + (mult > 1 ? ' (worth x' + mult + ').' : '.') : sd.maori + ' is out. The seed is back in your pouch.', 3200);
  }
  function spreadMulch(cell) { var c = curZone().st; c.mulch--; cell.mulch = true; N.spend(0.25); N.audio.play('good'); ui.toast('Mulch down. Weeds will struggle here.'); }
  function takeMulch() {
    var c = curZone().st; if (c.mulchDay !== S.day) { c.mulchDay = S.day; c.mulchTaken = 0; }
    if (c.mulchTaken >= 8) { ui.toast('The mulch pile is spent for today. It refills overnight.', 2800); return; }
    c.mulchTaken += 2; c.mulch += 2; N.spend(0.25); N.audio.play('good'); ui.toast('Two bags of mulch. You have ' + c.mulch + '.');
  }
  async function plantOut(cell) {
    if (!S.ride) { ui.toast('You need an e-bike or a ute to haul plants out here. Sell plants and buy one at the order board by the nursery shed.', 4200); return; }
    if (S.ride !== 'ute' && S.outDay === S.day) { ui.toast('The e-bike only carries one plant a day. Back tomorrow, or save up for a ute.', 3600); return; }
    var z = curZone(), ok = unlockedStage(z), items = [];
    S.pots.forEach(function (p, i) {
      if (!p.seed || !p.germ || !potVisible(i)) return;
      var sd0 = N.seed[p.seed], sn0 = stageOfSpecies(p.seed, z);
      if (!sn0 || (z === ZONES.dry && sd0.wet)) { items.push({ value: i, label: sd0.maori + ' (' + sd0.common + ')', icon: sd0.sprite, disabled: true, sub: z === ZONES.wet ? 'This one belongs in the dry restoration plot, not the wetland.' : 'A wetland plant. It belongs in the wetland zone, not this dry plot.' }); return; }
      var sd = N.seed[p.seed], sn = sn0, locked = sn > ok, soft = !!p.shaded && !sd.shade && (p.hard || 0) < 2 || (isShadeSlot(i) && !sd.shade);
      items.push({ value: i, label: sd.maori + ' (' + sd.common + ')', icon: sd.sprite, disabled: locked || !!p.prob || soft,
        sub: 'Stage ' + sn + ': ' + z.def.stages[sn - 1].name + (locked ? '. Locked until stage ' + (sn - 1) + ' is established.' : '') + (p.prob ? '. Fix the pot first.' : '') + (soft && !locked ? '. Still soft from the shade house, harden it off (' + Math.min(2, p.hard || 0) + '/2 nights).' : '') });
    });
    if (!items.length) { ui.toast('No grown seedlings yet. Check the pots in the nursery.', 3000); return; }
    var i = await ui.choose('Plant which seedling?', 'Only germinated seedlings can go out.', items);
    if (i == null) return;
    if (S.ride !== 'ute') S.outDay = S.day;
    var p = S.pots[i]; cell.st = 'planted'; cell.sp = p.seed; cell.nights = 0; cell.weed = 0; cell.hp = p.hp || 3;
    S.pots[i] = blankPot();
    N.audio.play('seed'); N.spend(0.5); ui.toast(N.seed[cell.sp].maori + ' is in the ground. Keep the weeds off it!', 2800);
  }
  function toggleCellTrap(e) {
    var c = curZone().st; c.traps[e.slot] = !c.traps[e.slot]; N.audio.play(c.traps[e.slot] ? 'good' : 'tap'); if (c.traps[e.slot]) N.spend(0.25);
    ui.toast(c.traps[e.slot] ? 'Trap set. It will catch one rat overnight.' : 'Trap packed away.');
  }
  async function tapPlanning() {
    var z = curZone(), c = z.st, alive = z.def.nasty.filter(function (id) { return G.map.byId(id); }).length, items = [];
    var eater = !!S.tools.weed_eater, spray = !!S.tools.spray_bottle, planted = plantedCells(z).length;
    if (!c.prepped) items.push({ value: 'prep', label: 'Clear the whole plot', icon: 'ui/tool_weed_eater', disabled: alive > 0 || !(eater || spray),
      sub: alive ? alive + ' nasty weed' + (alive > 1 ? 's' : '') + ' still dig in round the edge. Beat them first.' : (eater || spray ? 'One move clears every patch, with the weed eater or spray bottle.' : 'You need the weed eater or the spray bottle.') });
    else items.push({ value: 'release', label: 'Release the plants', icon: 'ui/tool_spray_bottle', disabled: !planted, sub: planted ? 'Free every planted patch from creeping weeds.' : 'Nothing planted yet.' });
    items.push({ value: 'progress', label: 'Restoration progress', sub: 'The stages and what unlocks each one.' });
    var v = await ui.choose('Planning table', 'Stage ' + unlockedStage(z) + ' of ' + z.def.stages.length + ' is open. Mulch: ' + c.mulch + ' bags.', items);
    if (v === 'prep') await doPrep(eater, spray); else if (v === 'release') await doRelease(); else if (v === 'progress') await ui.guide(z === ZONES.wet ? 'wetland' : 'restoration');
  }
  async function doPrep(eater, spray) {
    var how = (eater && spray) ? await ui.choose('How will you clear it?', null, [
      { value: 'eater', label: 'Weed eater', sub: 'Loud and quick. 3 energy.', icon: 'ui/tool_weed_eater' },
      { value: 'spray', label: 'Spray bottle', sub: 'Gentler and cheaper, but slower. 1 energy.', icon: 'ui/tool_spray_bottle' }]) : (eater ? 'eater' : 'spray');
    if (!how) return;
    var z = curZone(), c = z.st; N.spend(how === 'eater' ? 3 : 1); N.passTime(how === 'eater' ? 45 : 70); c.prepped = true;
    c.cells.forEach(function (cell) { if (cell.st === 'weedy') cell.st = 'cleared'; });
    N.audio.play('good');
    await bumpTicket('wet', 1);   // a restoration zone cleared in one go counts as 1 towards the wet zone ticket
    await ui.say(['You clear every patch in one go.', z === ZONES.wet ? 'Now plant the edge and shelter plants first: pūrei, tī kōuka, harakeke and mānuka. Mulch and traps help, and the weeds will creep back every night.' : 'Now plant your pioneers first: mānuka, kānuka, harakeke and hukihuki. Mulch and traps help, and the weeds will creep back every night.']);
  }
  async function doRelease() {
    var z = curZone(), c = z.st, planted = plantedCells(z);
    var how = await ui.choose('How will you release them?', 'Freeing young plants from weeds is called releasing.', [
      { value: 'hand', label: 'By hand', sub: 'Slow and kind to the plants. 2.5 energy.', icon: 'gen/gloves' },
      { value: 'spray', label: 'Spray', sub: 'Quick and cheap, but it can hurt unmulched seedlings. 0.75 energy.', icon: 'ui/tool_spray_bottle', disabled: !S.tools.spray_bottle }]);
    if (!how) return;
    var hurt = 0;
    N.spend(how === 'hand' ? 2.5 : 0.75); N.passTime(how === 'hand' ? 40 : 10);
    planted.forEach(function (cell) {
      cell.weed = 0;
      if (how === 'spray' && !cell.mulch && Math.random() < 0.25) { cell.hp = Math.max(1, cell.hp - 1); hurt++; }
    });
    N.audio.play(hurt ? 'bad' : 'good');
    await ui.say(how === 'hand' ? 'Every plant is clear of weeds. Slow work, but no harm done.' : (hurt ? 'Clear! But the spray caught ' + hurt + ' seedling' + (hurt > 1 ? 's' : '') + '. Mulch protects them next time.' : 'Clear, and no seedlings were hurt. Lucky.'));
  }

  // ---- overnight: weeds creep back, plants grow, rats raid, milestones unlock ----
  function plotNight() { return plotNightZone(ZONES.dry).concat(plotNightZone(ZONES.wet)); }
  function plotNightZone(z) {
    var c = z.st, rep = [], wet = z === ZONES.wet, nm = wet ? 'Wetland' : 'Plot'; if (!c.unlocked || c.transformed) return rep;
    var cells = c.cells, cols = z.def.cols, rows = Math.ceil(cells.length / cols), planted = cells.filter(function (x) { return x.st === 'planted'; }); if (!planted.length) return rep;
    var before = unlockedStage(z);
    planted.forEach(function (cell) {
      var i = cells.indexOf(cell), r = Math.floor(i / cols), col = i % cols, nb = 0;
      [[r - 1, col], [r + 1, col], [r, col - 1], [r, col + 1]].forEach(function (p) { if (p[0] >= 0 && p[0] < rows && p[1] >= 0 && p[1] < cols && cells[p[0] * cols + p[1]] && cells[p[0] * cols + p[1]].st === 'planted') nb++; });
      var gain = (cell.mulch || Math.random() > 0.7 || (nb >= 2 && Math.random() < 0.5)) ? 0 : 1;        // weeds creep on most nights; mulch and close planting keep them down
      cell.weed = Math.min(3, cell.weed + gain);
      if (cell.hp < 3 && cell.weed <= 1) cell.hp++;
      if (cell.weed < 2) cell.nights++;
      if (cell.weed >= 3) cell.hp = Math.max(1, cell.hp - 1);
    });
    var rats = planted.length >= 4 ? 2 : 1, set = c.traps.filter(Boolean).length, caught = Math.min(rats, set), n, i;
    for (n = 0, i = 0; n < caught && i < c.traps.length; i++) if (c.traps[i]) { c.traps[i] = false; n++; }
    S.stats.trapped += caught;
    if (caught) rep.push(nm + ' traps caught ' + caught + ' rat' + (caught > 1 ? 's' : '') + '.');
    var raiders = rats - caught, chewed = 0;
    while (raiders-- > 0) { if (Math.random() > 0.6) continue; var tgt = planted[Math.floor(Math.random() * planted.length)]; if (tgt.hp > 1) { tgt.hp--; chewed++; } }
    if (chewed) rep.push('Rats got into the ' + nm.toLowerCase() + ' and chewed ' + chewed + ' plant' + (chewed > 1 ? 's' : '') + '. Set the traps.');
    var choked = planted.filter(function (x) { return x.weed >= 2; }).length;
    if (choked) rep.push(choked + ' ' + nm.toLowerCase() + ' plant' + (choked > 1 ? 's are' : ' is') + ' choked by weeds and not growing. Release them!');
    var after = unlockedStage(z);
    if (after > before) rep.push((wet ? 'Wetland' : 'Restoration') + ' milestone! Stage ' + after + ' is open: ' + z.def.stages[after - 1].name + '.');
    if (!c.done && stageInfo(z.def.stages.length, z).met) { c.done = true; rep.push(wet ? 'The wetland is fully restored. Every layer of the swamp is back!' : 'The plot is fully restored. Every layer of the forest is back!'); }
    return rep;
  }

  // ================= LOOP / BOOT =================
  // ---- test shortcuts, only available with ?debug on the link ----
  function debugMenu() {
    if (ui.blocking || G.busy || N.battleActive()) return;
    ui.choose('Debug (not saved)', 'Shortcuts for testing, grouped by stage. Debug games never overwrite your real save.', [
      { header: 'Chapter 1: nursery and ngahere' },
      { value: 'king', label: 'Jump to the Rat King', sub: 'All seedlings up, tools found, standing at his den.' },
      { value: 'tools', label: 'Give all tools', sub: 'Plus fertiliser, speed grow and snacks.' },
      { value: 'seeds', label: 'Give all 12 seeds', sub: 'Into your pouch, ready to plant.' },
      { value: 'grow', label: 'Germinate every planted seed' },
      { value: 'energy', label: 'Refill energy' },
      { value: 'critters', label: 'Spot every critter' },
      { value: 'time', label: 'Skip to 3:55pm', sub: 'Test the forced knock-off.' },
      { header: 'Selling and vehicles' },
      { value: 'money', label: 'Selling: give $1000', sub: 'For testing the order board.' },
      { value: 'irr', label: 'Nursery: buy the tank and irrigation', sub: 'Sets the dials to dry 3, wet 1, shade 2 days.' },
      { value: 'benches', label: 'Nursery: buy the tank, irrigation and both bench steps', sub: '20 nursery pots, $1000 if you have none.' },
      { value: 'growweeds', label: 'Weeds: grow a day\'s worth now', sub: 'Needs the Rat King beaten. About 4 in the ngahere, 3 in the awa once it is open.' },
      { value: 'irrsick', label: 'Nursery: give every zone mildew and flies', sub: 'For testing the zone spray.' },
      { value: 'ticketreset', label: 'Spray tickets: take them all away (see them locked)', sub: 'Resets every count to 0 and locks all three zone sprays.' },
      { value: 'ticket29', label: 'Spray tickets: every zone one weed short', sub: 'Dry 29 of 30, wet 49 of 50, shade 79 of 80. The next right-tool weed earns each.' },
      { value: 'ticketgive', label: 'Spray tickets: give all three', sub: 'Unlocks every zone spray straight away.' },
      { value: 'weedpots', label: 'Nursery: put weeds on a few pots', sub: 'Moss on up to 4 pots, to beat by hand and watch the count.' },
      { value: 'irrnight', label: 'Nursery: run a night now', sub: 'Shows the morning report. Skips the day clock.' },
      { value: 'sellplants', label: 'Selling: fill the nursery with grown plants', sub: 'Twelve germinated seedlings, mixed rarity, ready to sell.' },
      { value: 'ebike', label: 'Vehicles: get the e-bike', sub: 'Adds the Ride button. Opens chapter 2 if the Rat King is beaten.' },
      { value: 'ute', label: 'Vehicles: get the ute', sub: 'Adds the Ride button, no plant limit.' },
      { header: 'Chapter 2: restoration plot and shade house' },
      { value: 'c2', label: 'Chapter 2: go to the restoration plot', sub: 'Marks the game as won, 12 grown seedlings in the pots, mulch and all tools.' },
      { value: 'c2seeds', label: 'Chapter 2: grow the shade seeds', sub: 'Four germinated shade seedlings in the shade house pots.' },
      { value: 'c2night', label: 'Chapter 2: run a night on the plot', sub: 'Weeds creep, plants grow, rats raid. Report shows as a toast.' },
      { value: 'c2fill', label: 'Chapter 2: fill and finish the plot', sub: 'All 16 cells planted and grown. Shows the finished look.' },
      { value: 'c2shade', label: 'Chapter 2: go to the shade house', sub: 'Unlocks chapter 2 and walks you into the shade house.' },
      { header: 'Chapter 2: the forest and the awa' },
      { value: 'tfplot', label: 'Play the restoration plot transformation', sub: 'A fully planted, weed free plot, then the Years later scene and the forest.' },
      { value: 'c2grow', label: 'Chapter 2: finish the plot and grow the forest', sub: 'Fills the plot, makes it weed free, then knock off to see the transformation.' },
      { value: 'c2awa', label: 'Chapter 2: go to the awa', sub: 'Transforms the plot if needed and walks you into the awa.' },
      { value: 'c2crit', label: 'Chapter 2: spot the four new critters' },
      { header: 'Level 2: the wetland zone' },
      { value: 'tfwet', label: 'Play the wetland transformation', sub: 'A fully planted wetland, then the Years later scene and the swamp forest.' },
      { value: 'wetland', label: 'Wetland: go to the wetland zone', sub: 'Opens it, gives you the ute and the wetland seeds, and takes you there.' },
      { value: 'wetforest', label: 'Wetland: turn it into a swamp forest now', sub: 'Plants the zone, defeats the Queen and grows the forest, with some of your trees already up.' },
      { value: 'queen', label: 'Wetland: finish the zone and face the Stoat Queen puzzle', sub: 'Marks the wetland restored and puts you by her lair, for the puzzle boards.' },
      { header: 'Level 2: the Stoat Queen hunts' },
      { value: 'hunt0', label: 'Stoat Queen: hunt 1, the reed maze', sub: 'Jumps straight into the first hunt.' },
      { value: 'hunt1', label: 'Stoat Queen: hunt 2, the pack and the cat', sub: 'Jumps straight into the second hunt.' },
      { value: 'hunt2', label: 'Stoat Queen: hunt 3, the Queen herself', sub: 'Jumps straight into the third hunt. Winning it finishes level 2.' }
    ]).then(function (v) {
      if (!v) return;
      if (v === 'tools' || v === 'king') {
        ['spray_bottle', 'baking_soda', 'silky_saw', 'loppers', 'weed_eater', 'gel'].forEach(function (t) { S.tools[t] = true; });
        S.fert = Math.max(S.fert, 5); S.speed = Math.max(S.speed, 5); S.snacks = 3; S.boosts = { whetstone: 3, gloves: 3, sweet: 3 };
      }
      if (v === 'seeds') { N.SEEDS.forEach(function (sd) { if (!S.got[sd.id]) { S.got[sd.id] = true; S.seeds.push(sd.id); } }); }
      if (v === 'grow') { S.pots.forEach(function (p) { if (p.seed) { p.germ = true; p.prob = null; } }); checkAllGerminated(); }
      if (v === 'energy') S.energy = S.maxEnergy;
      if (v === 'time') { S.clock = 955; G.warn30 = G.warn10 = true; }
      if (v === 'critters') { N.CRITTERS.forEach(function (c) { S.spotted[c.id] = true; S.buffs[c.id] = N.TIER[c.tier].buff; }); applyBuffEffects(); }
      if (v === 'c2' || v === 'c2seeds' || v === 'c2fill') {
        ['spray_bottle', 'baking_soda', 'silky_saw', 'loppers', 'weed_eater', 'gel'].forEach(function (t) { S.tools[t] = true; });
        S.stage = 8; S.potsOut = true; S.energy = S.maxEnergy;
      }
      if (v === 'c2') {
        var cc = c2(); S.won = true; cc.unlocked = true; c2(); cc.mulch = Math.max(cc.mulch, 8);
        N.SEEDS.forEach(function (sd, i) { var p = S.pots[i]; if (!cc.cells.some(function (x) { return x.sp === sd.id; })) { p.seed = sd.id; p.germ = true; p.prob = null; p.prog = 3; p.hp = 3; } S.got[sd.id] = true; });
        S.seeds = []; refreshOcc();
        G.map = G.maps.plot; S.map = 'plot'; N.audio.scene('ngahere'); G.player.x = 3 * T + 16; G.player.y = 9 * T + 28; G.player.path = []; G.noEnc = 999;
        ui.toast('At the restoration plot. Beat the 3 weeds, then use the planning table.', 3500);
      }
      if (v === 'c2shade') {
        var cs = c2(); S.won = true; cs.unlocked = true; c2(); S.stage = 8; S.potsOut = true; refreshOcc();
        G.map = G.maps.shade; S.map = 'shade'; N.audio.scene('nursery'); G.player.x = 10 * T + 16; G.player.y = 5 * T + 28; G.player.path = []; G.noEnc = 999;
        ui.toast('In the shade house. Plant the shade seeds here.', 3000);
      }
      if (/^c2/.test(String(v))) S.ride = 'ute';   // debug shortcuts skip the one-plant-a-day limit
      if (v === 'c2grow' || v === 'c2awa' || v === 'c2crit') {
        ['spray_bottle', 'baking_soda', 'silky_saw', 'loppers', 'weed_eater', 'gel'].forEach(function (t) { S.tools[t] = true; });
        S.stage = 8; S.potsOut = true; S.energy = S.maxEnergy; S.won = true; var cg = c2(); cg.unlocked = true; c2(); cg.prepped = true;
        var ord = []; N.C2.stages.forEach(function (st) { st.species.forEach(function (id) { ord.push(id); }); });
        if (v === 'c2grow' || !cg.transformed) cg.cells.forEach(function (cell, i) { cell.st = 'planted'; cell.sp = ord[i]; cell.nights = 8; cell.weed = 0; cell.hp = 3; cell.mulch = true; });
        cg.done = true;
      }
      if (v === 'c2grow') { G.map = G.maps.nursery; S.map = 'nursery'; G.player.x = 9 * T + 16; G.player.y = 12 * T + 28; G.player.path = []; ui.toast('The plot is full and weed free. Knock off for the night to see it grow up.', 4000); }
      if (v === 'c2awa') { if (!c2().transformed) applyTransform(); G.map = G.maps.awa; S.map = 'awa'; N.audio.scene('ngahere'); G.player.x = 3 * T + 16; G.player.y = 16 * T + 28; G.player.path = []; G.noEnc = 999; spawnDaily(false); ui.toast('In the awa.', 2500); }
      if (v === 'wetland') {
        S.won = true; S.stage = Math.max(S.stage, 8); S.potsOut = true; S.ride = 'ute'; var cw = c2(); cw.unlocked = true; if (!cw.transformed) applyTransform(); c3().unlocked = true; refreshOcc();
        N.SEEDS3.forEach(function (sd, i) { var p = S.pots[i]; if (p && !p.seed) { p.seed = sd.id; p.germ = true; p.prob = null; p.prog = 3; p.hp = 3; } S.got[sd.id] = true; });
        ['weed_eater', 'spray_bottle', 'silky_saw', 'loppers', 'pole_snips'].forEach(function (t) { S.tools[t] = true; }); S.energy = S.maxEnergy;
        G.map = G.maps.wet; S.map = 'wet'; N.audio.scene('ngahere'); G.player.x = 3 * T + 16; G.player.y = 4 * T + 28; G.player.path = []; G.noEnc = 999; ui.hud();
        ui.toast('At the wetland zone. Beat the three weeds, then use the planning table.', 3500);
      }
      if (v === 'tfplot' || v === 'tfwet') {
        S.won = true; S.stage = Math.max(S.stage, 8); S.potsOut = true; S.ride = 'ute'; var ctf = c2(); ctf.unlocked = true; refreshOcc();
        if (v === 'tfplot') {
          ctf.transformed = false; ctf.prepped = true; ctf.done = true; ctf.grove = [];
          var ordp = []; N.C2.stages.forEach(function (st) { st.species.forEach(function (id) { ordp.push(id); }); });
          ctf.cells.forEach(function (cell, i) { cell.st = 'planted'; cell.sp = ordp[i]; cell.nights = 9; cell.weed = 0; cell.hp = 3; cell.mulch = true; S.got[ordp[i]] = true; });
          G.maps.plot = N.buildPlot(); hookCritters(G.maps.plot); refreshOcc();
          G.map = G.maps.plot; S.map = 'plot'; G.player.x = 3 * T + 16; G.player.y = 9 * T + 28; G.player.path = [];
          G.noEnc = 999; ui.hud(); playPlotTransform();
        } else {
          if (!ctf.transformed) applyTransform();
          var ctw = c3(); ctw.unlocked = true; ctw.transformed = false; ctw.prepped = true; ctw.done = true; ctw.bossDone = true; ctw.boards = 3; ctw.grove = [];
          ['purei', 'tikouka', 'harakeke', 'manuka', 'astelia', 'hukihuki', 'kahikatea', 'pukatea'].forEach(function (id, i) { var cell = ctw.cells[i]; cell.st = 'planted'; cell.sp = id; cell.nights = 9; cell.weed = 0; cell.hp = 3; S.got[id] = true; });
          G.maps.wet = N.buildWet(); refreshOcc(); G.map = G.maps.wet; S.map = 'wet'; G.player.x = 3 * T + 16; G.player.y = 4 * T + 28; G.player.path = [];
          G.noEnc = 999; ui.hud(); playWetTransform();
        }
      }
      if (v === 'wetforest') {
        S.won = true; S.stage = Math.max(S.stage, 8); S.potsOut = true; S.ride = 'ute'; var cwf = c2(); cwf.unlocked = true; if (!cwf.transformed) applyTransform();
        var c3f = c3(); c3f.unlocked = true; c3f.boards = 3; c3f.bossDone = true; refreshOcc();
        ['purei', 'tikouka', 'harakeke', 'manuka', 'astelia', 'hukihuki', 'kahikatea', 'pukatea'].forEach(function (id, i) { var cell = c3f.cells[i]; cell.st = 'planted'; cell.sp = id; cell.nights = 9; cell.weed = 0; cell.hp = 3; S.got[id] = true; });
        applyWetTransform(); for (var gi = 0; gi < 30; gi++) growGrove(ZONES.wet);
        G.map = G.maps.wet; S.map = 'wet'; N.audio.scene('ngahere'); G.player.x = 3 * T + 16; G.player.y = 4 * T + 28; G.player.path = []; G.noEnc = 999; ui.hud();
        ui.toast('The wetland is a swamp forest. Shake the trees for seed.', 3500);
      }
      if (v === 'queen') {
        S.won = true; S.stage = Math.max(S.stage, 8); S.potsOut = true; S.ride = 'ute'; var cq = c2(); cq.unlocked = true; if (!cq.transformed) applyTransform(); var c3q = c3(); c3q.unlocked = true; c3q.done = true; c3q.bossDone = false; c3q.boards = 0;
        ['weed_eater', 'spray_bottle', 'silky_saw', 'loppers', 'pole_snips'].forEach(function (t) { S.tools[t] = true; }); S.energy = S.maxEnergy; S.snacks = 3; refreshOcc();
        G.map = G.maps.wet; S.map = 'wet'; N.audio.scene('ngahere'); G.player.x = 22 * T + 16; G.player.y = 4 * T + 28; G.player.path = []; G.noEnc = 999; ui.hud();
        ui.toast('The wetland is done. Tap the lair at the top right to face the Stoat Queen.', 3800);
      }
      if (/^hunt[012]$/.test(String(v))) {
        var hb = +String(v).charAt(4);
        S.won = true; S.stage = Math.max(S.stage, 8); S.potsOut = true; var chh = c2(); chh.unlocked = true; if (!chh.transformed) applyTransform();
        var c3h = c3(); c3h.unlocked = true; c3h.done = true; c3h.bossDone = false; c3h.boards = hb; refreshOcc(); endHunt();
        enterHunt(hb);
      }
      if (v === 'money') { S.money = (S.money | 0) + 1000; ui.hud(); ui.toast('+$1000', 1800); }
      if (v === 'irr') { var iq = irrState(); iq.tank = iq.pipes = true; iq.every = { dry: 3, wet: 1, shade: 2 }; iq.cnt = { dry: 0, wet: 0, shade: 0 }; refreshOcc(); ui.toast('Tank and irrigation in. Dials: dry 3, wet 1, shade 2.', 2400); return; }
      if (v === 'ticketreset') { S.sprayTicket = false; S.tickets = { dry: false, wet: false, shade: false }; S.stats.hand = 0; S.stats.cnt = { dry: 0, wet: 0, shade: 0 }; ui.toast('All three spray tickets removed. The zone sprays are locked.', 2600); return; }
      if (v === 'ticket29') { tix(); ['dry', 'wet', 'shade'].forEach(function (z) { S.tickets[z] = false; S.stats.cnt[z] = TICKETS[z].goal - 1; }); ui.toast('Every ticket is one weed short. Beat one with the right tool for each zone.', 3000); return; }
      if (v === 'ticketgive') { tix(); ['dry', 'wet', 'shade'].forEach(function (z) { S.tickets[z] = true; S.stats.cnt[z] = Math.max(S.stats.cnt[z] || 0, TICKETS[z].goal); }); ui.toast('All three spray tickets given.', 2400); return; }
      if (v === 'weedpots') { var wn = 0; S.pots.forEach(function (p, i) { if (wn >= 4 || !potVisible(i) || i >= 12 || p.prob) return; if (!p.seed) { p.seed = 'manuka'; p.prog = 0; p.germ = false; p.hp = 3; } p.prob = 'moss'; wn++; }); ui.toast(wn + ' pots have moss now. Tap one and pick Peel by hand.', 2800); return; }
      if (v === 'benches') { var qb = irrState(); qb.tank = true; qb.pipes = true; S.benches = 2; S.won = true; S.potsOut = true; if (S.stage < 8) S.stage = 8; ensurePots(28); refreshOcc(); ui.toast('Tank, irrigation and 20 nursery pots are in.', 2600); return; }
      if (v === 'growweeds') { var gw = growWeeds(G.maps.ngahere, WEEDS_NGAHERE, 4, 12) + (S.c2 && S.c2.transformed && G.maps.awa ? growWeeds(G.maps.awa, WEEDS_AWA, 3, 8) : 0); refreshOcc(); ui.toast(gw + ' new weeds grew' + (S.won ? '.' : ' (daily weeds are only automatic after the Rat King).'), 2600); return; }
      if (v === 'irrsick') { S.pots.forEach(function (p, i) { if (potVisible(i) && !p.seed) { p.seed = 'manuka'; p.prog = 0; p.germ = false; } if (potVisible(i) && p.seed && !p.prob) p.prob = (i % 2 ? 'powdery_mildew' : 'sciarid_fly'); }); ui.toast('Pots are sick.', 1800); return; }
      if (v === 'irrnight') { var rr = processNight(); ui.say(rr.length ? rr.join('\n\n') : 'A quiet night.'); return; }
      if (v === 'sellplants') {
        S.stage = Math.max(S.stage, 8); S.potsOut = true; S.won = true;
        N.SEEDS.forEach(function (sd, i) { var p = S.pots[i]; if (!p.seed) { p.seed = sd.id; p.germ = true; p.prob = null; p.prog = 3; p.hp = 3; S.got[sd.id] = true; } });
        S.seeds = []; refreshOcc(); ui.toast('The nursery pots are full of grown plants. Tap one to sell.', 3200);
      }
      if (v === 'ebike' || v === 'ute') { S.ride = v; if (checkC2Unlock()) ui.toast('Chapter 2 is open.', 2400); else ui.toast('Got the ' + (v === 'ute' ? 'ute' : 'e-bike') + '. Tap Ride.', 2400); ui.hud(); }
      if (v === 'c2crit') { if (!c2().transformed) applyTransform(); N.CRITTERS2.forEach(function (cc) { S.spotted[cc.id] = true; S.buffs[cc.id] = N.TIER[cc.tier].buff; }); applyBuffEffects(); ui.toast('Spotted the four new critters.', 2500); }
      if (v === 'c2seeds') {
        c2().unlocked = true; c2();
        N.SEEDS2.forEach(function (sd, i) { var p = S.pots[12 + i]; if (!p) return; p.shaded = true; p.seed = sd.id; p.germ = true; p.prog = 3; p.prob = null; p.hp = 3; S.got[sd.id] = true; });
        ui.toast('Four shade seedlings are in the shade house pots.', 2500);
      }
      if (v === 'c2night') { var cr = plotNight(); S.day++; ui.toast(cr.length ? cr.join(' ') : 'A quiet night on the plot.', 4500); }
      if (v === 'c2fill') {
        var cf = c2(); S.won = true; cf.unlocked = true; c2(); cf.prepped = true;
        var order = []; N.C2.stages.forEach(function (st) { st.species.forEach(function (id) { order.push(id); }); });
        cf.cells.forEach(function (cell, i) { cell.st = 'planted'; cell.sp = order[i]; cell.nights = 8; cell.weed = 0; cell.hp = 3; cell.mulch = i % 2 === 0; });
        cf.done = true; refreshOcc(); ui.toast('Plot filled and grown.', 2500);
      }
      if (v === 'king') {
        S.stage = 8; S.potsOut = true;
        N.SEEDS.forEach(function (sd, i) { var p = S.pots[i]; p.seed = sd.id; p.germ = true; p.prob = null; p.prog = 3; S.got[sd.id] = true; });
        S.seeds = []; S.denOpen = true; S.won = false; S.energy = S.maxEnergy;
        G.map = G.maps.ngahere; S.map = 'ngahere'; G.player.x = 19 * T + 16; G.player.y = 5 * T + 28; G.player.path = []; G.noEnc = 999;
        refreshOcc(); ui.hud();
        ui.toast('At the den. Tap the log to start the fight.', 3000);
      }
      ui.hud();
    });
  }
  G.processNight = processNight; G.countWeeds = countWeeds; G.applyTransform = applyTransform; G.growWeeds = growWeeds; G.spawnDaily = spawnDaily; G.bumpTicket = bumpTicket; G.night = night; G.newDay = newDay; G.getHunt = function () { return HUNT; }; G.placeCritters = placeCritters; G.hitEnt = hitEnt; G.approach = approach; G.walkToCell = walkToCell; // used by the automated playthrough tests
  var last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (ts - last) / 1000); last = ts; G.t = ts;
    if (G.mode !== 'play') return;
    if (N.battleActive()) { g.setTransform(G.Z, 0, 0, G.Z, 0, 0); g.imageSmoothingEnabled = false; N.drawBattle(g, G.LW, G.LH, G.Z, dt, ts); return; }
    update(dt); drawWorld();
  }
  // ================= SAVE / LOAD (localStorage, this device only) =================
  var SAVE_KEY = 'ngahere-quest-save-v1';
  function isDyn(e) { return /^(sp|pk|w)0\./.test(e.id || ''); }
  N.hasSave = function () { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } };
  N.peekSave = function () { try { var d = JSON.parse(localStorage.getItem(SAVE_KEY)); return d && d.S ? d : null; } catch (e) { return null; } };
  N.clearSave = function () { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} };
  N.debugMode = /[?&]debug\b/.test(location.search);
  N.save = function () {
    if (!S || G.mode !== 'play' || N.debugMode || (G.map && G.map.id === 'hunt')) return false;   // no saving on a hunt map: its tiles mean nothing on the wetland map
    var w = { dead: [], open: [], shaken: [], broken: [], extra: [] };
    ['nursery', 'ngahere', 'plot', 'shade', 'awa', 'wet'].forEach(function (mid) {
      G.maps[mid].ents.forEach(function (e) {
        if (!e.id || e.type === 'wander') return;
        if (/^(sp|pk)0\./.test(e.id)) { if (!e.dead) w.extra.push({ map: mid, type: e.type, enemy: e.enemy, kind: e.kind, seed: e.seed, tx: e.tx, ty: e.ty }); return; }
        if (e.dead) w.dead.push(mid + ':' + e.id);
        if (e.open) w.open.push(mid + ':' + e.id);
        if (e.shaken) w.shaken.push(mid + ':' + e.id);
        if (e.broken) w.broken.push(mid + ':' + e.id);
      });
    });
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, S: S, w: w, px: Math.round(G.player.x), py: Math.round(G.player.y) }));
      return true;
    } catch (e) { return false; }
  };
  function applySave(d) {
    var w = d.w || {}, ng = G.maps.ngahere, nu = G.maps.nursery;
    // drop the pickups the fresh daily spawn made; the saved ones replace them
    ng.ents = ng.ents.filter(function (e) { return !(e.type === 'pickup' && e.kind !== 'seed' && !e.dead); });
    function look(key) { var i = key.indexOf(':'); return G.maps[key.slice(0, i)].byId(key.slice(i + 1)); }
    (w.dead || []).forEach(function (k) { var e = look(k); if (e) e.dead = true; });
    (w.open || []).forEach(function (k) { var e = look(k); if (e) e.open = true; });
    (w.shaken || []).forEach(function (k) { var e = look(k); if (e) e.shaken = true; });
    (w.broken || []).forEach(function (k) { var e = look(k); if (e) e.broken = true; });
    (w.extra || []).forEach(function (x) {
      var m = G.maps[x.map];
      if (x.type === 'weed') m.add(N.E('weed', 'weeds/' + x.enemy + '_small', x.tx, x.ty, { id: 'sp0.' + Math.random(), enemy: x.enemy, solid: true }));
      else if (x.kind === 'seed') m.add(N.E('pickup', 'objects/seed_pickup', x.tx, x.ty, { kind: 'seed', seed: x.seed, id: 'pk0.' + Math.random() }));
      else m.add(N.E('pickup', null, x.tx, x.ty, { kind: x.kind, id: 'pk0.' + Math.random() }));
    });
    G.map = G.maps[S.map] || nu; S.map = G.map.id;
    G.player.x = d.px; G.player.y = d.py; G.player.path = [];
    G.follower.x = d.px; G.follower.y = d.py;
    applyBuffEffects(); refreshOcc();
  }
  window.addEventListener('pagehide', function () { N.save(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) N.save(); });

  N.start = async function (name, saved) {
    if (saved) { S = N.S = saved.S; if (S.maxEnergy < 12) { S.maxEnergy = 12; S.energy = 12; } S.lunchDay = S.lunchDay || 0; if (S.snacks == null) S.snacks = 3; S.pots.forEach(function (p) { if (p.hp == null) p.hp = 3; }); ['seen', 'learned'].forEach(function (k) { if (S[k] && S[k].barberry) { S[k].tradescantia = true; delete S[k].barberry; } });   /* barberry became tradescantia (13 Dec) */ if (S.clock == null) S.clock = DAY_START; S.jokeN = S.jokeN || {}; S.boosts = S.boosts || { whetstone: 0, gloves: 0, sweet: 0 }; } else {
      name = String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Friend';
      S = N.S = newState(name); N.clearSave();
    }
    c2(); checkC2Unlock();
    initWorld(); G.warn30 = S.clock >= 930; G.warn10 = S.clock >= 950;
    if (saved) applySave(saved);
    $('title').hidden = true; $('hud').hidden = false; G.mode = 'play'; resize(); ui.hud(); N.audio.scene((S.map === 'plot' || S.map === 'wet') ? 'ngahere' : (S.map === 'shade' ? 'nursery' : S.map));
    if (saved) { await ui.say('Welcome back, ' + S.name + '! Day ' + S.day + ' awaits.'); }
    else { await ui.say(['Kia ora, ' + S.name + '! ' + N.TUTORIAL_TEXT.opening[0], N.TUTORIAL_TEXT.opening[1]]); N.save(); }
  };
  function boot() {
    resize(); requestAnimationFrame(frame);
    if (N.debugMode) {
      var db = document.createElement('button'); db.id = 'b-debug'; db.className = 'btn small'; db.textContent = 'Debug';
      db.style.cssText = 'position:absolute;right:8px;bottom:calc(70px + env(safe-area-inset-bottom,0px));background:#ffdf6e';
      db.onclick = debugMenu; $('hud').appendChild(db);
    }
    $('b-guide').onclick = function () { if (!ui.blocking && !G.busy) ui.guide(); };
    $('b-ride').onclick = function () { if (!ui.blocking && !G.busy) toggleRide(); };
    $('b-pouch').onclick = function () { if (!ui.blocking && !G.busy) ui.pouch(); };
    $('b-knock').onclick = function () { knockOffRequest(); };
    function snd() { N.audio.toggle(); ui.hud(); if (S) ui.hud(); else { $('title-sound').textContent = N.audio.on ? 'Sound on' : 'Sound off'; } }
    $('b-sound').onclick = snd; $('title-sound').onclick = snd;
    var btn = $('start-btn'); btn.disabled = true;
    N.loadAssets(function (p) { $('loadbar').firstChild.style.width = Math.round(p * 100) + '%'; }).then(function () {
      N.makeGenSprites(); $('loadbar').classList.add('done'); btn.disabled = false; cont.disabled = false;
    });
    var vt = $('version-tag'); if (vt && N.VERSION) { var vv = N.VERSION; vt.textContent = 'Version ' + vv.slice(0, 2) + '.' + vv.slice(2, 4) + '.' + vv.slice(4, 6) + ' build ' + vv.slice(6); }   // e.g. Version 26.12.11 build 2046
    // the "new version" banner: the site publishes version.json with the latest version. If it is newer than the one this page loaded, offer a reload.
    function checkUpdate() {
      var tt = $('title'), bn = $('update-banner'); if (!bn || !tt || tt.hidden || !N.VERSION || !window.fetch) return;
      fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.v || String(j.v) <= String(N.VERSION)) return;
        bn.hidden = false; $('update-btn').onclick = function () { location.href = location.pathname + '?u=' + j.v + (N.debugMode ? '&debug' : ''); };   // a fresh address skips any cached copy of the page
      }).catch(function () {});
    }
    // anonymous visit log: a random id kept on this device, sent once per visit to a Google Sheet web app (docs/visit-log). Off while N.VISIT_URL is empty, in debug and when Do Not Track is on.
    function visitPing() {
      var chk = /[?&]visitcheck\b/.test(location.search), vn = $('visit-note');   // add ?visitcheck to the address to see on the title screen what the visit log is doing
      function say(t) { if (chk && vn) { vn.hidden = false; vn.textContent = 'Visit log: ' + t; } }
      var url = N.VISIT_URL;
      if (!url) return say('off (no address set)');
      if (N.debugMode) return say('off (debug mode never sends)');
      if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true) return say('off (this browser has Do Not Track or Global Privacy Control on)');
      if (!window.fetch) return say('off (this browser cannot send)');
      if (vn) vn.hidden = false;
      try {
        var id = localStorage.getItem('ngq-anon');
        if (!id) { var a = new Uint8Array(8); (window.crypto || window.msCrypto).getRandomValues(a); id = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); localStorage.setItem('ngq-anon', id); }
        var last = +sessionStorage.getItem('ngq-ping') || 0; if (!chk && Date.now() - last < 30 * 60 * 1000) return;   // one ping per visit, not per reload
        sessionStorage.setItem('ngq-ping', String(Date.now()));
        say('sending...');
        fetch(url, { method: 'POST', mode: 'no-cors', keepalive: true, body: new URLSearchParams({ id: id, v: N.VERSION || '', m: (window.matchMedia && matchMedia('(pointer: coarse)').matches) ? 'touch' : 'mouse' }) })
          .then(function () { say('sent, id ' + id.slice(0, 4) + '... (check your Sheet)'); }).catch(function (e) { say('FAILED to send: ' + (e && e.message ? e.message : e)); });
      } catch (e) { say('error: ' + (e && e.message ? e.message : e)); }
    }
    visitPing();
    checkUpdate(); document.addEventListener('visibilitychange', function () { if (!document.hidden) checkUpdate(); });
    var cont = $('continue-btn'), sv = N.peekSave();
    if (sv) { cont.hidden = false; cont.textContent = 'Continue: ' + sv.S.name + ', day ' + sv.S.day; }
    cont.disabled = true;
    cont.onclick = function () { if (cont.disabled) return; cont.disabled = true; btn.disabled = true; N.start(null, N.peekSave()); };
    btn.onclick = function () {
      if (btn.disabled) return;
      if (N.peekSave() && !window.confirm('Start a new game? Your saved game will be replaced.')) return;
      btn.disabled = true; cont.disabled = true; N.start($('name-input').value);
    };
    $('name-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') btn.onclick(); });
  }
  boot();
})(window.NQ);
