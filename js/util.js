'use strict';
/* util.js: rng, asset loading, generated mini sprites, sound. */
(function (N) {
  // Seeded RNG (mulberry32) so the ngahere layout is the same every run
  N.rng = function (seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  N.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  N.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // ---- assets ----
  N.IMG = {};
  N.loadAssets = function (onProgress) {
    return new Promise(function (resolve) {
      var list = N.ASSETS, n = 0;
      list.forEach(function (k) {
        var im = new Image();
        im.onload = im.onerror = function () {
          if (!im.naturalWidth) console.warn('missing sprite', k);
          n++; if (onProgress) onProgress(n / list.length);
          if (n === list.length) resolve();
        };
        im.src = 'assets/' + k + '.png' + (N.VERSION ? '?v=' + N.VERSION : '');
        N.IMG[k] = im;
      });
    });
  };

  // Alpha hit test for big sprites (trees, shed). Falls back to true if canvas is tainted.
  var masks = {};
  N.opaqueAt = function (key, x, y) {
    var im = N.IMG[key];
    if (!im || x < 0 || y < 0 || x >= im.width || y >= im.height) return false;
    var m = masks[key];
    if (m === undefined) {
      try {
        var c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        var g = c.getContext('2d'); g.drawImage(im, 0, 0);
        m = g.getImageData(0, 0, im.width, im.height).data;
      } catch (e) { m = null; }
      masks[key] = m;
    }
    if (!m) return true;
    return m[((y | 0) * im.width + (x | 0)) * 4 + 3] > 10;
  };

  // ---- small effects shared by the nursery and battle screens ----
  N.fx = {};
  // A cloud of tiny black specks buzzing around a point (sciarid flies). Drawn straight onto the canvas.
  N.fx.specks = function (g, cx, cy, rx, ry, time, n, size, alpha) {
    var t = time / 1000, r = N.rng(77);
    g.save(); if (alpha != null) g.globalAlpha = alpha;
    for (var i = 0; i < n; i++) {
      var a = 2.4 + r() * 3.2, bb = 2 + r() * 3, p = r() * 6.3, q = r() * 6.3, k = 0.45 + r() * 0.55;
      var x = Math.round(cx + Math.sin(t * a + p) * rx * k), y = Math.round(cy + Math.sin(t * bb + q) * ry * k);
      g.fillStyle = '#17121c'; g.fillRect(x, y, size, size);
      if (Math.floor(t * 14 + i) % 3 === 0) { g.fillStyle = 'rgba(210,225,240,0.85)'; g.fillRect(x + size, y - Math.max(1, size >> 1), Math.max(1, size >> 1), Math.max(1, size >> 1)); } // wing flicker
    }
    g.restore();
  };
  // Where rust spots go on a plant sprite: opaque (leaf) pixels in its upper part, always the same spots for the same plant
  var rustCache = {};
  N.fx.rustPoints = function (key, seed, n) {
    var id = key + '#' + seed + '#' + n; if (rustCache[id]) return rustCache[id];
    var im = N.IMG[key], r = N.rng(seed * 131 + 7), pts = [], tries = 0, cols = ['#f6d23a', '#f6d23a', '#f0a030', '#e0502a', '#b02a1a'];
    while (pts.length < n && tries++ < 400) {
      var x = Math.floor(r() * im.width), y = Math.floor(r() * im.height * 0.7);
      if (N.opaqueAt(key, x, y) && N.opaqueAt(key, x + 1, y + 1)) pts.push({ x: x, y: y, c: cols[Math.floor(r() * cols.length)] });
    }
    return (rustCache[id] = pts);
  };

  // ---- tiny generated sprites (no art exists for these) ----
  function mk(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return c; }
  function R(g, col, x, y, w, h) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  N.makeGenSprites = function () {
    var I = N.IMG;
    // pictures drawn for the game (assets/gen/*.png) win over the little generated ones below
    var drawn = {};
    ['fert', 'speed', 'drop', 'trap_spot', 'trap_set', 'lunch', 'snack', 'heart', 'whetstone', 'gloves', 'sweet', 'mulch'].forEach(function (k) { var im = I['gen/' + k]; if (im && im.naturalWidth) drawn['gen/' + k] = im; });
    I['gen/fert'] = mk(20, 24, function (g) {
      R(g, '#3b2414', 3, 5, 14, 18); R(g, '#c9a15a', 4, 6, 12, 16); R(g, '#3b2414', 4, 2, 12, 4); R(g, '#8a5a2b', 5, 3, 10, 2);
      R(g, '#2f6b34', 6, 11, 8, 7); R(g, '#a6d36a', 9, 12, 2, 5); R(g, '#a6d36a', 8, 13, 4, 2);
    });
    I['gen/speed'] = mk(16, 24, function (g) {
      R(g, '#1b2a4a', 6, 2, 4, 4); R(g, '#8a5a2b', 6, 1, 4, 2); R(g, '#1b2a4a', 3, 6, 10, 17);
      R(g, '#b779e8', 4, 7, 8, 15); R(g, '#e4c4ff', 5, 8, 2, 8); R(g, '#f6e36a', 6, 14, 4, 4); R(g, '#ffffff', 7, 15, 2, 2);
    });
    I['gen/drop'] = mk(12, 16, function (g) {
      R(g, '#1b3a6b', 5, 1, 2, 2); R(g, '#1b3a6b', 4, 3, 4, 2); R(g, '#1b3a6b', 2, 5, 8, 8); R(g, '#1b3a6b', 3, 13, 6, 2);
      R(g, '#5ec4f0', 5, 3, 2, 2); R(g, '#5ec4f0', 3, 6, 6, 6); R(g, '#a8e6ff', 4, 7, 2, 3);
    });
    I['gen/trap_spot'] = mk(36, 22, function (g) {
      g.fillStyle = 'rgba(40,24,12,0.35)'; g.fillRect(4, 8, 28, 10);
      g.strokeStyle = 'rgba(245,230,180,0.75)'; g.setLineDash([3, 3]); g.strokeRect(4.5, 8.5, 27, 9);
      R(g, 'rgba(245,230,180,0.8)', 16, 11, 4, 4);
    });
    I['gen/trap_set'] = mk(36, 26, function (g) {
      R(g, '#3b2414', 3, 6, 30, 18); R(g, '#a8763a', 4, 7, 28, 16); R(g, '#c9944f', 4, 7, 28, 4);
      R(g, '#3b2414', 12, 13, 12, 10); R(g, '#1b110a', 13, 14, 10, 9);
      R(g, '#e04a3a', 28, 1, 2, 6); R(g, '#e04a3a', 24, 1, 6, 3);
    });
    I['gen/watertank'] = mk(34, 48, function (g) {   // a green plastic water tank on a stand (placeholder art)
      R(g, '#2a2a2a', 3, 43, 28, 4); R(g, '#1d3a2b', 3, 8, 28, 36); R(g, '#2f6b4a', 4, 9, 26, 34); R(g, '#4a9a6c', 6, 10, 6, 32); R(g, '#245238', 22, 9, 6, 34);
      R(g, '#1d3a2b', 3, 5, 28, 5); R(g, '#2f6b4a', 4, 6, 26, 3); R(g, '#9aa0a8', 14, 1, 6, 5);
      R(g, '#1d3a2b', 5, 16, 24, 1); R(g, '#1d3a2b', 5, 30, 24, 1); R(g, '#c9a15b', 13, 38, 8, 4); R(g, '#8a6a3a', 14, 39, 6, 2);
    });
    I['gen/valve'] = mk(24, 28, function (g) {   // the irrigation controller box in the shade house (placeholder art)
      R(g, '#2a2a2a', 3, 24, 18, 3); R(g, '#1d3a2b', 4, 6, 16, 19); R(g, '#2f6b4a', 5, 7, 14, 17); R(g, '#9aa0a8', 8, 10, 8, 5); R(g, '#9ad7ff', 9, 11, 6, 3); R(g, '#c9a15b', 10, 18, 4, 3); R(g, '#5a5a5a', 11, 1, 2, 6);
    });
    I['gen/sprinkler'] = mk(16, 14, function (g) {   // a sprinkler head (placeholder art)
      R(g, '#5a5a5a', 7, 6, 2, 8); R(g, '#9aa0a8', 5, 3, 6, 4); R(g, '#9ad7ff', 1, 1, 3, 2); R(g, '#9ad7ff', 12, 1, 3, 2); R(g, '#c8ecff', 7, 0, 2, 2);
    });
    I['gen/shopsign'] = mk(30, 40, function (g) {   // the order board: a post, a board and a gold coin (placeholder art)
      R(g, '#5a3a1c', 13, 14, 4, 26); R(g, '#2a1c10', 2, 2, 26, 20); R(g, '#c9a15b', 3, 3, 24, 18); R(g, '#a87c3c', 3, 11, 24, 2);
      R(g, '#2a1c10', 11, 6, 8, 8); R(g, '#f1c232', 12, 7, 6, 6); R(g, '#b8860b', 14, 8, 2, 4);
    });
    // puzzle pieces for the Stoat Queen board (placeholders): a lure (stolen egg), a tunnel trap, a nest of eggs, the dog
    I['gen/lure'] = mk(24, 24, function (g) { g.fillStyle = '#f4ecd8'; g.beginPath(); g.ellipse(12, 13, 7, 9, 0, 0, 7); g.fill(); g.strokeStyle = '#7a6a48'; g.lineWidth = 2; g.stroke(); R(g, '#c9b88a', 9, 9, 3, 3); R(g, '#d6402a', 14, 18, 3, 3); });
    I['gen/tunnel'] = mk(32, 32, function (g) { R(g, '#5a3a1c', 3, 8, 26, 18); R(g, '#7a5430', 3, 8, 26, 4); R(g, '#1a1008', 8, 13, 16, 13); R(g, '#c9a15b', 14, 6, 4, 3); R(g, '#9aa0a8', 5, 25, 22, 3); });
    I['gen/nest'] = mk(32, 32, function (g) { g.fillStyle = '#8a6a3a'; g.beginPath(); g.ellipse(16, 20, 13, 7, 0, 0, 7); g.fill(); g.fillStyle = '#5a3a1c'; g.beginPath(); g.ellipse(16, 20, 9, 4, 0, 0, 7); g.fill(); [[10, 15], [16, 13], [22, 15]].forEach(function (e) { g.fillStyle = '#f4ecd8'; g.beginPath(); g.ellipse(e[0], e[1], 3.5, 4.5, 0, 0, 7); g.fill(); }); });
    I['gen/dog'] = mk(32, 28, function (g) { R(g, '#8a5a2a', 6, 8, 18, 10); R(g, '#8a5a2a', 22, 4, 8, 8); R(g, '#3a2410', 28, 6, 3, 3); R(g, '#6a4220', 5, 17, 4, 8); R(g, '#6a4220', 19, 17, 4, 8); R(g, '#8a5a2a', 2, 6, 5, 3); R(g, '#f4e8c8', 24, 10, 4, 3); });
    I['gen/glow'] = mk(64, 24, function (g) {
      var gr = g.createRadialGradient(32, 12, 2, 32, 12, 30); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); g.scale(1, 0.4); g.fillStyle = gr; g.fillRect(0, 0, 64, 60); g.restore();
    });
    I['gen/lunch'] = mk(24, 22, function (g) {
      R(g, '#3b2414', 2, 6, 20, 14); R(g, '#d9534a', 3, 7, 18, 12); R(g, '#f08a80', 3, 7, 18, 3);
      R(g, '#3b2414', 9, 3, 6, 4); R(g, '#8a8a8a', 10, 4, 4, 2); R(g, '#f4e9c8', 5, 12, 14, 4); R(g, '#3b2414', 5, 11, 14, 1); R(g, '#3b2414', 5, 16, 14, 1);
    });
    I['gen/snack'] = mk(20, 22, function (g) {   // a red apple
      R(g, '#2a1c24', 6, 5, 8, 2); R(g, '#2a1c24', 4, 7, 12, 11); R(g, '#2a1c24', 6, 18, 8, 2);
      R(g, '#d8503c', 5, 8, 10, 9); R(g, '#d8503c', 7, 17, 6, 2); R(g, '#f08070', 6, 9, 3, 4); R(g, '#a82a20', 12, 12, 3, 5);
      R(g, '#563622', 9, 2, 2, 5); R(g, '#46a048', 11, 3, 4, 2);
    });
    I['gen/heart'] = mk(11, 10, function (g) {
      R(g, '#2a1c24', 1, 1, 3, 1); R(g, '#2a1c24', 7, 1, 3, 1); R(g, '#2a1c24', 0, 2, 11, 3); R(g, '#2a1c24', 1, 5, 9, 1); R(g, '#2a1c24', 2, 6, 7, 1); R(g, '#2a1c24', 3, 7, 5, 1); R(g, '#2a1c24', 4, 8, 3, 1);
      R(g, '#e04a4a', 1, 2, 3, 2); R(g, '#e04a4a', 7, 2, 3, 2); R(g, '#e04a4a', 1, 4, 9, 1); R(g, '#e04a4a', 2, 5, 7, 1); R(g, '#e04a4a', 3, 6, 5, 1); R(g, '#e04a4a', 4, 7, 3, 1); R(g, '#ffb0a8', 2, 2, 1, 1);
    });
    I['gen/whetstone'] = mk(22, 14, function (g) {
      R(g, '#2a1c24', 2, 3, 18, 9); R(g, '#8c8c98', 3, 4, 16, 3); R(g, '#b9b9c6', 3, 4, 16, 1); R(g, '#6a6a76', 3, 7, 16, 4); R(g, '#8c8c98', 6, 8, 6, 1); R(g, '#4a4a55', 14, 9, 3, 1);
    });
    I['gen/gloves'] = mk(20, 20, function (g) {
      R(g, '#2a1c24', 4, 8, 12, 10); R(g, '#2a1c24', 5, 3, 2, 6); R(g, '#2a1c24', 8, 2, 2, 7); R(g, '#2a1c24', 11, 3, 2, 6); R(g, '#2a1c24', 14, 5, 2, 5); R(g, '#2a1c24', 1, 9, 4, 3);
      R(g, '#c9a15a', 5, 9, 10, 8); R(g, '#c9a15a', 6, 4, 1, 5); R(g, '#c9a15a', 9, 3, 1, 6); R(g, '#c9a15a', 12, 4, 1, 5); R(g, '#c9a15a', 15, 6, 0, 3); R(g, '#c9a15a', 2, 10, 3, 1);
      R(g, '#e3c07f', 6, 10, 4, 3); R(g, '#8a5a2b', 5, 15, 10, 2);
    });
    I['gen/sweet'] = mk(24, 14, function (g) {
      R(g, '#2a1c24', 6, 2, 12, 10); R(g, '#2a1c24', 1, 4, 5, 6); R(g, '#2a1c24', 18, 4, 5, 6);
      R(g, '#f2b632', 7, 3, 10, 8); R(g, '#ffd86a', 8, 4, 4, 2); R(g, '#e07a2a', 12, 6, 2, 4); R(g, '#e8d9a8', 2, 5, 4, 4); R(g, '#e8d9a8', 18, 5, 4, 4);
    });
    I['gen/sciarid'] = mk(46, 34, function (g) {   // a cloud of tiny black specks (sciarid flies), as a still picture
      var r = N.rng(21);
      for (var i = 0; i < 17; i++) {
        var x = 4 + Math.floor(r() * 36), y = 4 + Math.floor(r() * 24);
        R(g, '#17121c', x, y, 2, 2); if (i % 3 === 0) R(g, 'rgba(210,225,240,0.9)', x + 2, y - 1, 1, 1);
      }
    });
    I['gen/rustcard'] = mk(48, 62, function (g) {   // a mānuka with rust spots, for the field guide
      g.drawImage(N.IMG['seedlings/manuka'], 0, 0);
      N.fx.rustPoints('seedlings/manuka', 3, 14).forEach(function (pt) { g.fillStyle = pt.c; g.fillRect(pt.x, pt.y, 2, 2); });
    });
    I['gen/sticky'] = mk(20, 30, function (g) {      // yellow sticky card on a stick
      var O = '#2a1c24';
      R(g, O, 9, 14, 3, 15); R(g, '#8a5a2b', 10, 15, 1, 13);
      R(g, O, 2, 1, 17, 15); R(g, '#f4d83a', 3, 2, 15, 13); R(g, '#fff08a', 4, 3, 5, 2);
      R(g, '#2a1c24', 5, 6, 2, 1); R(g, '#2a1c24', 10, 5, 1, 2); R(g, '#2a1c24', 13, 9, 2, 1); R(g, '#2a1c24', 7, 11, 1, 2); R(g, '#2a1c24', 15, 5, 2, 1);
    });
    I['gen/mulch'] = mk(36, 24, function (g) {   // a heap of wood chips (placeholder art)
      var O = '#2a1c24', cols = ['#a8702f', '#d6a35e', '#8a5a2b', '#c28a45'];
      R(g, O, 4, 10, 28, 12); R(g, O, 8, 5, 20, 6); R(g, O, 13, 2, 10, 4);
      R(g, '#a8702f', 5, 11, 26, 10); R(g, '#a8702f', 9, 6, 18, 5); R(g, '#a8702f', 14, 3, 8, 3);
      for (var k = 0; k < 22; k++) R(g, cols[k % 4], 6 + (k * 7) % 24, 5 + (k * 5) % 15, 3, 2);
    });
    I['gen/lantern'] = mk(8, 8, function (g) { R(g, '#ffffff', 3, 0, 2, 8); R(g, '#ffffff', 0, 3, 8, 2); });
    Object.keys(drawn).forEach(function (k) { I[k] = drawn[k]; });
  };

  // ---- sound: tiny square-wave blips, off by default ----
  var A = N.audio = { on: false, ctx: null };
  A.toggle = function () {
    A.on = !A.on;
    if (A.on && !A.ctx) { try { A.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { A.on = false; } }
    if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
    if (A.on) A.play('good');
    return A.on;
  };
  var SEQ = {
    tap: [[620, 0, 0.04]],
    step: [[220, 0, 0.02]],
    good: [[523, 0, 0.08], [659, 0.08, 0.08], [784, 0.16, 0.14]],
    bad: [[196, 0, 0.14], [147, 0.12, 0.2]],
    hit: [[330, 0, 0.05], [260, 0.05, 0.08]],
    seed: [[784, 0, 0.07], [988, 0.07, 0.07], [1319, 0.14, 0.14]],
    spot: [[880, 0, 0.06], [1175, 0.07, 0.06], [1760, 0.14, 0.12]],
    water: [[400, 0, 0.05], [330, 0.05, 0.05], [280, 0.1, 0.08]],
    win: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.3]]
  };
  A.play = function (name) {
    if (!A.on || !A.ctx) return;
    var s = SEQ[name]; if (!s) return;
    var t0 = A.ctx.currentTime;
    s.forEach(function (n) {
      var o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'square'; o.frequency.value = n[0];
      g.gain.setValueAtTime(0.0001, t0 + n[1]);
      g.gain.exponentialRampToValueAtTime(0.06, t0 + n[1] + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + n[2]);
      o.connect(g); g.connect(A.ctx.destination);
      o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + 0.02);
    });
  };
})(window.NQ);
