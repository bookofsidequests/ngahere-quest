/* puzzle.js: the rules for the Stoat Queen hunt (level 2 boss).
   Pure functions on a grid, so they can be checked in node. game.js runs them on the wetland map:
   the creatures take one step each time you take one (or press Wait), and you lay lures, fences and tunnel traps beside you. */
(function (N) {
  'use strict';
  var P = N.Puzzle = {};

  P.rng = Math.random;       // replaceable, so a test can make the wandering predictable
  var SIGHT = P.SIGHT = 5;   // how far a stoat can smell a lure, in tiles
  var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // up, right, down, left: also the tie break order
  function key(x, y) { return x + ',' + y; }

  // the three hunts, each on its own small map of reeds, rocks and trees. # tree wall, R rock, ~ water, T tunnel trap (fixed),
  // S stoat, Q the Queen, C the cat, P where you start. Lead the creatures along the lanes with lures, into a tunnel.
  P.LAYOUTS = [
    ['################',
     '#T.....#.......#',
     '#.####.#.#####.#',
     '#.#....#.#...#.#',
     '#.#.####.#.#.#.#',
     '#.#......#.#...#',
     '#.########.#####',
     '#..........#.SS#',
     '#.######.###...#',
     '#P.....R.......#',
     '################'],
    ['################',
     '#T..R......R..T#',
     '#.#.####.##.#..#',
     '#.#......#..#..#',
     '#.####.#.#.##.##',
     '#......#...S...#',
     '#.####.##.####.#',
     '#.#..#..C..#S..#',
     '#.#..####.##.#.#',
     '#P.............#',
     '################'],
    ['################',
     '#T.R....R.....T#',
     '#..#.####.###..#',
     '#.##.#..#.#....#',
     '#....#.##.#.##.#',
     '#.####.#..#.#..#',
     '#......#.##.#.##',
     '#.####.#.Q#.S..#',
     '#.#..#...##.S#.#',
     '#P.....R.......#',
     '################']
  ];
  P.parse = function (i) {
    var rows = P.LAYOUTS[i], h = rows.length, w = rows[0].length, info = { w: w, h: h, stoats: [], queen: null, cat: null, traps: [], start: [1, 1], rows: rows };
    rows.forEach(function (r, y) { for (var x = 0; x < r.length; x++) { var c = r[x]; if (c === 'S') info.stoats.push([x, y]); else if (c === 'Q') info.queen = [x, y]; else if (c === 'C') info.cat = [x, y]; else if (c === 'T') info.traps.push([x, y]); else if (c === 'P') info.start = [x, y]; } });
    info.blocked = function (x, y) { if (x < 0 || y < 0 || x >= w || y >= h) return true; var c = rows[y][x]; return c === '#' || c === 'R' || c === '~'; };
    return info;
  };
  P.ROUNDS = [
    { name: 'The reed maze', hint: 'The tunnel is fixed. Stoats smell a lure from about five tiles, walk to it and eat it. Walk ahead of them laying lures to lead them along the lanes, round the bends and into the tunnel.',
      inv: { lure: 12, fence: 0, tunnel: 0, bark: 0 } },
    { name: 'The pack and the cat', hint: 'Two tunnels. The cat follows lures too, and she climbs fences, but fences stop the stoats, so use them to close the lane you do not want them to take. The dog barks things one step away.',
      inv: { lure: 10, fence: 2, tunnel: 0, bark: 2 } },
    { name: 'The Stoat Queen', hint: 'The Queen will not enter a tunnel while any of her pack is free, and she ignores lures right beside a tunnel. Lead the pack in first, then walk her down the same lanes.',
      inv: { lure: 10, fence: 2, tunnel: 0, bark: 2 } }
  ];

  // cfg: { w, h, blocked(x,y), stoats:[[x,y]], queen:[x,y]|null, cat:[x,y]|null, inv:{lure,fence,tunnel,bark} }
  P.init = function (cfg) {
    var s = { cfg: cfg, w: cfg.w, h: cfg.h, units: [], lures: [], fences: [], traps: (cfg.traps || []).map(function (t) { return [t[0], t[1]]; }),
      inv: { lure: cfg.inv.lure || 0, fence: cfg.inv.fence || 0, tunnel: cfg.inv.tunnel || 0, bark: cfg.inv.bark || 0 }, turn: 0, lost: false, caught: 0 };
    cfg.stoats.forEach(function (c) { s.units.push({ kind: 'stoat', x: c[0], y: c[1], alive: true }); });
    if (cfg.queen) s.units.push({ kind: 'queen', x: cfg.queen[0], y: cfg.queen[1], alive: true });
    if (cfg.cat) s.units.push({ kind: 'cat', x: cfg.cat[0], y: cfg.cat[1], alive: true });
    return s;
  };
  P.clone = function (s) {
    var cp = function (a) { return a.map(function (l) { return [l[0], l[1]]; }); };
    return { cfg: s.cfg, w: s.w, h: s.h, units: s.units.map(function (u) { return { kind: u.kind, x: u.x, y: u.y, alive: u.alive }; }), lures: cp(s.lures), fences: cp(s.fences), traps: cp(s.traps),
      inv: { lure: s.inv.lure, fence: s.inv.fence, tunnel: s.inv.tunnel, bark: s.inv.bark }, turn: s.turn, lost: s.lost, caught: s.caught };
  };
  function isObs(s, x, y) { return !!s.cfg.blocked(x, y); }
  function has(list, x, y) { return list.some(function (o) { return o[0] === x && o[1] === y; }); }
  function isTrap(s, x, y) { return has(s.traps, x, y); }
  function hasFence(s, x, y) { return has(s.fences, x, y); }
  function lureAt(s, x, y) { return has(s.lures, x, y); }
  function inb(s, x, y) { return x >= 0 && y >= 0 && x < s.w && y < s.h; }
  function unitAt(s, x, y) { for (var i = 0; i < s.units.length; i++) { var u = s.units[i]; if (u.alive && u.x === x && u.y === y) return u; } return null; }
  function packFree(s) { return s.units.some(function (u) { return u.alive && u.kind === 'stoat'; }); }
  function nearTrap(s, x, y) { return s.traps.some(function (t) { return Math.abs(t[0] - x) + Math.abs(t[1] - y) <= 1; }); }
  P.packFree = packFree;

  // can this creature walk into (x,y)? The cat climbs fences. The Queen stays out of tunnels while her pack is free.
  function walkable(s, u, x, y) {
    if (!inb(s, x, y) || isObs(s, x, y)) return false;
    if (u.kind !== 'cat' && hasFence(s, x, y)) return false;
    if (u.kind === 'queen' && isTrap(s, x, y) && packFree(s)) return false;
    return true;
  }
  // first step on a shortest path from u to any of the targets, or null. Other creatures block.
  function stepToward(s, u, targets) {
    if (!targets.length) return null;
    var goal = {}; targets.forEach(function (t) { goal[key(t[0], t[1])] = true; });
    var seen = {}, queue = [], i, d;
    seen[key(u.x, u.y)] = true;
    for (d = 0; d < 4; d++) {
      var nx = u.x + DIRS[d][0], ny = u.y + DIRS[d][1];
      if (!walkable(s, u, nx, ny) || unitAt(s, nx, ny) || seen[key(nx, ny)]) continue;
      seen[key(nx, ny)] = true; queue.push({ x: nx, y: ny, first: [nx, ny] });
    }
    for (i = 0; i < queue.length && i < 900; i++) {
      var q = queue[i];
      if (goal[key(q.x, q.y)]) return q.first;
      for (d = 0; d < 4; d++) {
        var ax = q.x + DIRS[d][0], ay = q.y + DIRS[d][1];
        if (seen[key(ax, ay)] || !walkable(s, u, ax, ay)) continue;
        seen[key(ax, ay)] = true; queue.push({ x: ax, y: ay, first: q.first });
      }
    }
    return null;
  }
  function enter(s, u, x, y) {
    u.x = x; u.y = y;
    if (isTrap(s, x, y)) { u.alive = false; s.caught++; return true; }
    return false;
  }
  // the creatures' turn: each one steps toward the nearest lure it can smell, and eats a lure it is standing on
  function creaturesMove(s) {
    var eating = [];
    s.lures.forEach(function (l, i) { if (unitAt(s, l[0], l[1])) eating.push(i); });
    var rank = { stoat: 0, cat: 1, queen: 2 };
    s.units.slice().sort(function (a, b) { return rank[a.kind] - rank[b.kind]; }).forEach(function (u) {
      if (!u.alive) return;
      if (lureAt(s, u.x, u.y)) return;   // eating
      var targets = s.lures.filter(function (l) { return Math.abs(l[0] - u.x) + Math.abs(l[1] - u.y) <= SIGHT && (u.kind !== 'queen' || !packFree(s) || !nearTrap(s, l[0], l[1])); });
      var step = stepToward(s, u, targets);
      if (step) { enter(s, u, step[0], step[1]); return; }
      if (u.kind === 'queen' || P.rng() > 0.6) return;     // with nothing to smell, the pack nose about: a wander step now and then so they look alive
      var opts = DIRS.map(function (d) { return [u.x + d[0], u.y + d[1]]; }).filter(function (c) { return walkable(s, u, c[0], c[1]) && !unitAt(s, c[0], c[1]) && !isTrap(s, c[0], c[1]); });
      if (opts.length) { var c = opts[Math.floor(P.rng() * opts.length)]; u.x = c[0]; u.y = c[1]; }
    });
    s.lures = s.lures.filter(function (l, i) { return eating.indexOf(i) < 0; });
  }

  // actions: {t:'lure'|'fence'|'tunnel'|'bark'|'wait', x, y}. Returns a new state, or null if the action is not allowed.
  P.act = function (s0, a) {
    var s = P.clone(s0); if (s.lost || P.status(s) === 'win') return null;
    if (a.t !== 'wait') {
      if (!inb(s, a.x, a.y)) return null;
      var free = !isObs(s, a.x, a.y) && !hasFence(s, a.x, a.y) && !lureAt(s, a.x, a.y) && !unitAt(s, a.x, a.y) && !isTrap(s, a.x, a.y);
      if (a.t === 'lure') {
        if (s.inv.lure < 1 || isObs(s, a.x, a.y) || hasFence(s, a.x, a.y) || lureAt(s, a.x, a.y) || unitAt(s, a.x, a.y)) return null;   // a lure may sit inside a tunnel
        s.inv.lure--; s.lures.push([a.x, a.y]);
      } else if (a.t === 'fence') {
        if (s.inv.fence < 1 || !free) return null; s.inv.fence--; s.fences.push([a.x, a.y]);
      } else if (a.t === 'tunnel') {
        if (s.inv.tunnel < 1 || !free) return null; s.inv.tunnel--; s.traps.push([a.x, a.y]);
      } else if (a.t === 'bark') {
        if (s.inv.bark < 1) return null;
        s.inv.bark--;
        s.units.filter(function (u) { return u.alive && Math.abs(u.x - a.x) + Math.abs(u.y - a.y) === 1; }).forEach(function (u) {
          var nx = u.x + (u.x - a.x), ny = u.y + (u.y - a.y);
          if (!inb(s, nx, ny) || isObs(s, nx, ny) || (u.kind !== 'cat' && hasFence(s, nx, ny)) || unitAt(s, nx, ny)) return;
          enter(s, u, nx, ny);
        });
      } else return null;
    }
    s.turn++;
    if (P.status(s) !== 'win') creaturesMove(s);
    if (P.status(s) !== 'win' && !P.canProgress(s)) s.lost = true;
    return s;
  };
  // stuck: no lures left to bring them in, none on the ground
  P.canProgress = function (s) { return s.inv.lure > 0 || s.lures.length > 0 || s.inv.bark > 0; };
  P.status = function (s) { if (s.lost) return 'lost'; return s.units.every(function (u) { return !u.alive; }) ? 'win' : 'play'; };

  if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window.NQ : {});
