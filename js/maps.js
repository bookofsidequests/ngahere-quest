'use strict';
/* maps.js: builds the nursery and the ngahere (tiles, walls, scenery, key objects). */
(function (N) {
  var T = N.T;
  // tile ids -> sprite keys
  var TILES = ['tiles/grass_a', 'tiles/grass_b', 'tiles/grass_flowers', 'tiles/dirt_path', 'tiles/gravel', 'tiles/mulch_floor', 'tiles/forest_floor', 'tiles/water_0', 'shade/soil'];
  var G_A = 0, G_B = 1, G_F = 2, DIRT = 3, GRAVEL = 4, MULCH = 5, FOREST = 6, WATER = 7;
  N.TILES = TILES; N.TILE_WATER = WATER;

  function MapObj(id, w, h, fill) {
    this.id = id; this.w = w; this.h = h;
    this.tile = new Uint8Array(w * h).fill(fill);
    this.wall = new Uint8Array(w * h);
    this.occ = new Uint8Array(w * h);
    this.ents = [];
    this.keys = [];      // key cells that must stay reachable
    this.spawnCells = [];
  }
  MapObj.prototype.set = function (x, y, t) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.tile[y * this.w + x] = t; };
  MapObj.prototype.rect = function (t, x, y, w, h) { for (var j = y; j < y + h; j++) for (var i = x; i < x + w; i++) this.set(i, j, t); };
  MapObj.prototype.inb = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; };
  MapObj.prototype.t = function (x, y) { return this.tile[y * this.w + x]; };
  // static + dynamic walkability
  MapObj.prototype.walk = function (x, y) {
    if (!this.inb(x, y)) return false;
    var i = y * this.w + x;
    return !this.wall[i] && this.tile[i] !== WATER && !this.occ[i];
  };
  MapObj.prototype.rebuildOcc = function () {
    this.occ.fill(0);
    for (var k = 0; k < this.ents.length; k++) {
      var e = this.ents[k];
      if (e.dead || !e.solid || !e.cells || (e.hidden && e.hidden())) continue;
      for (var c = 0; c < e.cells.length; c++) {
        var cx = e.cells[c][0], cy = e.cells[c][1];
        if (this.inb(cx, cy)) this.occ[cy * this.w + cx] = 1;
      }
    }
  };
  MapObj.prototype.add = function (e) { this.ents.push(e); return e; };
  MapObj.prototype.byId = function (id) { for (var i = 0; i < this.ents.length; i++) if (this.ents[i].id === id && !this.ents[i].dead) return this.ents[i]; return null; };

  // entity factory: feet point is bottom-centre of tile (tx,ty)
  function E(type, img, tx, ty, o) {
    var e = { type: type, img: img, tx: tx, ty: ty, x: tx * T + T / 2, y: ty * T + 30, solid: false, cells: null, id: null };
    if (o) for (var k in o) e[k] = o[k];
    if (e.solid && !e.cells) e.cells = [[tx, ty]];
    return e;
  }
  N.E = E;

  // ================= NURSERY =================
  N.buildNursery = function () {
    var W = 20, H = 16, m = new MapObj('nursery', W, H, G_A);
    var rnd = N.rng(77);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { var r = rnd(); m.set(x, y, r < 0.12 ? G_F : (r < 0.55 ? G_B : G_A)); }
    m.rect(MULCH, 1, 2, 18, 13);
    m.rect(GRAVEL, 9, 0, 2, 15);
    m.rect(GRAVEL, 9, 9, 2, 1);
    // walls: top fence row, bottom fence row, side hedges, row 0 outside the gate
    for (x = 0; x < W; x++) { m.wall[1 * W + x] = 1; m.wall[15 * W + x] = 1; m.wall[0 * W + x] = 1; }
    m.wall[0 * W + 9] = m.wall[0 * W + 10] = 0; m.wall[1 * W + 9] = m.wall[1 * W + 10] = 0;
    for (y = 0; y < H; y++) { m.wall[y * W + 0] = 1; m.wall[y * W + 19] = 1; }
    // fences (56px wide panels), with the gate gap
    for (var k = 0; k < 11; k++) {
      var cx = k * 56 + 28;
      if (cx > 262 && cx < 346) continue;
      var fcx = Math.floor(cx / T);
      m.add(E('fence', 'objects/fence', fcx, 1, { x: cx, y: 1 * T + 30, id: 'fence_t' + k, broken: false }));
      m.add(E('fence', 'objects/fence', fcx, 15, { x: cx, y: 15 * T + 30, id: 'fence_b' + k, broken: false }));
    }
    for (y = 2; y < 15; y++) {
      if (y !== 7 && y !== 8) m.add(E('deco', 'objects/hedge', 0, y));
      m.add(E('deco', 'objects/hedge', 19, y));
    }
    // the gate to the shade house (chapter 2): a fence panel blocks it until the Rat King is beaten
    var shadeOpen = function () { return !!(N.S && N.S.c2 && N.S.c2.unlocked); };
    m.add(E('deco', 'objects/fence', 0, 8, { id: 'shadegate' }));
    m.add(E('deco', 'objects/fence', 1, 8, { id: 'shadeblock', solid: true, cells: [[1, 7], [1, 8]], hidden: shadeOpen }));
    m.add(E('exit', null, 1, 7, { id: 'exit_shade', cells: [[1, 7], [1, 8]], to: 'shade', spawn: [10, 5], dir: 'left', hidden: function () { return !shadeOpen(); } }));
    // outside trees
    [[2, 0, 'objects/tree_small'], [5, 0, 'objects/tree_fern'], [14, 0, 'objects/tree_small'], [17, 0, 'objects/tree'], [0, 0, 'objects/tree_small'], [19, 0, 'objects/tree_small']]
      .forEach(function (t) { m.add(E('deco', t[2], t[0], t[1])); });
    // nursery furniture
    m.add(E('shed', 'objects/shed', 16, 6, { id: 'shed', solid: true, cells: [[15, 5], [16, 5], [17, 5], [15, 6], [16, 6], [17, 6]] }));
    m.add(E('shop', 'gen/shopsign', 12, 5, { id: 'orderboard', solid: true }));
    m.add(E('chest', 'objects/chest_closed', 13, 7, { id: 'chestA', solid: true, tool: 'spray_bottle' }));
    m.add(E('chest', 'objects/chest_closed', 3, 3, { id: 'chestB', solid: true, tool: 'baking_soda' }));
    m.add(E('deco', 'objects/trough', 6, 3, { solid: true, cells: [[5, 3], [6, 3]] }));
    m.add(E('bench', 'objects/bench', 3, 14, { id: 'bench', solid: true, cells: [[2, 14], [3, 14]] }));
    m.add(E('deco', 'objects/tussock', 6, 14)); m.add(E('deco', 'objects/fern', 18, 14)); m.add(E('deco', 'objects/carex', 18, 2));
    m.add(E('deco', 'objects/rock', 13, 14, { solid: true }));
    // tutorial weed: a mossy pot by the path
    m.add(E('weed', 'weeds/moss_small', 7, 5, { id: 'tutWeed', enemy: 'moss', solid: true }));
    // 12 pot slots (3 columns x 2 rows on each side of the path)
    var cols = [3, 5, 7, 12, 14, 16], rows = [9, 12], slot = 0;
    for (var s = 0; s < 6; s += 3) { // left block then right block
      for (var rr = 0; rr < 2; rr++) for (var cc = 0; cc < 3; cc++) {
        m.add(E('pot', 'seedlings/pot_empty', cols[s + cc], rows[rr], { id: 'pot' + slot, slot: slot, solid: true }));
        slot++;
      }
    }
    // bench steps (bought at the order board after irrigation): slots 20 to 27, shown only once the step is owned (see potVisible in game.js)
    // step 1: two dry pots on the left above the bench, two wet pots on the right (slot 23 sits at the top: at 14,6 it was wedged against the shed and taps hit the shed). Step 2: one more at each side of the old benches.
    [[20, 3, 6], [21, 5, 6], [22, 12, 6], [23, 14, 3], [24, 1, 9], [25, 1, 12], [26, 18, 9], [27, 18, 12]].forEach(function (q) {
      m.add(E('pot', 'seedlings/pot_empty', q[1], q[2], { id: 'pot' + q[0], slot: q[0], solid: true }));
    });
    // irrigation (bought at the order board): a water tank by the shed and sprinkler heads between the benches
    var irrOn = function (k) { return function () { var q = N.S && N.S.irr; return !(q && q[k]); }; };
    m.add(E('tank', 'gen/watertank', 18, 8, { id: 'tank', solid: true, hidden: irrOn('tank') }));
    [[4, 11, 'a'], [6, 11, 'b'], [13, 11, 'c'], [15, 11, 'd']].forEach(function (s) { m.add(E('deco', 'gen/sprinkler', s[0], s[1], { id: 'spr_' + s[2], hidden: irrOn('pipes') })); });
    // 4 trap spots
    [[8, 3], [11, 3], [2, 10], [17, 10]].forEach(function (t, i) { m.add(E('trap', 'gen/trap_spot', t[0], t[1], { id: 'trap' + i, slot: i })); });
    // exit gate
    m.add(E('exit', null, 9, 0, { id: 'exit_n', cells: [[9, 0], [10, 0], [9, 1], [10, 1]], to: 'ngahere', spawn: [19, 29], dir: 'up' }));
    m.start = [9, 12];
    return m;
  };

  // ================= NGAHERE =================
  N.buildNgahere = function () {
    var W = 40, H = 32, m = new MapObj('ngahere', W, H, FOREST);
    var rnd = N.rng(20261211), x, y, i;
    function widx(x, y) { return y * W + x; }
    var keep = new Uint8Array(W * H); // cells that must stay free of scatter

    // --- terrain ---
    for (y = 23; y < 31; y++) for (x = 8; x < 32; x++) { var r = rnd(); m.set(x, y, r < 0.1 ? G_F : (r < 0.55 ? G_B : G_A)); }
    m.rect(WATER, 1, 14, 38, 3);
    function path(x0, y0, w, h) { m.rect(DIRT, x0, y0, w, h); for (var j = y0; j < y0 + h; j++) for (var i2 = x0; i2 < x0 + w; i2++) keep[widx(i2, j)] = 1; }
    path(19, 17, 2, 14); path(19, 2, 2, 12);       // central spine
    path(6, 21, 28, 2);                            // mid cross path
    path(6, 17, 2, 4); path(6, 3, 2, 10);          // west spine
    path(32, 17, 2, 5); path(32, 3, 2, 10);        // east spine
    path(34, 21, 5, 2);                            // east end of the mid path, leads to the restoration gate
    [[6, 2], [19, 2], [32, 2]].forEach(function (f) { m.rect(GRAVEL, f[0], 14, f[0] === 19 ? 2 : 2, 3); for (var j = 14; j < 17; j++) for (var i2 = f[0]; i2 < f[0] + 2; i2++) keep[widx(i2, j)] = 1; });
    m.rect(GRAVEL, 6, 14, 2, 3); m.rect(GRAVEL, 19, 14, 2, 3); m.rect(GRAVEL, 32, 14, 2, 3);
    // --- walls ---
    for (x = 0; x < W; x++) { m.wall[widx(x, 0)] = 1; m.wall[widx(x, H - 1)] = 1; }
    for (y = 0; y < H; y++) { m.wall[widx(0, y)] = 1; m.wall[widx(W - 1, y)] = 1; }
    m.wall[widx(19, H - 1)] = 0; m.wall[widx(20, H - 1)] = 0;
    for (y = 20; y <= 23; y++) { m.wall[widx(W - 1, y)] = 0; for (x = 35; x < W; x++) { m.set(x, y, GRAVEL); keep[widx(x, y)] = 1; } }   // a wide doorway east, to the restoration plot
    for (x = 37; x <= 39; x++) { m.wall[widx(x, 19)] = 1; m.wall[widx(x, 24)] = 1; }   // walls either side, so the gate can not be walked round
    for (y = 1; y <= 13; y++) { m.wall[widx(13, y)] = 1; m.wall[widx(27, y)] = 1; }
    for (x = 1; x <= 12; x++) if (x !== 6 && x !== 7) m.wall[widx(x, 12)] = 1;
    for (x = 28; x <= 38; x++) if (x !== 32 && x !== 33) m.wall[widx(x, 12)] = 1;
    // draw wall trees
    var wallSprites = ['objects/tree_small', 'objects/hedge', 'objects/tree_fern', 'objects/tree_small'];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (!m.wall[widx(x, y)]) continue;
      var ws = wallSprites[(x * 7 + y * 3) % wallSprites.length];
      m.add(E('deco', ws, x, y));
    }
    // stream bank carex
    for (x = 1; x < 39; x += 3) {
      if ((x >= 5 && x <= 8) || (x >= 18 && x <= 21) || (x >= 31 && x <= 34)) continue;
      m.add(E('deco', 'objects/carex_edge', x, 13, { y: 13 * T + 34, x: x * T + 16 }));
      m.add(E('deco', 'objects/carex_edge', x + 1, 17, { y: 17 * T + 30, x: (x + 1) * T + 16 }));
    }

    // --- key objects ---
    function key(tx, ty) { m.keys.push([tx, ty]); for (var j = -1; j <= 1; j++) for (var i2 = -1; i2 <= 1; i2++) { var a = tx + i2, b = ty + j; if (m.inb(a, b)) keep[widx(a, b)] = 1; } }
    function seedPickup(id, sid, tx, ty) { key(tx, ty); m.add(E('pickup', 'objects/seed_pickup', tx, ty, { id: id, kind: 'seed', seed: sid })); }
    function chest(id, tool, tx, ty) { key(tx, ty); m.add(E('chest', 'objects/chest_closed', tx, ty, { id: id, solid: true, tool: tool })); }
    function tree(sp, tx, ty) { key(tx, ty); m.add(E('tree', 'objects/tree_' + sp, tx, ty, { id: 'tree_' + sp, seed: sp, solid: true, frame: 0 })); }
    // critters have several possible spots; one is picked each day and they only show when you get close
    function critter(cid, spots) { spots.forEach(function (c) { key(c[0], c[1]); }); m.add(E('critter', 'critters/' + cid, spots[0][0], spots[0][1], { id: 'cr_' + cid, critter: cid, spots: spots })); }
    function weed(id, enemy, tx, ty) { key(tx, ty); m.add(E('weed', 'weeds/' + enemy + '_small', tx, ty, { id: id, enemy: enemy, solid: true, gate: true })); }

    key(19, 30); key(20, 30);
    m.add(E('exit', null, 19, 31, { id: 'exit_s', cells: [[19, 30], [20, 30], [19, 31], [20, 31]], to: 'nursery', spawn: [9, 2], dir: 'down' }));
    m.start = [19, 29];
    // restoration gate (chapter 2): blocked by a fence until the Rat King is beaten
    var c2open = function () { return !!(N.S && N.S.c2 && N.S.c2.unlocked); };
    key(36, 21); key(36, 22);
    var gateCells = []; for (var gy = 20; gy <= 23; gy++) for (var gx = 37; gx <= 39; gx++) gateCells.push([gx, gy]);
    m.add(E('exit', null, 38, 21, { id: 'exit_plot', cells: gateCells, to: 'plot', spawn: [3, 9], dir: 'right', hidden: function () { return !c2open(); } }));
    for (var gb = 20; gb <= 23; gb++) m.add(E('deco', 'objects/fence', 37, gb, { id: 'plotblock' + gb, solid: true, cells: [[37, gb]], hidden: c2open }));   // four fence panels shut the gate until the Rat King is beaten
    // the four shade seeds only show up once chapter 2 is open
    [['kawakawa', 11, 24], ['pate', 17, 18], ['whauwhaupaku', 28, 8], ['kotukutuku', 33, 25]].forEach(function (s) {
      key(s[1], s[2]);
      m.add(E('pickup', 'objects/seed_pickup', s[1], s[2], { id: 'c2seed_' + s[0], kind: 'seed', seed: s[0], hidden: function () { return !c2open(); } }));
    });
    // south clearing: tutorial seed, silky saw, kowhai, fantail, tui
    seedPickup('tutSeed', 'mahoe', 15, 27);
    chest('c_saw', 'silky_saw', 26, 27);
    tree('kowhai', 24, 25);
    critter('piwakawaka', [[30, 27], [9, 27], [34, 23]]);
    critter('tui', [[24, 19], [33, 26], [7, 25]]);
    // open forest
    chest('c_loppers', 'loppers', 15, 19);
    tree('titoki', 10, 19);
    critter('kereru', [[13, 18], [31, 19], [22, 24]]);
    seedPickup('seed_manuka', 'manuka', 4, 19);
    critter('moko', [[4, 22], [36, 23], [22, 18]]);
    m.add(E('deco', 'objects/rock', 4, 22, { solid: false, y: 22 * T + 40 }));
    seedPickup('seed_kanuka', 'kanuka', 36, 19);
    chest('c_eater', 'weed_eater', 29, 19);
    seedPickup('seed_harakeke', 'harakeke', 10, 17);
    critter('pepeketua', [[28, 18], [9, 18], [35, 18]]);
    critter('duck', [[12, 16], [24, 16], [35, 16]]);
    critter('tuna', [[26, 16], [8, 16], [16, 16]]);
    // west glade (gate: privet + tradescantia)
    weed('gate_w1', 'privet', 6, 12); weed('gate_w2', 'tradescantia', 7, 12);
    seedPickup('seed_hukihuki', 'hukihuki', 4, 10);
    tree('kauri', 3, 3);
    critter('ruru', [[9, 5], [11, 3]]);
    chest('c_gel', 'gel', 10, 8);
    weed('rare_asparagus', 'climbing_asparagus', 4, 6);
    // east glade (gate: woolly nightshade x2, loppers)
    weed('gate_e1', 'woolly_nightshade', 32, 12); weed('gate_e2', 'woolly_nightshade', 33, 12);
    seedPickup('seed_mangeao', 'mangeao', 36, 10);
    tree('miro', 30, 5);
    tree('tanekaha', 37, 3);
    critter('karearea', [[35, 5], [36, 7]]);
    weed('rare_moth', 'moth_plant', 35, 8);
    // centre glade
    tree('pukatea', 16, 10);
    critter('pekapeka', [[23, 6], [15, 4]]);
    critter('kahu', [[24, 10], [16, 5], [22, 12]]);
    m.add(E('den', 'objects/log', 20, 3, { id: 'den', solid: true, cells: [[19, 3], [20, 3]], hidden: function () { return !(N.S && N.S.denOpen); } }));
    key(19, 3); key(20, 4);

    // --- scenery scatter ---
    var scenerySolid = ['objects/tree', 'objects/tree_small', 'objects/tree_fern', 'objects/tree_small', 'objects/tree_small', 'objects/tree_fern', 'objects/tree_small'];
    var decor = ['objects/fern', 'objects/carex', 'objects/tussock', 'objects/fern', 'objects/toetoe'];
    var shrubs = ['seedlings/mahoe_ground', 'seedlings/manuka_ground', 'seedlings/kanuka_ground', 'seedlings/harakeke_ground', 'seedlings/hukihuki_ground', 'seedlings/mangeao_ground', 'seedlings/pot_sprout_ground', 'seedlings/pot_young_ground'];
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
      var ii = widx(x, y);
      if (m.wall[ii] || m.tile[ii] === WATER || keep[ii]) continue;
      if (y >= 27 && x >= 14 && x <= 25) continue; // keep the entrance airy
      var rr2 = rnd();
      if (rr2 < 0.036) m.add(E('deco', scenerySolid[Math.floor(rnd() * scenerySolid.length)], x, y, { solid: true, scatter: true }));
      else if (rr2 < 0.048) m.add(E('deco', 'objects/rock', x, y, { solid: true, scatter: true }));
      else if (rr2 < 0.125) m.add(E('deco', decor[Math.floor(rnd() * decor.length)], x, y));
      else if (rr2 < 0.14) m.add(E('deco', shrubs[Math.floor(rnd() * shrubs.length)], x, y));
    }
    // a few logs
    [[10, 24], [30, 25], [8, 8], [22, 8], [37, 14]].forEach(function (l) { /* logs placed on free cells only */
      var a = l[0], b = l[1];
      if (m.wall[widx(a, b)] || m.tile[widx(a, b)] === WATER || keep[widx(a, b)] || m.wall[widx(a - 1, b)]) return;
      m.add(E('deco', 'objects/log', a, b, { solid: true, cells: [[a, b], [a - 1, b]], scatter: true }));
    });

    // --- extra ngahere weeds on free cells (solid, scattered) ---
    var weedPlan = [['privet', 3], ['woolly_nightshade', 3], ['japanese_honeysuckle', 4], ['tradescantia', 3], ['convolvulus', 4]];
    var cand = [];
    for (y = 2; y < H - 2; y++) for (x = 2; x < W - 2; x++) {
      var j2 = widx(x, y);
      if (m.wall[j2] || m.tile[j2] === WATER || keep[j2] || m.tile[j2] === DIRT || m.tile[j2] === GRAVEL) continue;
      if (Math.abs(x - 19.5) < 7 && y > 23) continue;
      cand.push([x, y]);
    }
    // occupancy now so we don't drop a weed on a solid scatter
    m.rebuildOcc();
    function freeCell(c) { return !m.occ[widx(c[0], c[1])]; }
    weedPlan.forEach(function (wp) {
      for (var n = 0; n < wp[1]; n++) {
        for (var tries = 0; tries < 60; tries++) {
          var c = cand[Math.floor(rnd() * cand.length)];
          if (!freeCell(c)) continue;
          key(c[0], c[1]);
          m.add(E('weed', 'weeds/' + wp[0] + '_small', c[0], c[1], { id: 'w_' + wp[0] + n, enemy: wp[0], solid: true }));
          m.rebuildOcc();
          break;
        }
      }
    });

    // --- make sure every key cell is reachable from the entrance; clear scatter on the way if not ---
    var idxOf = function (x, y) { return y * W + x; };
    var dist = new Float32Array(W * H).fill(1e9), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
    var sx = m.start[0], sy = m.start[1];
    dist[idxOf(sx, sy)] = 0;
    var scatterAt = {};
    m.ents.forEach(function (e) { if (e.scatter && e.cells) e.cells.forEach(function (c) { scatterAt[idxOf(c[0], c[1])] = e; }); });
    for (;;) {
      var best = -1, bd = 1e9;
      for (i = 0; i < W * H; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; best = i; }
      if (best < 0) break;
      done[best] = 1;
      var bx = best % W, by = (best / W) | 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        var nx = bx + dx, ny = by + dy;
        if (!m.inb(nx, ny)) continue;
        var ni = idxOf(nx, ny);
        if (m.wall[ni] || m.tile[ni] === WATER) continue;
        var cost = scatterAt[ni] ? 14 : 1;
        if (dx && dy && (m.wall[idxOf(bx + dx, by)] || m.wall[idxOf(bx, by + dy)])) continue;
        if (dist[best] + cost < dist[ni]) { dist[ni] = dist[best] + cost; prev[ni] = best; }
      }
    }
    var removed = 0;
    m.keys.forEach(function (k) {
      var cur = idxOf(k[0], k[1]), guard = 0;
      while (cur >= 0 && guard++ < 500) {
        var se = scatterAt[cur];
        if (se && !se.dead) { se.dead = true; removed++; }
        cur = prev[cur];
      }
    });
    m.ents = m.ents.filter(function (e) { return !e.dead; });
    m.rebuildOcc();

    // cells wanderers may start from (open forest away from the entrance)
    for (y = 2; y < H - 2; y++) for (x = 2; x < W - 2; x++) {
      var q = widx(x, y);
      if (m.wall[q] || m.tile[q] === WATER || m.occ[q] || keep[q]) continue;
      if (Math.hypot(x - 19.5, y - 31) < 9) continue;
      m.spawnCells.push([x, y]);
    }
    m.removedScatter = removed;
    return m;
  };

  // ================= THE RESTORATION PLOT (chapter 2) =================
  // 16 planting cells (2x2 tiles each) in a 4x4 bed with one-tile lanes between them, a planning table, a mulch pile,
  // four trap spots, and three nasty weeds that have to be beaten before the plot can be cleared.
  N.buildPlot = function () {
    var tf = !!(N.S && N.S.c2 && N.S.c2.transformed);   // after the restoration is finished the plot grows into a forest
    var W = 26, H = 20, m = new MapObj('plot', W, H, tf ? FOREST : G_A), rnd = N.rng(8812), x, y;
    if (!tf) for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var r = rnd(); m.set(x, y, r < 0.12 ? G_F : (r < 0.55 ? G_B : G_A)); }
    var X0 = 8, Y0 = 4;
    if (!tf) m.rect(DIRT, X0 - 1, Y0 - 1, 12, 12);
    m.rect(GRAVEL, 1, 9, 7, 2);
    for (x = 0; x < W; x++) { m.wall[x] = 1; m.wall[(H - 1) * W + x] = 1; }
    for (y = 0; y < H; y++) { m.wall[y * W] = 1; m.wall[y * W + W - 1] = 1; }
    for (y = 8; y <= 11; y++) m.wall[y * W] = 0;          // a wide doorway on the west side
    m.rect(GRAVEL, 0, 8, 3, 4);                            // gravel apron so the door is easy to see
    if (tf) { for (y = 8; y <= 11; y++) m.wall[y * W + W - 1] = 0; m.rect(GRAVEL, W - 3, 8, 3, 4); }   // grown forest: a second doorway east, to the awa
    var wallSprites = ['objects/tree_small', 'objects/hedge', 'objects/tree_fern', 'objects/tree_small'];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (!m.wall[y * W + x]) continue;
      m.add(E('deco', wallSprites[(x * 5 + y * 3) % wallSprites.length], x, y));
    }
    if (!tf) for (var k = 0; k < 16; k++) {
      var cr = Math.floor(k / 4), cc = k % 4, tx = X0 + cc * 3, ty = Y0 + cr * 3;
      m.add(E('cell', null, tx, ty, { id: 'cell' + k, slot: k, solid: true, cells: [[tx, ty], [tx + 1, ty], [tx, ty + 1], [tx + 1, ty + 1]], x: (tx + 1) * T, y: (ty + 2) * T - 2 }));
    }
    if (!tf) {
      m.add(E('plotsign', 'objects/bench', 3, 12, { id: 'plan', solid: true, cells: [[2, 12], [3, 12]] }));
      m.add(E('mulchpile', 'gen/mulch', 3, 6, { id: 'mulch', solid: true }));
      [[6, 4], [6, 15], [20, 4], [20, 15]].forEach(function (p, i) { m.add(E('ptrap', 'gen/trap_spot', p[0], p[1], { id: 'ptrap' + i, slot: i })); });
      m.add(E('weed', 'weeds/moth_plant_small', 6, 7, { id: 'c2w_moth', enemy: 'moth_plant', solid: true }));
      m.add(E('weed', 'weeds/climbing_asparagus_small', 20, 8, { id: 'c2w_asparagus', enemy: 'climbing_asparagus', solid: true }));
      m.add(E('weed', 'weeds/privet_small', 14, 17, { id: 'c2w_privet', enemy: 'privet', solid: true }));
    } else {
      m.add(E('exit', null, 24, 9, { id: 'exit_e', cells: [[24, 8], [24, 9], [24, 10], [24, 11], [25, 8], [25, 9], [25, 10], [25, 11]], to: 'awa', spawn: [3, 16], dir: 'right' }));
      // the two forest critters (they hide until you are close, like the ngahere ones)
      m.add(E('critter', 'critters/korimako', 5, 5, { id: 'cr_korimako', critter: 'korimako', spots: [[5, 5], [21, 6], [12, 16], [4, 14]] }));
      m.add(E('critter', 'critters/puriri', 10, 6, { id: 'cr_puriri', critter: 'puriri', spots: [[10, 6], [13, 9], [16, 12], [13, 15]] }));
    }
    m.add(E('exit', null, 0, 9, { id: 'exit_w', cells: [[0, 8], [0, 9], [0, 10], [0, 11], [1, 8], [1, 9], [1, 10], [1, 11]], to: 'ngahere', spawn: [36, 21], dir: 'left' }));
    // a little scenery round the edges, kept off the bed and the lanes
    var decor = tf ? ['objects/fern', 'objects/fern', 'objects/carex', 'objects/tree_fern', 'objects/log', 'objects/rock', 'objects/toetoe'] : ['objects/fern', 'objects/carex', 'objects/tussock', 'objects/toetoe', 'objects/rock'];
    if (tf) {   // the whole plot is forest now: a dirt trail west to east, dense trees and undergrowth either side
      m.rect(DIRT, 1, 9, W - 2, 2);
      var critterSpots = ['5,5', '21,6', '12,16', '4,14', '10,6', '13,9', '16,12', '13,15'];
      var wood = ['objects/tree_small', 'objects/tree_small', 'objects/tree', 'objects/tree_fern', 'objects/tree_fern'], under = ['objects/fern', 'objects/fern', 'objects/carex', 'objects/log', 'objects/rock', 'objects/toetoe', 'objects/tussock'];
      for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
        if (y >= 7 && y <= 12) continue;                  // the trail and its verges stay open
        if (m.occ[y * W + x] || critterSpots.indexOf(x + ',' + y) >= 0) continue;
        var q2 = rnd();
        if (q2 < 0.20) m.add(E('deco', wood[Math.floor(rnd() * wood.length)], x, y, { solid: true }));
        else if (q2 < 0.36) m.add(E('deco', under[Math.floor(rnd() * under.length)], x, y));
      }
      // the trees you planted, which have grown up over the days (see growGrove in game.js)
      ((N.S && N.S.c2 && N.S.c2.grove) || []).forEach(function (gt) { groveTree(m, gt); });
    }
    else for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
      if (x >= X0 - 2 && x <= X0 + 12 && y >= Y0 - 2 && y <= Y0 + 12) continue;
      if (y >= 7 && y <= 12 && x <= 8) continue;
      if (tf && y >= 7 && y <= 12 && x >= W - 5) continue;
      if (m.occ[y * W + x]) continue;
      var q = rnd();
      if (q < (tf ? 0.11 : 0.06)) m.add(E('deco', decor[Math.floor(rnd() * decor.length)], x, y));
    }
    m.start = [3, 9];
    return m;
  };

  // ================= THE SHADE HOUSE (chapter 2) =================
  // A small room under shade cloth with 8 pots (pot slots 12 to 19). Shade plants grow here; everything else can start here
  // but has to harden off in the open nursery pots before planting out. Humid, so flies and mildew are more likely.
  N.buildShade = function () {
    var W = 14, H = 10, m = new MapObj('shade', W, H, 8), x, y;   // tile 8 is the shade house soil
    for (x = 0; x < W; x++) { m.wall[x] = 1; m.wall[(H - 1) * W + x] = 1; }
    for (y = 0; y < H; y++) { m.wall[y * W] = 1; m.wall[y * W + W - 1] = 1; }
    for (y = 4; y <= 6; y++) m.wall[y * W + W - 1] = 0;          // a wide doorway on the east side
    m.rect(GRAVEL, 11, 4, 3, 3);                                  // gravel apron so the door is easy to see
    // shade cloth frame: corners, then long panels (two cells each) along the top and bottom, side panels down the west and east
    var PW = W * T, PH = H * T, dd = function (img, px, pyBottom) { m.add(E('deco', img, 0, 0, { x: px, y: pyBottom })); };
    dd('shade/corner_tl', 18, 41); dd('shade/corner_tr', PW - 18, 41); dd('shade/corner_bl', 18, PH); dd('shade/corner_br', PW - 18, PH);
    for (x = 1; x <= 11; x += 2) { dd('shade/wall_top', (x + 1) * T, 19); dd('shade/wall_bottom', (x + 1) * T, PH - 1); }
    for (y = 1; y <= 7; y += 2) { dd('shade/wall_west', 8, (y + 1) * T + 33); }
    dd('shade/wall_east', PW - 8, 2 * T + 33); dd('shade/wall_east_short', PW - 8, 8 * T + 32);   // the east side stops at the gate posts
    m.add(E('deco', 'shade/post_a', 13, 3)); m.add(E('deco', 'shade/post_b', 13, 7));   // posts either side of the wide doorway
    m.add(E('deco', 'shade/watering_can', 2, 2)); m.add(E('deco', 'shade/hose', 1, 8)); m.add(E('deco', 'shade/pots_terracotta', 12, 8)); m.add(E('deco', 'shade/tray_seedlings', 5, 2)); m.add(E('deco', 'shade/tray_empty', 8, 2));
    var cols = [3, 5, 7, 9], rows = [4, 7], slot = 12;
    for (var rr = 0; rr < 2; rr++) for (var cc = 0; cc < 4; cc++) { m.add(E('pot', 'seedlings/pot_empty', cols[cc], rows[rr], { id: 'pot' + slot, slot: slot, solid: true })); slot++; }
    m.add(E('tank', 'gen/valve', 2, 5, { id: 'valve', solid: true, hidden: function () { var q = N.S && N.S.irr; return !(q && q.pipes); } }));   // the irrigation controller (once irrigation is bought)
    [[4, 6, 'e'], [8, 6, 'f']].forEach(function (s) { m.add(E('deco', 'gen/sprinkler', s[0], s[1], { id: 'spr_' + s[2], hidden: function () { var q = N.S && N.S.irr; return !(q && q.pipes); } })); });
    m.add(E('deco', 'shade/bench_long', 11, 2, { solid: true, cells: [[10, 2], [11, 2]] }));
    m.add(E('exit', null, 12, 5, { id: 'exit_n', cells: [[12, 4], [12, 5], [12, 6], [13, 4], [13, 5], [13, 6]], to: 'nursery', spawn: [2, 7], dir: 'right' }));
    m.start = [10, 5];
    return m;
  };

  // ================= THE AWA (chapter 2, opens once the plot has grown into a forest) =================
  // A stream and wetland map: a south bank (where you arrive), a wooden bridge, and a north bank. Two critters live here
  // (kotare by the water, weta under the logs) and stoats and feral cats wander the banks.
  // the wetland restoration zone (level 2): the plot rules in a boggy clearing off the awa
  // a planted species that has grown into a tree (grove) becomes a shakeable seed tree; species with their own tree pictures get the swaying frames
  function groveTree(m, gt) {
    var isTree = !!(N.IMG && N.IMG['objects/tree_' + gt.id + '_0']), mk = N.matureKey(gt.id);
    m.add(E('tree', isTree ? 'objects/tree_' + gt.id : mk, gt.tx, gt.ty, { id: 'grove_' + gt.id, seed: gt.id, solid: true, frame: 0, mature: isTree ? null : mk, grove: true }));
  }
  N.groveTree = groveTree;
  N.buildWet = function () {
    // the river runs west to east through the middle, with a bank of planting sites on either side and a bridge near the door.
    // Once the Stoat Queen is beaten (S.c3.transformed) the planting grid goes and both banks grow into swamp forest.
    var tf = !!(N.S && N.S.c3 && N.S.c3.transformed);
    var W = 26, H = 20, m = new MapObj('wet', W, H, FOREST), rnd = N.rng(9931), x, y;
    m.rect(WATER, 1, 8, W - 2, 3);                        // the river (rows 8 to 10)
    if (!tf) { m.rect(DIRT, 7, 1, 10, 7); m.rect(DIRT, 7, 11, 10, 7); }   // the planting grounds
    m.rect(DIRT, 4, 8, 3, 3);                             // the bridge deck (drawn as planks)
    if (tf) { m.rect(DIRT, 1, 4, W - 2, 1); m.rect(DIRT, 5, 4, 1, 4); m.rect(DIRT, 5, 11, 1, 4); m.rect(DIRT, 4, 14, W - 5, 1); }   // a trail along each bank and down to the bridge
    m.rect(GRAVEL, 0, 3, 3, 4);
    for (x = 0; x < W; x++) { m.wall[x] = 1; m.wall[(H - 1) * W + x] = 1; }
    for (y = 0; y < H; y++) { m.wall[y * W] = 1; m.wall[y * W + W - 1] = 1; }
    for (y = 3; y <= 6; y++) m.wall[y * W] = 0;           // the doorway back to the awa, on the north bank
    var wallSprites = ['objects/tree_small', 'objects/hedge', 'objects/tree_fern', 'objects/tree_small'];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { if (!m.wall[y * W + x]) continue; m.add(E('deco', wallSprites[(x * 5 + y * 3) % wallSprites.length], x, y)); }
    if (!tf) {
      // twelve patches: six on each bank (three across, two deep)
      var rowsY = [2, 5, 12, 15];
      for (var k = 0; k < 12; k++) {
        var cr = Math.floor(k / 3), cc = k % 3, tx = 8 + cc * 3, ty = rowsY[cr];
        m.add(E('cell', null, tx, ty, { id: 'cell' + k, slot: k, solid: true, cells: [[tx, ty], [tx + 1, ty], [tx, ty + 1], [tx + 1, ty + 1]], x: (tx + 1) * T, y: (ty + 2) * T - 2 }));
      }
      m.add(E('plotsign', 'objects/bench', 3, 7, { id: 'plan', solid: true, cells: [[2, 7], [3, 7]] }));
      m.add(E('mulchpile', 'gen/mulch', 3, 2, { id: 'mulch', solid: true }));
      [[6, 1], [18, 1], [6, 15], [18, 15]].forEach(function (p, i) { m.add(E('ptrap', 'gen/trap_spot', p[0], p[1], { id: 'ptrap' + i, slot: i })); });
      m.add(E('weed', 'weeds/crack_willow_small', 20, 5, { id: 'c3w_willow', enemy: 'crack_willow', solid: true }));
      m.add(E('weed', 'weeds/blackberry_small', 21, 14, { id: 'c3w_blackberry', enemy: 'blackberry', solid: true }));
      m.add(E('weed', 'weeds/crack_willow_small', 5, 14, { id: 'c3w_willow2', enemy: 'crack_willow', solid: true }));
    }
    m.add(E('queenden', 'awa/log', 22, 2, { id: 'queenden', solid: true, hidden: function () { return !(N.S && N.S.c3 && N.S.c3.done); } }));   // the Stoat Queen's lair, found once the wetland is fully restored
    m.add(E('exit', null, 0, 4, { id: 'exit_w', cells: [[0, 3], [0, 4], [0, 5], [0, 6], [1, 3], [1, 4], [1, 5], [1, 6]], to: 'awa', spawn: [29, 4], dir: 'left' }));
    var decor = ['awa/cattail', 'awa/cattail_small', 'awa/fern_big', 'awa/rocks_moss', 'objects/carex', 'awa/mushrooms', 'awa/driftwood'];
    if (tf) {
      var wood = ['objects/tree_small', 'objects/tree_small', 'objects/tree', 'objects/tree_fern', 'objects/tree_fern'], under = ['awa/fern_big', 'awa/fern_small', 'awa/cattail', 'awa/cattail_small', 'objects/carex', 'awa/mushrooms', 'awa/log'];
      for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
        if (y >= 8 && y <= 10) continue;                                              // the river and the bridge
        if (y === 4 || y === 14 || y === 7 || y === 11 || y === 3 || y === 5 || y === 13 || y === 15) { if (m.t(x, y) !== WATER && rnd() < 0.1) m.add(E('deco', under[Math.floor(rnd() * under.length)], x, y)); continue; }   // the trails and the banks stay open
        if (x >= 4 && x <= 6 && (y <= 7 || y >= 11)) continue;                        // the bridge approaches
        if (x <= 3 && y >= 2 && y <= 7) continue;                                     // by the door
        if (x >= 21 && x <= 23 && y >= 1 && y <= 4) continue;                         // in front of the lair
        if (m.occ[y * W + x]) continue;
        var q2 = rnd();
        if (q2 < 0.22) m.add(E('deco', wood[Math.floor(rnd() * wood.length)], x, y, { solid: true }));
        else if (q2 < 0.4) m.add(E('deco', under[Math.floor(rnd() * under.length)], x, y));
      }
      ((N.S && N.S.c3 && N.S.c3.grove) || []).forEach(function (gt) { groveTree(m, gt); });
    } else for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
      if (y >= 8 && y <= 10) continue;                       // the river and the bridge stay clear
      if (x >= 7 && x <= 17 && ((y >= 1 && y <= 7) || (y >= 11 && y <= 17))) continue;     // the planting grounds
      if (x <= 3 && y >= 2 && y <= 7) continue;                                             // by the door
      if (m.occ[y * W + x]) continue;
      if (y === 7 || y === 11) { if (rnd() < 0.18) m.add(E('deco', 'awa/cattail', x, y)); continue; }   // reeds along both banks
      if (rnd() < 0.08) m.add(E('deco', decor[Math.floor(rnd() * decor.length)], x, y));
    }
    m.start = [3, 4];
    return m;
  };

  // the three Stoat Queen hunts: small maps of reeds, rocks and trees built from the layouts in puzzle.js
  N.buildHunt = function (bi) {
    var info = N.Puzzle.parse(bi), W = info.w, H = info.h, m = new MapObj('hunt', W, H, FOREST), rnd = N.rng(300 + bi), x, y;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var c = info.rows[y][x];
      if (c === '#') { m.wall[y * W + x] = 1; m.add(E('deco', ((x + y) % 5 === 0 && (x === 0 || y === 0 || x === W - 1 || y === H - 1)) ? 'objects/tree_small' : 'objects/hedge', x, y)); }   // low hedges so you can see along the lanes; only the outer edge gets a few trees
      else if (c === 'R') m.add(E('deco', 'awa/rocks_moss', x, y, { solid: true }));
      else { if (rnd() < 0.1) m.set(x, y, DIRT); else if (rnd() < 0.06 && c === '.') m.add(E('deco', ['awa/cattail_small', 'awa/fern_small', 'awa/mushrooms'][Math.floor(rnd() * 3)], x, y)); }
    }
    m.start = info.start; m.huntInfo = info;
    return m;
  };

  N.buildAwa = function () {
    var W = 32, H = 22, m = new MapObj('awa', W, H, FOREST), rnd = N.rng(5517), x, y;
    m.rect(WATER, 1, 8, W - 2, 4);                                  // the stream
    m.rect(DIRT, 14, 8, 3, 4);                                      // the bridge
    m.rect(GRAVEL, 0, 15, 3, 4);                                    // apron by the west door
    for (x = 0; x < W; x++) { m.wall[x] = 1; m.wall[(H - 1) * W + x] = 1; }
    for (y = 0; y < H; y++) { m.wall[y * W] = 1; m.wall[y * W + W - 1] = 1; }
    for (y = 15; y <= 18; y++) m.wall[y * W] = 0;                   // a wide doorway on the west side
    for (y = 3; y <= 6; y++) m.wall[y * W + W - 1] = 0;             // and one on the north bank's east side, over the river, shut by a fence until the wetland zone opens
    m.rect(GRAVEL, W - 3, 3, 3, 4);
    var wallSprites = ['objects/tree_small', 'objects/hedge', 'objects/tree_fern', 'objects/tree_small'];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (!m.wall[y * W + x]) continue;
      m.add(E('deco', wallSprites[(x * 5 + y * 3) % wallSprites.length], x, y));
    }
    var wetOpen = function () { return !!(N.S && N.S.c3 && N.S.c3.unlocked); };
    for (var wb = 3; wb <= 6; wb++) m.add(E('deco', 'objects/fence', W - 2, wb, { id: 'wetblock' + wb, solid: true, cells: [[W - 2, wb]], hidden: wetOpen }));
    m.add(E('exit', null, W - 2, 4, { id: 'exit_e', cells: [[W - 1, 3], [W - 1, 4], [W - 1, 5], [W - 1, 6], [W - 2, 3], [W - 2, 4], [W - 2, 5], [W - 2, 6]], to: 'wet', spawn: [3, 4], dir: 'right', hidden: function () { return !wetOpen(); } }));
    // reeds along both banks (not on the bridge or the doorway)
    for (x = 2; x < W - 2; x += 2) {
      if (x >= 13 && x <= 17) continue;
      m.add(E('deco', 'awa/cattail', x, 7, { y: 7 * T + 34, x: x * T + 16 }));
      m.add(E('deco', 'awa/cattail', x + 1, 12, { y: 12 * T + 30, x: (x + 1) * T + 16 }));
    }
    // logs and rocks for the weta, driftwood, mossy boulders
    m.add(E('deco', 'awa/log', 7, 4, { solid: true, cells: [[6, 4], [7, 4]] }));
    m.add(E('deco', 'awa/log2', 24, 3, { solid: true, cells: [[23, 3], [24, 3]] }));
    m.add(E('deco', 'awa/log', 10, 18, { solid: true, cells: [[9, 18], [10, 18]] }));
    [[5, 14], [20, 15], [27, 17], [12, 5], [28, 6]].forEach(function (p) { m.add(E('deco', ['awa/rock_big', 'awa/rocks_moss', 'awa/rocks_small'][(p[0] + p[1]) % 3], p[0], p[1], { solid: true })); });
    // wetland seeds (chapter 3): tussocks and a cabbage tree to shake, berries to pick, a kahikatea that needs the pole snips
    var wetSpots = [[6, 6], [21, 5], [5, 15], [26, 17], [9, 19], [24, 14], [27, 5], [11, 4]], wetTaken = {};
    wetSpots.forEach(function (c) { wetTaken[c[0] + ',' + c[1]] = true; });
    m.add(E('tree', 'objects/tree_purei', 6, 6, { id: 'tree_purei_a', seed: 'purei', solid: true, frame: 0 }));
    m.add(E('tree', 'objects/tree_purei', 21, 5, { id: 'tree_purei_b', seed: 'purei', solid: true, frame: 0 }));
    m.add(E('tree', 'objects/tree_tikouka', 5, 15, { id: 'tree_tikouka', seed: 'tikouka', solid: true, frame: 0 }));
    m.add(E('tree', 'objects/tree_astelia', 9, 19, { id: 'tree_astelia_a', seed: 'astelia', solid: true, frame: 0 }));    // shake the clump for its berries
    m.add(E('tree', 'objects/tree_astelia', 24, 14, { id: 'tree_astelia_b', seed: 'astelia', solid: true, frame: 0 }));
    m.add(E('tree', 'objects/tree_kahikatea', 27, 5, { id: 'tree_kahikatea', seed: 'kahikatea', solid: true, frame: 0 }));
    m.add(E('chest', 'objects/chest_closed', 11, 4, { id: 'chestC', solid: true, tool: 'pole_snips' }));
    // scenery
    var decor = ['awa/fern_big', 'awa/fern_small', 'awa/mushrooms', 'awa/leaf', 'awa/cattail_small', 'objects/toetoe', 'objects/tree_fern', 'awa/driftwood', 'objects/tree_small'];
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) {
      if (y >= 8 && y <= 11) continue;
      if (x >= 12 && x <= 18) continue;
      if (x <= 4 && y >= 14 && y <= 19) continue;
      if (wetTaken[x + ',' + y]) continue;
      if (rnd() < 0.07) m.add(E('deco', decor[Math.floor(rnd() * decor.length)], x, y));
    }
    m.add(E('exit', null, 0, 16, { id: 'exit_w', cells: [[0, 15], [0, 16], [0, 17], [0, 18], [1, 15], [1, 16], [1, 17], [1, 18]], to: 'plot', spawn: [22, 9], dir: 'left' }));
    // the two awa critters
    m.add(E('critter', 'critters/kotare', 9, 13, { id: 'cr_kotare', critter: 'kotare', spots: [[9, 13], [21, 13], [10, 6], [25, 6]] }));
    m.add(E('critter', 'critters/weta', 8, 5, { id: 'cr_weta', critter: 'weta', spots: [[8, 5], [25, 4], [11, 19], [20, 19]] }));
    m.add(E('deco', 'awa/stepping_stones', 5, 10)); m.add(E('deco', 'awa/stepping_stones', 24, 10));   // stones across the stream
    m.start = [3, 16];
    // cells wanderers (stoats, feral cats) may start from: open ground on both banks
    for (y = 2; y < H - 2; y++) for (x = 3; x < W - 3; x++) { if (y >= 8 && y <= 11) continue; m.spawnCells.push([x, y]); }
    return m;
  };
})(window.NQ);
