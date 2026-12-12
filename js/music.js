'use strict';
/* music.js: synthesised music and ambience (Web Audio, nothing downloaded).
   Scenes: title, nursery, ngahere, battle, boss, ending. Everything sits behind the Sound toggle. */
(function (N) {
  var A = N.audio;
  var ctx = null, bus = null, ambBus = null, noiseBuf = null;
  var cur = null, want = 'title', timer = null, track = null, trackGain = null, step = 0, nextT = 0;
  var amb = null, chirpTimer = null, running = false;

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function deg(root, scale, d) { var n = scale.length, o = Math.floor(d / n); return root + scale[((d % n) + n) % n] + 12 * o; }
  var PENT_MAJ = [0, 2, 4, 7, 9], PENT_MIN = [0, 3, 5, 7, 10], MINOR = [0, 2, 3, 5, 7, 8, 10];
  var _ = null;

  // ---- voices ----
  function tone(dest, t, dur, freq, type, vol, att) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + (att || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  function hit(dest, t, dur, vol, hp) {
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp || 5000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
  }
  function kick(dest, t, vol) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(vol || 0.28, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.2);
  }
  function pad(dest, t, dur, notes, vol) { notes.forEach(function (n) { tone(dest, t, dur, mtof(n), 'sine', vol, dur * 0.3); }); }

  // ---- tracks: each has a step length (seconds), loop length (steps) and a play(step, time, dest) ----
  var TRACKS = {};
  (function () {
    // nursery: bright, easy, pentatonic
    var L = [5, _, 3, _, 4, _, 2, _, 3, _, 1, _, 2, _, 0, _, 5, _, 3, _, 4, _, 5, _, 7, _, 5, _, 4, _, _, _];
    var B = [48, 43, 45, 43];
    TRACKS.nursery = { dur: 60 / 104 / 2, len: 32, play: function (s, t, d, sd) {
      var l = L[s]; if (l != null) tone(d, t, sd * 1.7, mtof(deg(60, PENT_MAJ, l)), 'square', 0.03, 0.01);
      if (s % 8 === 0) tone(d, t, sd * 3.5, mtof(B[s >> 3]), 'triangle', 0.09, 0.01);
      if (s % 8 === 4) tone(d, t, sd * 3, mtof(B[s >> 3] + 7), 'triangle', 0.05, 0.01);
      var ch = [[48, 52, 55], [43, 47, 50], [45, 48, 52], [43, 47, 50]][s >> 3];
      tone(d, t, sd * 1.4, mtof(ch[[0, 1, 2, 1, 0, 1, 2, 1][s % 8]] + 12), 'triangle', 0.035, 0.008);
      if (s % 4 === 2) hit(d, t, 0.03, 0.012, 7000);
    } };
    TRACKS.title = TRACKS.nursery;

    // ngahere: slow, airy, minor pentatonic with soft pads
    var NL = [7, _, _, 5, _, 3, _, _, 5, _, _, _, 3, _, 0, _, 7, _, _, 9, _, 7, _, _, 5, _, 3, _, _, _, _, _,
              3, _, _, 5, _, 7, _, _, 9, _, 7, _, _, 5, _, _, 7, _, _, 5, _, 3, _, _, 0, _, _, _, _, _, _, _];
    var CH = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]];
    TRACKS.ngahere = { dur: 60 / 72 / 2, len: 64, play: function (s, t, d, sd) {
      if (s % 16 === 0) pad(d, t, sd * 16, CH[s >> 4], 0.022);
      var l = NL[s]; if (l != null) { tone(d, t, sd * 3.5, mtof(deg(57, PENT_MIN, l)), 'triangle', 0.06, 0.02); tone(d, t + sd * 3, sd * 3, mtof(deg(57, PENT_MIN, l)), 'sine', 0.018, 0.02); }
      if (s % 16 === 0) tone(d, t, sd * 8, mtof(CH[s >> 4][0] - 12), 'sine', 0.09, 0.05);
    } };

    // battle: driving, D minor
    var BB = [38, 38, 50, 38, 38, 41, 50, 38];
    var BL = [_, _, 7, _, 5, _, 3, _, _, _, 7, _, 8, _, 7, _, _, _, 5, _, 3, _, 2, _, 3, _, 5, _, _, _, _, _];
    TRACKS.battle = { dur: 60 / 132 / 2, len: 32, play: function (s, t, d, sd) {
      tone(d, t, sd * 0.9, mtof(BB[s % 8] + ((s >> 3) % 4 === 2 ? -2 : 0)), 'square', 0.045, 0.005);
      if (s % 4 === 0) kick(d, t, 0.24);
      if (s % 2 === 1) hit(d, t, 0.04, 0.02, 6500);
      if (s % 8 === 4) hit(d, t, 0.09, 0.05, 1800);
      var l = BL[s]; if (l != null) tone(d, t, sd * 1.2, mtof(deg(74, MINOR, l)), 'square', 0.028, 0.005);
    } };

    // boss: faster and darker, E minor, with a restless riff
    var XB = [40, 40, 52, 40, 40, 52, 41, 40, 40, 40, 52, 40, 43, 52, 41, 40];
    var XL = [76, _, 75, 76, _, 79, _, 75, 74, _, 72, _, 71, _, _, _, 76, _, 75, 76, _, 79, _, 83, 82, _, 79, _, 76, _, _, _];
    TRACKS.boss = { dur: 60 / 152 / 2, len: 32, play: function (s, t, d, sd) {
      tone(d, t, sd * 0.85, mtof(XB[s % 16]), 'sawtooth', 0.04, 0.004);
      if (s % 4 === 0 || s % 16 === 10) kick(d, t, 0.3);
      if (s % 8 === 4) hit(d, t, 0.12, 0.07, 1500);
      if (s % 2 === 1) hit(d, t, 0.03, 0.02, 7500);
      var l = XL[s]; if (l != null) tone(d, t, sd * 1.4, mtof(l), 'square', 0.03, 0.004);
    } };

    // ending: warm and hopeful, C major arpeggios over pads
    var EC = [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]];
    TRACKS.ending = { dur: 60 / 84 / 2, len: 32, play: function (s, t, d, sd) {
      var c = EC[s >> 3], i = s % 8, arp = [0, 1, 2, 3, 2, 1, 2, 1][i];
      var n = arp === 3 ? c[0] + 24 : c[arp] + 12;
      tone(d, t, sd * 2.2, mtof(n + 12), 'triangle', 0.06, 0.01);
      if (i === 0) { pad(d, t, sd * 8, c, 0.03); tone(d, t, sd * 8, mtof(c[0] - 12), 'sine', 0.09, 0.03); }
      if (s === 24) tone(d, t, sd * 6, mtof(88), 'sine', 0.03, 0.05);
    } };
  })();

  // ---- scheduler ----
  function tick() {
    if (!ctx || !track) return;
    while (nextT < ctx.currentTime + 0.25) {
      track.play(step % track.len, nextT, trackGain, track.dur);
      nextT += track.dur; step++;
    }
  }
  function startTrack(name) {
    var tr = TRACKS[name]; if (!tr) return;
    var now = ctx.currentTime;
    if (trackGain) { var old = trackGain; old.gain.cancelScheduledValues(now); old.gain.setValueAtTime(old.gain.value, now); old.gain.linearRampToValueAtTime(0.0001, now + 0.7); setTimeout(function () { try { old.disconnect(); } catch (e) {} }, 1200); }
    trackGain = ctx.createGain(); trackGain.gain.setValueAtTime(0.0001, now); trackGain.gain.linearRampToValueAtTime(1, now + 0.6); trackGain.connect(bus);
    track = tr; step = 0; nextT = now + 0.12;
  }

  // ---- ambience ----
  function pan(node, p) {
    if (ctx.createStereoPanner) { var sp = ctx.createStereoPanner(); sp.pan.value = p; node.connect(sp); return sp; }
    return node;
  }
  function chirp(kind) {
    var t = ctx.currentTime + 0.05, g = ctx.createGain(), out = pan(g, Math.random() * 1.6 - 0.8);
    g.gain.value = 1; out.connect(ambBus);
    if (kind === 'tui') {            // a gurgle of bubbly notes
      var n = 4 + Math.floor(Math.random() * 3), f0 = 700 + Math.random() * 500;
      for (var i = 0; i < n; i++) {
        var o = ctx.createOscillator(), e = ctx.createGain(), tt = t + i * 0.085;
        o.type = 'sine'; o.frequency.setValueAtTime(f0 * (1 + (i % 2) * 0.6 + Math.random() * 0.2), tt); o.frequency.exponentialRampToValueAtTime(f0 * (0.6 + Math.random() * 0.8), tt + 0.07);
        e.gain.setValueAtTime(0.0001, tt); e.gain.linearRampToValueAtTime(0.05, tt + 0.01); e.gain.exponentialRampToValueAtTime(0.0001, tt + 0.08);
        o.connect(e); e.connect(g); o.start(tt); o.stop(tt + 0.1);
      }
    } else if (kind === 'coo') {     // a pigeon-ish low coo
      var oc = ctx.createOscillator(), ec = ctx.createGain();
      oc.type = 'sine'; oc.frequency.setValueAtTime(330, t); oc.frequency.linearRampToValueAtTime(260, t + 0.45);
      ec.gain.setValueAtTime(0.0001, t); ec.gain.linearRampToValueAtTime(0.05, t + 0.08); ec.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      oc.connect(ec); ec.connect(g); oc.start(t); oc.stop(t + 0.6);
    } else {                         // fantail-style pips
      var m = 2 + Math.floor(Math.random() * 4), fp = 2400 + Math.random() * 1400;
      for (var j = 0; j < m; j++) {
        var op = ctx.createOscillator(), ep = ctx.createGain(), tp = t + j * 0.11;
        op.type = 'sine'; op.frequency.setValueAtTime(fp * (1 + (j % 2) * 0.18), tp); op.frequency.exponentialRampToValueAtTime(fp * 1.25, tp + 0.05);
        ep.gain.setValueAtTime(0.0001, tp); ep.gain.linearRampToValueAtTime(0.035, tp + 0.008); ep.gain.exponentialRampToValueAtTime(0.0001, tp + 0.06);
        op.connect(ep); ep.connect(g); op.start(tp); op.stop(tp + 0.08);
      }
    }
  }
  function chirpLoop() {
    clearTimeout(chirpTimer);
    if (!running) return;
    var s = cur, range = s === 'ngahere' ? [1400, 4800] : (s === 'nursery' || s === 'title' ? [4500, 11000] : null);
    if (!range) { chirpTimer = setTimeout(chirpLoop, 3000); return; }
    chirpTimer = setTimeout(function () {
      if (!running) return;
      if (ctx.state === 'running') { var r = Math.random(); chirp(r < 0.45 ? 'pip' : (r < 0.8 ? 'tui' : (s === 'ngahere' ? 'coo' : 'pip'))); }
      chirpLoop();
    }, range[0] + Math.random() * (range[1] - range[0]));
  }
  function setAmbience(scene) {
    if (!amb) return;
    var now = ctx.currentTime, f = { ngahere: [0.05, 0.03], nursery: [0.0, 0.025], title: [0.0, 0.02] }[scene] || [0, 0];
    amb.streamG.gain.cancelScheduledValues(now); amb.streamG.gain.linearRampToValueAtTime(f[0], now + 1.5);
    amb.windG.gain.cancelScheduledValues(now); amb.windG.gain.linearRampToValueAtTime(f[1], now + 1.5);
  }

  function setup() {
    if (bus) return;
    ctx = A.ctx;
    bus = ctx.createGain(); bus.gain.value = 0.9; bus.connect(ctx.destination);
    ambBus = ctx.createGain(); ambBus.gain.value = 0.9; ambBus.connect(ctx.destination);
    var len = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0); for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    function loopNoise(type, freq, q) {
      var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(ambBus); s.start(); return g;
    }
    amb = { streamG: loopNoise('bandpass', 900, 0.6), windG: loopNoise('lowpass', 380, 0.4) };
    // slow wind swell
    setInterval(function () { if (amb && running && (cur === 'ngahere' || cur === 'nursery' || cur === 'title')) { var base = cur === 'ngahere' ? 0.03 : 0.022, now = ctx.currentTime; amb.windG.gain.linearRampToValueAtTime(base * (0.6 + Math.random() * 0.9), now + 3); } }, 3500);
  }

  function apply() {
    if (!running || !ctx) return;
    if (cur !== want) {
      cur = want;
      var m = (cur === 'title') ? 'nursery' : cur;
      startTrack(m); setAmbience(cur); chirpLoop();
    }
  }
  A.scene = function (name) { want = (name === 'plot' || name === 'awa' || name === 'wet') ? 'ngahere' : (name === 'shade' ? 'nursery' : name); apply(); };   // the plot sounds like the ngahere, the shade house like the nursery
  function start() {
    setup(); running = true; cur = null;
    if (ctx.state === 'suspended') ctx.resume();
    clearInterval(timer); timer = setInterval(tick, 40); apply();
  }
  function stop() {
    running = false; clearInterval(timer); clearTimeout(chirpTimer); track = null; cur = null;
    if (trackGain) { try { trackGain.disconnect(); } catch (e) {} trackGain = null; }
    if (amb) { amb.streamG.gain.value = 0; amb.windG.gain.value = 0; }
  }
  // test helper: render a track offline and report peak / rms so levels can be checked without listening
  A._render = function (name, seconds) {
    var sr = 22050, off = new OfflineAudioContext(2, sr * seconds, sr), keep = [ctx, bus, ambBus, noiseBuf];
    ctx = off; bus = off.createGain(); bus.gain.value = 0.9; bus.connect(off.destination);
    noiseBuf = off.createBuffer(1, sr * 2, sr); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    var tr = TRACKS[name], g = off.createGain(), st = 0, t = 0; g.connect(bus);
    while (t < seconds) { tr.play(st % tr.len, t, g, tr.dur); t += tr.dur; st++; }
    return off.startRendering().then(function (buf) {
      var a = buf.getChannelData(0), peak = 0, sum = 0, quiet = 0, win = Math.floor(sr / 10), cnt = 0, acc = 0;
      for (var k = 0; k < a.length; k++) { var v = Math.abs(a[k]); if (v > peak) peak = v; sum += v * v; acc += v * v; if (++cnt === win) { if (Math.sqrt(acc / win) < 0.002) quiet++; acc = 0; cnt = 0; } }
      ctx = keep[0]; bus = keep[1]; ambBus = keep[2]; noiseBuf = keep[3];
      return { track: name, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / a.length).toFixed(3), silentTenths: quiet, total: Math.floor(a.length / win) };
    });
  };
  var baseToggle = A.toggle;
  A.toggle = function () { var on = baseToggle(); if (on && A.ctx) start(); else stop(); return on; };
  // pause the music while the tab is hidden
  document.addEventListener('visibilitychange', function () {
    if (!ctx || !running) return;
    if (document.hidden) ctx.suspend(); else { ctx.resume(); nextT = ctx.currentTime + 0.1; }
  });
})(window.NQ);
