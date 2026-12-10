'use strict';
/* battle.js: one reusable, data-driven battle screen (weeds, pests, and the Rat King).
   The scene is drawn on the shared canvas; the text and menu are DOM. */
(function (N) {
  var $ = function (id) { return document.getElementById(id); };
  var b = null; // current battle
  var tapResolve = null;

  N.battleActive = function () { return !!b; };

  function waitTap() { return new Promise(function (r) { tapResolve = r; }); }
  function tapped() { if (tapResolve) { var r = tapResolve; tapResolve = null; N.audio.play('tap'); r(); } }
  $('b-msg').addEventListener('click', tapped);
  document.addEventListener('keydown', function (e) { if (b && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); tapped(); } });

  async function msg(text) { $('b-menu').textContent = ''; $('b-msg').textContent = text; await waitTap(); }

  function setBars() {
    var e = $('b-enemy'), S = N.S;
    e.querySelector('.b-name').textContent = b.def.name;
    e.querySelector('.b-bar i').style.width = Math.max(0, b.hp / b.max * 100) + '%';
    e.querySelector('.b-sub').textContent = b.def.kind === 'boss' ? 'Final fight. Traps set: ' + b.traps + '/3' : (b.def.kind === 'weed' ? 'Weed' : 'Pest');
    var p = $('b-player'); p.hidden = false;
    p.querySelector('.b-name').textContent = S.name;
    if (b.def.kind === 'boss') {
      p.querySelector('.b-bar i').style.width = Math.max(0, b.php / b.pmax * 100) + '%';
      p.querySelector('.b-sub').textContent = 'Cuppas left: ' + b.cuppas;
    } else {
      p.querySelector('.b-bar i').style.width = Math.max(0, S.energy / S.maxEnergy * 100) + '%';
      p.querySelector('.b-sub').textContent = S.energy <= 0.01 ? 'Energy: exhausted!' : 'Energy: ' + (Math.round(S.energy * 10) / 10) + '/' + S.maxEnergy;
    }
  }

  // The first matching entry for an action (used for cost hints and resolving)
  function entryFor(a) {
    var entries = b.def.acts && b.def.acts[a]; if (!entries) return null;
    if (!Array.isArray(entries)) return entries;
    for (var i = 0; i < entries.length; i++) { var w = entries[i].when; if (!w || (w === 'full' && b.hp === b.max)) return entries[i]; }
    return null;
  }
  function costOf(a) { var en = entryFor(a); return en && en.cost != null ? en.cost : (en ? 0.5 : 0.25); }

  // Show the action menu and wait for a pick
  function chooseAction() {
    return new Promise(function (resolve) {
      var S = N.S, menu = $('b-menu'); menu.textContent = '';
      $('b-msg').textContent = b.def.kind === 'boss' ? 'What will you do?' : (S.energy <= 0.01 ? 'You are exhausted. Your actions may fumble. What will you do?' : 'What will you use?');
      b.def.menu.forEach(function (id) {
        var a = N.ACTIONS[id], owned = a.tool ? S.tools[id] : true;
        var label = (b.def.labels && b.def.labels[id]) || a.label;
        var btn = N.h('button', 'row'); var ico = N.h('div', 'ico');
        if (a.icon) ico.appendChild(N.ui.imgEl(a.icon, 1));
        btn.appendChild(ico);
        var t = N.h('div', 'txt', label);
        if (!owned) { t.appendChild(N.h('small', null, 'Not found yet')); btn.style.opacity = '.55'; }
        else if (b.def.kind !== 'boss') t.appendChild(N.h('small', null, 'Energy ' + (Math.round(costOf(id) * 100) / 100)));
        btn.appendChild(t);
        btn.onclick = function () { if (!owned) { N.ui.toast(N.TOOL_FOUND[id]); N.audio.play('bad'); return; } resolve(id); };
        menu.appendChild(btn);
      });
      if (b.def.kind !== 'boss') {
        var sn = N.h('button', 'row'); sn.appendChild(N.h('div', 'ico')); var st = N.h('div', 'txt', 'Eat a snack'); st.appendChild(N.h('small', null, S.snacks > 0 ? 'x' + S.snacks + ' left, +2 energy' : 'None left today')); sn.appendChild(st);
        if (S.snacks <= 0) sn.style.opacity = '.55';
        sn.onclick = function () { resolve('snack'); }; menu.appendChild(sn);
        var run = N.h('button', 'row'); run.appendChild(N.h('div', 'ico')); run.appendChild(N.h('div', 'txt', 'Run away'));
        run.firstChild.nextSibling.appendChild(N.h('small', null, 'Energy 0.5'));
        run.onclick = function () { resolve('flee'); }; menu.appendChild(run);
      }
    });
  }

  function hit(ms) { b.fx.shake = ms || 320; b.fx.flash = 0.6; N.audio.play('hit'); }
  function floatText(text, side, col) { b.floats.push({ text: text, side: side, t: 0, col: col || '#fff' }); }

  // generic weed / pest resolution: best answer, in-a-pinch answers (slower, riskier, tiring), decoys
  async function resolveSimple(a) {
    var S = N.S, d = b.def, entry = entryFor(a), cost = costOf(a);
    var exhausted = S.energy <= 0.01;
    N.spend(cost); setBars();
    var label = (d.labels && d.labels[a]) || N.ACTIONS[a].label;
    if (exhausted && entry && Math.random() < 0.5) {
      b.wrong = 0; N.audio.play('bad');
      await msg('You are too tired and fumble it. Knock off work soon!');
      return;
    }
    if (entry && entry.fail && Math.random() < entry.fail) {
      b.wrong = 0; N.audio.play('bad'); floatText('Missed', 'enemy', '#ffd23a');
      await msg(entry.failMsg || 'You fumble it and miss.');
      return;
    }
    if (entry && entry.spread) {
      b.spread = Math.min(2, b.spread + 1); b.wrong = 0; b.fx.wobble = 500; N.audio.play('bad');
      floatText('It spread!', 'enemy', '#ffd23a');
      await msg(entry.spread);
    } else if (entry && entry.dmg) {
      var u = b.uses[a] || 0; b.uses[a] = u + 1; b.wrong = 0;
      var text = Array.isArray(entry.msg) ? entry.msg[Math.min(u, entry.msg.length - 1)] : entry.msg;
      b.hp = Math.max(0, b.hp - entry.dmg); hit(); setBars(); floatText('-' + entry.dmg, 'enemy');
      await msg(text);
    } else {
      b.wrong++; N.audio.play('bad');
      var wm = d.wrong && d.wrong[a];
      await msg(wm || (label + ' does nothing useful on the ' + d.name.toLowerCase() + '.'));
      if (b.wrong >= 3) { b.wrong = 0; await msg('Tip: ' + d.tip); }
    }
  }

  var SNACKS = ['You crunch into an apple. Good fuel.', 'You unwrap a muesli bar and wolf it down. Crumbs everywhere.', 'You peel a mandarin. The smell alone helps.', 'You eat a handful of scroggin, picking out the good bits.', 'You take a big bite of a cheese scone. Where did that come from?'];
  async function eatSnack() {
    var S = N.S;
    if (S.snacks <= 0) { await msg('You pat your pockets. No snacks left today. Lunch at the shed is the next best thing.'); return; }
    S.snacks--; S.energy = Math.min(S.maxEnergy, S.energy + 2); if (S.energy > 0.06) S.faint = false;
    N.audio.play('good'); setBars(); N.ui.hud();
    await msg(N.pick(SNACKS) + ' (+2 energy)');
  }
  var WIND = ['The Rat King puffs out his chest and squeaks an order...', 'The Rat King waves his bandaged tail stub. The rat swarm gathers...', 'The Rat King pulls a wedge of cheese from his cape and winds up...'];
  var ATK = ['A rat swarm charges! You take a nasty nibble.', 'CHEESE CANNON! It bounces off your hat and your pride.', 'The Rat King dive-bombs you in his cape. Ow.'];
  var BLOCK = ['The fence holds! The swarm bounces off it.', 'Your fence panel catches the cheese cannon. Smug moment.'];

  async function resolveBoss(a) {
    var S = N.S;
    if (a === 'trap') {
      b.traps++;
      if (b.traps >= 3) {
        b.traps = 0; b.hp = Math.max(0, b.hp - 10); hit(500); floatText('-10', 'enemy', '#ffd23a'); setBars();
        await msg('TRAP BARRAGE! Three traps snap shut at once and the Rat King goes flying!');
      } else { setBars(); await msg('You set trap number ' + b.traps + ' of 3. ' + (b.traps === 2 ? 'One more for a barrage!' : 'Keep going.')); }
    } else if (a === 'fence') {
      b.fenced = true; await msg('You haul up a fence panel. It will block his next attack.');
    } else if (a === 'spray_bottle') {
      b.hp = Math.max(0, b.hp - 2); hit(); floatText('-2', 'enemy'); setBars();
      await msg('Biosecurity Spray Down! The rat swarm scatters and the Rat King loses some swagger.');
    } else if (a === 'cuppa') {
      if (b.cuppas > 0) { b.cuppas--; b.php = Math.min(b.pmax, b.php + 8); setBars(); N.audio.play('good'); await msg('You take a quick cuppa. Tea fixes most things. (+8 health)'); }
      else await msg('The thermos is empty. Tragic.');
    }
  }
  async function bossTurn() {
    if (b.hp <= 0) return;
    if (!b.windup) { b.windup = true; await msg(WIND[b.turn++ % WIND.length]); return; }
    b.windup = false;
    if (b.fenced) { b.fenced = false; await msg(BLOCK[b.turn % BLOCK.length]); return; }
    b.php = Math.max(0, b.php - 3); b.fx.playerHit = 400; N.audio.play('bad'); setBars();
    await msg(ATK[b.turn++ % ATK.length]);
    if (b.php <= 0) {
      await msg('You wobble. Time to regroup. You sip tea in the shed, then march back out.');
      b.php = b.pmax; b.traps = 0; b.fenced = false; b.windup = false; b.cuppas = Math.max(b.cuppas, 1); setBars();
    }
  }

  // Run a whole battle. ctx = { bg: tile sprite key }. Resolves { result: 'win'|'flee', spread: n }
  N.startBattle = async function (id, ctx) {
    var S = N.S, d = N.ENEMIES[id];
    b = { id: id, def: d, hp: d.hp, max: d.hp, uses: {}, spread: 0, wrong: 0, bg: (ctx && ctx.bg) || 'tiles/forest_floor',
      traps: 0, fenced: false, windup: false, turn: 0, php: 20, pmax: 20, cuppas: 2, t: 0,
      fx: { shake: 0, flash: 0, wobble: 0, playerHit: 0, dead: 0 }, floats: [] };
    S.seen[id] = true;
    $('battle').hidden = false; $('hud').hidden = true; setBars();
    N.ui.blocking++;
    var out = { result: 'win', spread: 0 };
    await msg((ctx && ctx.intro) || d.intro);
    for (;;) {
      var a = await chooseAction();
      if (a === 'flee') { N.spend(0.5); await msg('You back away from the ' + d.name.toLowerCase() + '.'); out.result = 'flee'; break; }
      if (a === 'snack') { await eatSnack(); continue; }
      if (d.kind === 'boss') await resolveBoss(a); else await resolveSimple(a);
      if (b.hp <= 0) {
        b.fx.dead = 1; N.audio.play('win');
        if (d.kind === 'boss') {
          await msg('The Rat King tumbles into the ferns. His crown rolls away. He gives a very small, very dignified squeak.');
          await msg('"Fine. The ngahere is yours." He limps off, bandaged tail stub held high.');
        } else if (d.kind === 'weed') await msg('You removed the ' + d.name.toLowerCase() + '!');
        else await msg('The ' + d.name.toLowerCase() + ' is dealt with.');
        if (!S.learned[id] && d.kind !== 'boss') { S.learned[id] = true; await msg('Field guide updated. Right tool: ' + d.tip); }
        out.spread = b.spread; break;
      }
      if (d.kind === 'boss') await bossTurn();
    }
    $('battle').hidden = true; $('hud').hidden = false; $('b-menu').textContent = '';
    N.ui.blocking--; b = null; tapResolve = null;
    return out;
  };

  // ---- drawing (called from the main loop with the logical canvas size) ----
  N.drawBattle = function (g, LW, LH, Z, dt, time) {
    if (!b) return;
    b.t += dt;
    var dpr = window.devicePixelRatio || 1;
    var panelH = ($('b-panel').offsetHeight + 16) * dpr / Z;
    var arenaH = Math.max(120, LH - panelH);
    // floor
    var bg = N.IMG[b.bg], ts = 64;
    g.fillStyle = '#10190f'; g.fillRect(0, 0, LW, LH);
    for (var y = 0; y < LH; y += ts) for (var x = 0; x < LW; x += ts) g.drawImage(bg, x, y, ts, ts);
    var gr = g.createLinearGradient(0, 0, 0, LH); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = gr; g.fillRect(0, 0, LW, LH);

    var im = N.IMG[b.def.sprite], pl = N.IMG['characters/ranger/up_walk_0'];
    var hudTop = 96 * dpr / Z; // keep sprites below the HUD cards
    function fit(img, maxW, maxH) { var s = 1; while ((img.width * (s + 1) <= maxW) && (img.height * (s + 1) <= maxH) && s < 4) s++; return s; }
    var es = fit(im, LW * 0.55, (arenaH - hudTop) * 0.5);
    var ps = fit(pl, LW * 0.4, (arenaH - hudTop) * 0.45);
    var enter = Math.min(1, b.t / 0.45), slide = (1 - enter) * LW * 0.5;
    var ex = Math.round(LW * 0.66 + slide), ey = Math.round(hudTop + (arenaH - hudTop) * 0.5);
    var px = Math.round(LW * 0.27 - slide), py = Math.round(arenaH - 8);
    // platforms
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.beginPath(); g.ellipse(ex, ey + 2, im.width * es * 0.5, 10 * es, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(px, py + 2, pl.width * ps * 0.55, 9 * ps, 0, 0, 7); g.fill();
    // enemy
    var f = b.fx, ox = 0, oy = 0;
    if (f.shake > 0) { f.shake -= dt * 1000; ox = Math.round(Math.sin(b.t * 70) * 5); }
    if (f.wobble > 0) { f.wobble -= dt * 1000; ox = Math.round(Math.sin(b.t * 40) * 4); oy = -Math.round(Math.abs(Math.sin(b.t * 20)) * 6); }
    var idle = Math.round(Math.sin(time / 380) * 2);
    var alpha = f.dead ? Math.max(0, 1 - (b.t - (b.deadAt || (b.deadAt = b.t))) * 1.5) : 1;
    g.save(); g.globalAlpha = alpha;
    var bob = b.def.kind === 'boss' ? 0 : idle;
    g.drawImage(im, ex - im.width * es / 2 + ox, ey - im.height * es + 2 * es + oy + bob, im.width * es, im.height * es);
    if (f.flash > 0) {
      f.flash -= dt * 2.5;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, f.flash);
      g.drawImage(im, ex - im.width * es / 2 + ox, ey - im.height * es + 2 * es + oy + bob, im.width * es, im.height * es);
    }
    g.restore();
    // player (back view)
    var pox = 0; if (f.playerHit > 0) { f.playerHit -= dt * 1000; pox = Math.round(Math.sin(b.t * 80) * 4); }
    g.drawImage(pl, px - pl.width * ps / 2 + pox, py - pl.height * ps + 2 * ps, pl.width * ps, pl.height * ps);
    // trap markers for the boss
    if (b.def.kind === 'boss') {
      var tr = N.IMG['gen/trap_set'];
      for (var i = 0; i < b.traps; i++) g.drawImage(tr, ex - 90 + i * 40, ey + 14, tr.width, tr.height);
      if (b.windup) { g.fillStyle = '#ffd23a'; g.font = 'bold 22px monospace'; g.textAlign = 'center'; g.fillText('!', ex, ey - im.height * es - 4 + Math.sin(time / 90) * 3); }
    }
    // floating text
    g.textAlign = 'center'; g.font = 'bold 22px monospace';
    b.floats = b.floats.filter(function (fl) { return fl.t < 1.1; });
    b.floats.forEach(function (fl) {
      fl.t += dt;
      var fx = fl.side === 'enemy' ? ex : px, fy = (fl.side === 'enemy' ? ey - im.height * es * 0.7 : py - 60) - fl.t * 34;
      g.fillStyle = '#10190f'; g.fillText(fl.text, fx + 2, fy + 2); g.fillStyle = fl.col; g.fillText(fl.text, fx, fy);
    });
  };
})(window.NQ);
