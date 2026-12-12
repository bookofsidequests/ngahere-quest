/* puzzle.js: the Stoat Queen herding puzzle (level 2 boss).
   Part 1 is the rules (pure functions, so the boards can be checked for solvability in node).
   Part 2 is the screen. Lure the pack into the tunnel traps with lures, fences and the dog. */
(function (N) {
  'use strict';
  var P = N.Puzzle = {};

  // ---------- boards ----------
  // w,h grid; obs = rocks; traps = tunnel traps; nests = eggs the cat is after; stoats/queen/cat = starting tiles;
  // lures/fences/barks = what you have to work with.
  P.BOARDS = [
    { name: 'The pack', hint: 'Stoats follow the nearest lure. Put one lure down, let them walk to it, then lay the next one so it leads into the tunnel.',
      w: 9, h: 6, obs: [[4, 0], [4, 5]], traps: [[8, 2]], nests: [], stoats: [[0, 1], [0, 3]], queen: null, cat: null, lures: 5, fences: 0, barks: 0 },
    { name: 'The pack and the cat', hint: 'The cat ignores lures and heads for the nest, and she climbs fences. Walk her down the corridor, then bark the dog beside her at the gap to push her into the tunnel. Skip ahead stops working while the cat is loose, so go a turn at a time.',
      w: 9, h: 7, obs: [[2, 2], [3, 2], [4, 2], [5, 2], [7, 2], [8, 2], [2, 4], [3, 4], [4, 4], [5, 4], [7, 4], [8, 4]], traps: [[6, 2], [8, 0], [8, 6]], nests: [[8, 3]], stoats: [[0, 0], [0, 6]], queen: null, cat: [0, 3], lures: 5, fences: 2, barks: 2 },
    { name: 'The Stoat Queen', hint: 'The Queen will not step into a tunnel while her pack is free, and she avoids lures set right beside a tunnel. Catch the pack first, then bait her in.',
      w: 9, h: 7, obs: [[2, 1], [2, 5], [4, 3], [6, 1], [6, 5]], traps: [[8, 2], [8, 4]], nests: [], stoats: [[0, 2], [0, 4]], queen: [1, 3], cat: null, lures: 6, fences: 3, barks: 2 }
  ];

  var SIGHT = P.SIGHT = 4;   // how far a stoat can smell a lure, in tiles
  var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // up, right, down, left: also the tie break order
  function key(x, y) { return x + ',' + y; }

  P.init = function (board) {
    var s = { b: board, w: board.w, h: board.h, units: [], lures: [], fences: [], inv: { lure: board.lures, fence: board.fences, bark: board.barks }, turn: 0, lost: false, caught: 0, msg: '' };
    board.stoats.forEach(function (c) { s.units.push({ kind: 'stoat', x: c[0], y: c[1], alive: true }); });
    if (board.queen) s.units.push({ kind: 'queen', x: board.queen[0], y: board.queen[1], alive: true });
    if (board.cat) s.units.push({ kind: 'cat', x: board.cat[0], y: board.cat[1], alive: true });
    return s;
  };
  P.clone = function (s) {
    return { b: s.b, w: s.w, h: s.h, units: s.units.map(function (u) { return { kind: u.kind, x: u.x, y: u.y, alive: u.alive }; }),
      lures: s.lures.map(function (l) { return [l[0], l[1]]; }), fences: s.fences.map(function (l) { return [l[0], l[1]]; }),
      inv: { lure: s.inv.lure, fence: s.inv.fence, bark: s.inv.bark }, turn: s.turn, lost: s.lost, caught: s.caught, msg: '' };
  };
  P.sig = function (s) {
    return s.units.map(function (u) { return u.alive ? u.kind[0] + u.x + u.y : 'x'; }).join('') + '|' + s.lures.map(function (l) { return l[0] + ',' + l[1]; }).sort().join(';') + '|' + s.fences.map(function (l) { return l[0] + ',' + l[1]; }).sort().join(';') + '|' + s.inv.lure + s.inv.fence + s.inv.bark;
  };
  function isObs(s, x, y) { return s.b.obs.some(function (o) { return o[0] === x && o[1] === y; }); }
  function isTrap(s, x, y) { return s.b.traps.some(function (o) { return o[0] === x && o[1] === y; }); }
  function isNest(s, x, y) { return s.b.nests.some(function (o) { return o[0] === x && o[1] === y; }); }
  function hasFence(s, x, y) { return s.fences.some(function (o) { return o[0] === x && o[1] === y; }); }
  function lureAt(s, x, y) { return s.lures.some(function (o) { return o[0] === x && o[1] === y; }); }
  function inb(s, x, y) { return x >= 0 && y >= 0 && x < s.w && y < s.h; }
  function unitAt(s, x, y) { for (var i = 0; i < s.units.length; i++) { var u = s.units[i]; if (u.alive && u.x === x && u.y === y) return u; } return null; }
  function packFree(s) { return s.units.some(function (u) { return u.alive && u.kind === 'stoat'; }); }
  P.packFree = packFree;
  function nearTrap(s, x, y) { return s.b.traps.some(function (t) { return Math.abs(t[0] - x) + Math.abs(t[1] - y) <= 1; }); }

  // can this creature stand on / walk into (x,y)? The cat climbs fences. The Queen stays out of tunnels while her pack is free.
  function walkable(s, u, x, y) {
    if (!inb(s, x, y) || isObs(s, x, y)) return false;
    if (u.kind !== 'cat' && hasFence(s, x, y)) return false;
    if (u.kind === 'queen' && isTrap(s, x, y) && packFree(s)) return false;
    return true;
  }
  // first step on a shortest path from u to any of the targets (list of [x,y]), or null. Other creatures block.
  function stepToward(s, u, targets) {
    if (!targets.length) return null;
    var goal = {}; targets.forEach(function (t) { goal[key(t[0], t[1])] = true; });
    var seen = {}, queue = [], i, d;
    seen[key(u.x, u.y)] = true;
    for (d = 0; d < 4; d++) {
      var nx = u.x + DIRS[d][0], ny = u.y + DIRS[d][1];
      if (!walkable(s, u, nx, ny) || unitAt(s, nx, ny)) continue;
      seen[key(nx, ny)] = true; queue.push({ x: nx, y: ny, first: [nx, ny] });
    }
    for (i = 0; i < queue.length; i++) {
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
    if (u.kind === 'cat' && isNest(s, x, y)) s.lost = true;
    return false;
  }

  // the creatures' turn
  function creaturesMove(s) {
    var eating = [];   // lures with a creature already on them at the start of the phase get eaten at the end
    s.lures.forEach(function (l, i) { var u = unitAt(s, l[0], l[1]); if (u && u.kind !== 'cat') eating.push(i); });
    var order = s.units.slice().sort(function (a, b) { var r = { stoat: 0, cat: 1, queen: 2 }; return r[a.kind] - r[b.kind]; });
    order.forEach(function (u) {
      if (!u.alive) return;
      if (u.kind === 'cat') {
        var st = stepToward(s, u, s.b.nests); if (st) enter(s, u, st[0], st[1]); return;
      }
      if (lureAt(s, u.x, u.y)) return;   // eating
      var targets = s.lures.filter(function (l) { return Math.abs(l[0] - u.x) + Math.abs(l[1] - u.y) <= SIGHT && (u.kind !== 'queen' || !packFree(s) || !nearTrap(s, l[0], l[1])); });   // they only smell a lure that is close
      var step = stepToward(s, u, targets);
      if (step) enter(s, u, step[0], step[1]);
    });
    s.lures = s.lures.filter(function (l, i) { return eating.indexOf(i) < 0; });
  }

  // actions: {t:'lure'|'fence'|'bark'|'wait', x, y}. Returns a new state, or null if the action is not allowed.
  P.act = function (s0, a) {
    var s = P.clone(s0); if (s.lost || P.status(s) === 'win') return null;
    if (a.t === 'wait') { /* just the creatures' turn */ }
    else {
      if (!inb(s, a.x, a.y)) return null;
      if (a.t === 'lure') {
        if (s.inv.lure < 1 || isObs(s, a.x, a.y) || hasFence(s, a.x, a.y) || lureAt(s, a.x, a.y) || unitAt(s, a.x, a.y)) return null;
        s.inv.lure--; s.lures.push([a.x, a.y]);
      } else if (a.t === 'fence') {
        if (s.inv.fence < 1 || isObs(s, a.x, a.y) || hasFence(s, a.x, a.y) || lureAt(s, a.x, a.y) || unitAt(s, a.x, a.y) || isTrap(s, a.x, a.y)) return null;
        s.inv.fence--; s.fences.push([a.x, a.y]);
      } else if (a.t === 'bark') {
        if (s.inv.bark < 1) return null;
        s.inv.bark--;
        var movers = s.units.filter(function (u) { return u.alive && Math.abs(u.x - a.x) + Math.abs(u.y - a.y) === 1; });
        movers.forEach(function (u) {
          var dx = u.x - a.x, dy = u.y - a.y, nx = u.x + dx, ny = u.y + dy;
          if (!inb(s, nx, ny) || isObs(s, nx, ny) || (u.kind !== 'cat' && hasFence(s, nx, ny)) || unitAt(s, nx, ny)) return;
          enter(s, u, nx, ny);
        });
      } else return null;
    }
    s.turn++;
    if (!s.lost && P.status(s) !== 'win') creaturesMove(s);
    if (!s.lost && P.status(s) !== 'win' && !P.canProgress(s)) s.lost = true;
    return s;
  };
  // stuck: nothing left to try (no lures, fences or barks, and the creatures cannot move on their own)
  P.canProgress = function (s) {
    if (s.inv.lure > 0 || s.inv.bark > 0 || s.lures.length) return true;
    return s.units.some(function (u) { return u.alive && u.kind === 'cat'; });
  };
  P.status = function (s) { if (s.lost) return 'lost'; return s.units.every(function (u) { return !u.alive; }) ? 'win' : 'play'; };

  // skip ahead: keep waiting until a creature is standing on a lure, something changes hands, or nothing is moving (max 25 turns)
  P.settle = function (s0) {
    var s = s0, last = P.sig(s), i;
    if (s.units.some(function (u) { return u.alive && u.kind === 'cat'; })) return s;   // the cat keeps moving, so go a turn at a time
    for (i = 0; i < 25; i++) {
      if (P.status(s) !== 'play' || s.lost) break;
      var eating = s.lures.some(function (l) { var u = unitAt(s, l[0], l[1]); return u && u.kind !== 'cat'; });
      if (eating && i > 0) break;
      var n = P.act(s, { t: 'wait' }); if (!n) break;
      var sg = P.sig(n); if (sg === last && !n.lost) { s = n; break; } last = sg; s = n;
    }
    return s;
  };
  // all legal actions (used by the solver in the tests and for hints)
  P.moves = function (s) {
    var out = [{ t: 'wait' }], x, y;
    for (y = 0; y < s.h; y++) for (x = 0; x < s.w; x++) {
      if (s.inv.lure > 0) out.push({ t: 'lure', x: x, y: y });
      if (s.inv.fence > 0) out.push({ t: 'fence', x: x, y: y });
      if (s.inv.bark > 0) out.push({ t: 'bark', x: x, y: y });
    }
    return out;
  };
  // breadth first search for a short solution. Every placement is followed by a skip ahead, and placements are limited to tiles
  // near the tunnels, the creatures and the lures, so a board can be checked quickly. cap limits the states looked at.
  P.solve = function (board, cap) {
    var start = P.init(board), seen = {}, q = [{ s: start, path: [] }], n = 0;
    seen[P.sig(start)] = true;
    for (var i = 0; i < q.length && n < (cap || 200000); i++) {
      var cur = q[i], s = cur.s, near = {}, ms = [];
      function mark(x, y, r) { for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dy) <= r) near[(x + dx) + ',' + (y + dy)] = true; }
      s.b.traps.forEach(function (t) { mark(t[0], t[1], 2); });
      s.units.forEach(function (u) { if (u.alive) mark(u.x, u.y, 2); });
      s.lures.forEach(function (l) { mark(l[0], l[1], 1); });
      ms.push({ t: 'wait' });
      for (var y = 0; y < s.h; y++) for (var x = 0; x < s.w; x++) {
        if (!near[x + ',' + y]) continue;
        if (s.inv.lure > 0) ms.push({ t: 'lure', x: x, y: y });
        if (s.inv.fence > 0) ms.push({ t: 'fence', x: x, y: y });
        if (s.inv.bark > 0) ms.push({ t: 'bark', x: x, y: y });
      }
      for (var k = 0; k < ms.length; k++) {
        var ns = P.act(s, ms[k]); if (!ns) continue; n++;
        ns = P.settle(ns);
        if (P.status(ns) === 'win') return cur.path.concat([ms[k]]);
        if (ns.lost) continue;
        var sg = P.sig(ns); if (seen[sg]) continue; seen[sg] = true; q.push({ s: ns, path: cur.path.concat([ms[k]]) });
      }
    }
    return null;
  };

  // ================= the screen =================
  // N.startPuzzle(boardIndex) resolves 'win' or 'leave'.
  N.startPuzzle = function (bi) {
    if (typeof document === 'undefined') return Promise.resolve('leave');
    var h = N.h, board = P.BOARDS[bi], state = P.init(board), hist = [], tool = 'lure';
    return new Promise(function (resolve) {
      var root = h('div', 'pz-overlay'), card = h('div', 'pz-card panel');
      var head = h('div', 'pz-head'), title = h('b', 'pz-title', 'Board ' + (bi + 1) + ': ' + board.name), leave = h('button', 'btn small', 'Leave');
      head.appendChild(title); head.appendChild(leave);
      var info = h('div', 'pz-info'), grid = h('div', 'pz-grid'), tools = h('div', 'pz-tools'), acts = h('div', 'pz-acts'), msg = h('div', 'pz-msg');
      card.appendChild(head); card.appendChild(info); card.appendChild(grid); card.appendChild(tools); card.appendChild(acts); card.appendChild(msg);
      root.appendChild(card); document.body.appendChild(root); N.ui.blocking++;
      var cs = Math.max(30, Math.min(44, Math.floor((Math.min(window.innerWidth, 520) - 44) / board.w)));
      grid.style.gridTemplateColumns = 'repeat(' + board.w + ', ' + cs + 'px)'; grid.style.gridAutoRows = cs + 'px';
      function sprite(key, cls) { var im = N.ui.imgEl(key, 0); im.className = 'px pz-sprite ' + (cls || ''); return im; }
      function done(r) { if (!root.parentNode) return; root.parentNode.removeChild(root); N.ui.blocking--; resolve(r); }
      leave.onclick = function () { done('leave'); };
      var toolBtns = {};
      function mkTool(id, label, icon) { var b = h('button', 'btn pz-tool'); b.appendChild(sprite(icon, 'pz-ti')); var t = h('span', null, label); b.appendChild(t); b.onclick = function () { tool = id; render(); }; toolBtns[id] = { b: b, t: t, label: label }; tools.appendChild(b); }
      mkTool('lure', 'Lure', 'gen/lure'); if (board.fences) mkTool('fence', 'Fence', 'objects/fence'); if (board.barks) mkTool('bark', 'Dog', 'gen/dog');
      function mkAct(label, fn) { var b = h('button', 'btn small', label); b.onclick = fn; acts.appendChild(b); return b; }
      function apply(a) {
        if (P.status(state) !== 'play') return;
        var ns = a.t === 'skip' ? P.settle(P.act(state, { t: 'wait' }) || state) : P.act(state, a);
        if (!ns) { msg.textContent = 'You cannot do that there.'; return; }
        if (a.t === 'skip' && ns === state) return;
        var before = state.caught; hist.push(state); state = ns; msg.textContent = '';
        render();
        if (state.caught > before && P.status(state) === 'play') msg.textContent = (state.caught - before) + ' caught!';
      }
      mkAct('Wait a turn', function () { apply({ t: 'wait' }); });
      mkAct('Skip ahead', function () { apply({ t: 'skip' }); });
      mkAct('Undo', function () { if (hist.length) { state = hist.pop(); render(); msg.textContent = ''; } });
      mkAct('Restart', function () { hist = []; state = P.init(board); msg.textContent = ''; render(); });
      function render() {
        title.textContent = 'Board ' + (bi + 1) + ': ' + board.name;
        var left = state.units.filter(function (u) { return u.alive; }).length, total = state.units.length;
        info.textContent = 'Caught ' + (total - left) + ' of ' + total + '   Turn ' + state.turn;
        for (var id in toolBtns) { var n = state.inv[id], tb = toolBtns[id]; tb.t.textContent = tb.label + ' x' + n; tb.b.className = 'btn pz-tool' + (tool === id ? ' on' : '') + (n < 1 ? ' off' : ''); }
        grid.textContent = '';
        for (var y = 0; y < state.h; y++) for (var x = 0; x < state.w; x++) {
          var c = h('button', 'pz-cell'); c.dataset.x = x; c.dataset.y = y;
          if (((x + y) & 1) === 0) c.className += ' alt';
          if (board.obs.some(function (o) { return o[0] === this.x && o[1] === this.y; }, { x: x, y: y })) c.appendChild(sprite('objects/rock'));
          if (board.traps.some(function (o) { return o[0] === this.x && o[1] === this.y; }, { x: x, y: y })) c.appendChild(sprite('gen/tunnel'));
          if (board.nests.some(function (o) { return o[0] === this.x && o[1] === this.y; }, { x: x, y: y })) c.appendChild(sprite('gen/nest'));
          if (state.fences.some(function (o) { return o[0] === this.x && o[1] === this.y; }, { x: x, y: y })) c.appendChild(sprite('objects/fence'));
          if (state.lures.some(function (o) { return o[0] === this.x && o[1] === this.y; }, { x: x, y: y })) c.appendChild(sprite('gen/lure', 'pz-lure'));
          state.units.forEach(function (u) { if (u.alive && u.x === x && u.y === y) c.appendChild(sprite(u.kind === 'queen' ? 'bosses/stoat_queen' : (u.kind === 'cat' ? 'pests/feral_cat_small' : 'pests/stoat_small'), 'pz-unit')); });
          c.onclick = function () { apply({ t: tool, x: +this.dataset.x, y: +this.dataset.y }); };
          grid.appendChild(c);
        }
        var st = P.status(state);
        if (st === 'win') { msg.textContent = 'All caught!'; var nx = h('button', 'btn accent', bi < P.BOARDS.length - 1 ? 'Next' : 'Done'); nx.onclick = function () { done('win'); }; acts.textContent = ''; acts.appendChild(nx); }
        else if (st === 'lost') { msg.textContent = state.units.some(function (u) { return u.kind === 'cat' && u.alive && state.b.nests.some(function (n) { return n[0] === u.x && n[1] === u.y; }); }) ? 'The cat got to the nests! Undo or restart.' : 'Nothing left to try. Undo or restart.'; }
        else if (!msg.textContent) msg.textContent = board.hint;
      }
      msg.textContent = board.hint; render();
    });
  };
    if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window.NQ : {});
