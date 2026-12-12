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
    e.querySelector('.b-sub').textContent = b.def.kind === 'boss'
      ? (b.id === 'stoat_queen' ? 'Pack ' : 'Swarm ') + b.rats + '   Traps ' + b.traps + '/3' + (b.fenced ? '   Fence up' : '') + '\nNext: ' + INTENT_SHORT_FOR()[b.intent]
      : (b.def.kind === 'weed' ? 'Weed' : 'Pest');
    var p = $('b-player'); p.hidden = false;
    p.querySelector('.b-name').textContent = S.name;
    if (b.def.kind === 'boss') {
      p.querySelector('.b-bar i').style.width = Math.max(0, b.php / b.pmax * 100) + '%';
      p.querySelector('.b-sub').textContent = 'Cuppas left: ' + b.cuppas;
    } else {
      p.querySelector('.b-bar i').style.width = Math.max(0, S.energy / S.maxEnergy * 100) + '%';
      var act = Object.keys(b.boosts).map(function (k) { return N.BOOSTS[k].label.toLowerCase(); });
      p.querySelector('.b-sub').textContent = (S.energy <= 0.01 ? 'Energy: exhausted!' : 'Energy: ' + (Math.round(S.energy * 10) / 10) + '/' + S.maxEnergy) + (act.length ? '\nActive: ' + act.join(', ') : '');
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
      $('b-msg').textContent = b.def.kind === 'boss' ? TH().intent[b.intent] + '\nWhat will you do?' : (S.energy <= 0.01 ? 'You are exhausted. Your actions may fumble. What will you do?' : 'What will you use?');
      b.def.menu.forEach(function (id) {
        var a = N.ACTIONS[id], owned = a.tool ? S.tools[id] : true;
        var label = (b.def.labels && b.def.labels[id]) || a.label;
        var btn = N.h('button', 'row'); var ico = N.h('div', 'ico');
        if (a.icon) ico.appendChild(N.ui.imgEl(a.icon, 1));
        btn.appendChild(ico);
        var t = N.h('div', 'txt', label), off = false;
        if (b.def.kind === 'boss') {
          var Th = TH(), hint = { trap: 'Set one (' + b.traps + '/3 down)', barrage: b.traps >= 2 ? Th.hints.barrage.replace('%n', b.traps) : 'Needs 2 traps set', fence: b.fenced ? 'Already up' : Th.hints.fence,
            spray_bottle: Th.hints.spray, boot: b.rats > 0 ? Th.hints.boot : Th.hints.bootNone, cuppa: b.cuppas + ' left, heals 8' }[id];
          if (hint) t.appendChild(N.h('small', null, hint));
          off = (id === 'barrage' && b.traps < 2) || (id === 'boot' && b.rats < 1) || (id === 'fence' && b.fenced) || (id === 'cuppa' && b.cuppas < 1);
          if (off) btn.style.opacity = '.55';
        }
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
        var nb = (S.boosts.whetstone || 0) + (S.boosts.gloves || 0) + (S.boosts.sweet || 0);
        if (nb > 0) {
          var bt = N.h('button', 'row'); bt.appendChild(N.h('div', 'ico')); var btt = N.h('div', 'txt', 'Use a boost'); btt.appendChild(N.h('small', null, nb + ' in your pouch')); bt.appendChild(btt);
          bt.onclick = function () { resolve('boost'); }; menu.appendChild(bt);
        }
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
    if (b.boosts.sweet) { cost = 0; delete b.boosts.sweet; }        // barley sugar: this one is free
    var steady = !!b.boosts.gloves; delete b.boosts.gloves;           // grippy gloves: no fumbles this action
    N.spend(cost); N.passTime(4); setBars();
    var label = (d.labels && d.labels[a]) || N.ACTIONS[a].label;
    if (exhausted && !steady && entry && Math.random() < 0.5) {
      b.wrong = 0; N.audio.play('bad');
      await msg('You are too tired and fumble it. Knock off work soon!');
      return;
    }
    if (entry && entry.fail && !steady && Math.random() < entry.fail) {
      b.wrong = 0; N.audio.play('bad'); floatText('Missed', 'enemy', '#ffd23a');
      await msg(entry.failMsg || 'You fumble it and miss.');
      return;
    }
    if (entry && entry.spread) {
      var copied = b.spread < 2;   // a new copy only appears up to twice
      b.spread = Math.min(2, b.spread + 1); b.wrong = 0; b.fx.wobble = 500; N.audio.play('bad');
      floatText('It spread!', 'enemy', '#ffd23a');
      if (copied) { var more = Math.max(1, Math.round(b.def.hp * 0.5)); b.hp += more; b.max += more; setBars(); floatText('+' + more + ' health', 'enemy', '#ff6a5a'); }   // each copy has to be beaten too, so its health bar grows
      await msg(entry.spread + (copied ? ' Now there is more of it to clear.' : ''));
    } else if (entry && entry.dmg) {
      var u = b.uses[a] || 0; b.uses[a] = u + 1; b.wrong = 0;
      var text = Array.isArray(entry.msg) ? entry.msg[Math.min(u, entry.msg.length - 1)] : entry.msg;
      var dmg = entry.dmg + (b.boosts.whetstone ? 1 : 0); if (b.boosts.whetstone) { delete b.boosts.whetstone; text += ' The whetstone edge bites deeper!'; }
      b.hp = Math.max(0, b.hp - dmg); setBars();
      if (d.kind === 'pest' && (a === 'trap' || a === 'fence')) {   // pest control, not a weapon: the item goes down on the field
        b.props.push(a); b.fx.wobble = 350; N.audio.play(b.hp <= 0 ? 'good' : 'tap');
        floatText(b.hp <= 0 ? (a === 'trap' ? 'Caught!' : 'Fenced out!') : (a === 'trap' ? 'Trap set' : 'Fence up'), 'enemy', '#bfe8a0');
      } else { hit(); floatText('-' + dmg, 'enemy'); }
      await msg(text);
    } else {
      b.wrong++; N.audio.play('bad');
      var wm = d.wrong && d.wrong[a];
      await msg(wm || (label + ' does nothing useful on the ' + d.name.toLowerCase() + '.'));
      if (b.wrong >= 3) { b.wrong = 0; await msg('Tip: ' + d.tip); }
    }
  }

  async function useBoost() {
    var S = N.S, items = Object.keys(N.BOOSTS).filter(function (k) { return (S.boosts[k] || 0) > 0; }).map(function (k) {
      return { value: k, label: N.BOOSTS[k].label + ' x' + S.boosts[k], sub: b.boosts[k] ? 'Already active' : N.BOOSTS[k].sub, icon: N.BOOSTS[k].icon, iconScale: 2, disabled: !!b.boosts[k] };
    });
    var pick = await N.ui.choose('Battle boosts', 'Use one before your next action.', items);
    if (!pick) return;
    S.boosts[pick]--; b.boosts[pick] = true; N.audio.play('good'); setBars();
    await msg(N.BOOSTS[pick].used);
  }
  // loot: most won fights drop something. Weeds lean towards fertiliser and speed grow, pests towards snacks.
  function rollLoot(d) {
    var S = N.S, first = (S.stats.weeds + S.stats.pests) === 0 && !S.hints.firstLoot;
    var chance = 0.55 + (d.hp >= 3 ? 0.15 : 0) + (d.kind === 'weed' && d.zone === 'ngahere' ? 0.05 : 0);
    if (!first && Math.random() > chance) return null;
    var table = d.kind === 'weed' ? [['fert', 28], ['speed', 17], ['snack', 20], ['whetstone', 12], ['gloves', 12], ['sweet', 11]]
                                  : [['snack', 32], ['whetstone', 15], ['gloves', 15], ['sweet', 14], ['fert', 12], ['speed', 12]];
    var kind;
    if (first) { kind = 'whetstone'; S.hints.firstLoot = true; }
    else { var tot = table.reduce(function (a, t) { return a + t[1]; }, 0), r = Math.random() * tot; kind = table[table.length - 1][0]; for (var i = 0; i < table.length; i++) { r -= table[i][1]; if (r <= 0) { kind = table[i][0]; break; } } }
    var weed = d.kind === 'weed', text;
    if (kind === 'snack') { S.snacks = Math.min(9, S.snacks + 1); text = weed ? 'You find a snack someone dropped under it. (+1 snack)' : 'It was sitting on a squashed muesli bar. Still wrapped. (+1 snack)'; }
    else if (kind === 'fert') { S.fert = Math.min(9, S.fert + 1); text = 'A bag of fertiliser was buried in the roots. (+1 fertiliser)'; }
    else if (kind === 'speed') { S.speed = Math.min(9, S.speed + 1); text = 'A bottle of speed grow rolls out of the mess. (+1 speed grow)'; }
    else { S.boosts[kind] = Math.min(5, (S.boosts[kind] || 0) + 1); text = { whetstone: 'You find a handy pocket whetstone.', gloves: 'You find a pair of grippy gloves.', sweet: 'You find a forgotten lolly in your pocket.' }[kind] + ' (Boost: ' + N.BOOSTS[kind].sub.toLowerCase().replace(/\.$/, '') + ')'; }
    N.audio.play('seed'); N.ui.hud();
    return (first ? 'Battles can drop loot! Boosts are used from the battle menu. ' : 'Loot! ') + text;
  }
  var SNACKS = ['You crunch into an apple. Good fuel.', 'You unwrap a muesli bar and wolf it down. Crumbs everywhere.', 'You peel a mandarin. The smell alone helps.', 'You eat a handful of scroggin, picking out the good bits.', 'You take a big bite of a cheese scone. Where did that come from?'];
  async function eatSnack() {
    var S = N.S;
    if (S.snacks <= 0) { await msg('You pat your pockets. No snacks left today. Lunch at the shed is the next best thing.'); return; }
    S.snacks--; S.energy = Math.min(S.maxEnergy, S.energy + 2); if (S.energy > 0.06) S.faint = false;
    N.audio.play('good'); setBars(); N.ui.hud();
    await msg(N.pick(SNACKS) + ' (+2 energy)');
  }
  // ---------- the bosses: they telegraph, you answer. The Rat King and the Stoat Queen share the rules and differ in words and one rule (stoats slip through fences) ----------
  var THEMES = {
    rat_king: {
      who: 'The Rat King', minion: 'rat', minions: 'rats', sprite: 'pests/rat_small', slips: false, dmgs: [10, 13], projectile: 'cheese',
      intent: { summon: 'The Rat King is squeaking for reinforcements...', charge: 'The swarm is gathering to charge you!', cannon: 'The Rat King is loading the cheese cannon!' },
      short: { summon: 'Summon rats', charge: 'Swarm charge', cannon: 'Cheese cannon (4)' },
      hints: { barrage: 'Spring %n traps at his feet', fence: 'Blocks his next attack', spray: 'Scatters 3 rats, chips him', boot: 'Kick a rat back at him', bootNone: 'No rats close' },
      trapMore: 'That is enough to spring together, but charging rats will set them off first.',
      barrage: 'The Rat King yelps, hops about holding his sore toes, and the swarm scatters a little.',
      fence: 'You drag a fence panel across the front. It will stop his next attack.',
      spray: function (gone) { return 'Spray It! ' + (gone ? gone + ' rat' + (gone > 1 ? 's' : '') + ' scatter into the ferns and the Rat King loses a little swagger.' : 'There are no rats to scatter, but the Rat King gets a faceful.'); },
      bootNone: 'There are no rats close enough to boot.', bootMiss: 'You swing, miss, and the rat scampers off to rejoin the swarm. Wow.', bootHit: 'You boot a rat straight back at the Rat King. Bonk! He looks betrayed.',
      summonFull: 'The clearing is already packed with rats. He squeaks at them anyway.', summon: function (n) { return 'The Rat King squeaks and ' + n + ' more rats pour out of the ferns!'; },
      chargeNone: 'The Rat King squeaks the charge order at an empty clearing. Awkward.', chargeBlocked: 'The swarm slams into your fence and bounces off! The fence is spent.',
      shotBlocked: 'The cheese bounces off your fence panel. Smug moment. The fence is spent.', shotHit: 'CHEESE CANNON! It bounces off your hat and your pride. (-4)',
      regroup: 'You wobble. Time to regroup. You sip tea in the shed, then march back out. The swarm scatters.',
      win: ['The Rat King tumbles into the ferns. His crown rolls away. He gives a very small, very dignified squeak.', '"Fine. The ngahere is yours." He limps off, bandaged tail stub held high.']
    },
    stoat_queen: {
      who: 'The Stoat Queen', minion: 'stoat', minions: 'stoats', sprite: 'pests/stoat_small', slips: true, dmgs: [11, 14], projectile: 'egg',
      intent: { summon: 'The Stoat Queen is hissing for her pack...', charge: 'The pack is crouching to pounce on you!', cannon: 'The Stoat Queen is winding up a bird-killing shriek!' },
      short: { summon: 'Call the pack', charge: 'Pack pounce', cannon: 'Screech (4)' },
      hints: { barrage: 'Spring %n traps at her feet', fence: 'Stops her screech (not stoats)', spray: 'Scatters 3 stoats, chips her', boot: 'Shoo a stoat back at her', bootNone: 'No stoats close' },
      trapMore: 'That is enough to spring together, but a pouncing pack will set them off first.',
      barrage: 'The Stoat Queen shrieks, hops about holding a sore paw, and the pack scatters a little.',
      fence: 'You drag a fence panel across the front. It will stop her screech, but stoats slip through a fence like water.',
      spray: function (gone) { return 'Spray It! ' + (gone ? gone + ' stoat' + (gone > 1 ? 's' : '') + ' bolt into the reeds and the Stoat Queen loses a little menace.' : 'There are no stoats to scatter, but the Stoat Queen gets a faceful.'); },
      bootNone: 'There are no stoats close enough to shoo.', bootMiss: 'You swing, miss, and the stoat twists away and rejoins the pack. Slippery.', bootHit: 'You shoo a stoat straight back at the Stoat Queen. Bonk! She looks furious.',
      summonFull: 'The reeds are already full of stoats. She hisses at them anyway.', summon: function (n) { return 'The Stoat Queen hisses and ' + n + ' more stoats pour out of the reeds!'; },
      chargeNone: 'The Stoat Queen hisses the pounce order at an empty bank. Awkward.', chargeBlocked: '',
      shotBlocked: 'Her screech slams into your fence panel and dies. The fence is spent.', shotHit: 'SCREECH! It rings in your ears and rattles your hat. (-4)',
      regroup: 'You wobble. Time to regroup. You sip tea on the bank, then march back out. The pack melts into the reeds.',
      win: ['The Stoat Queen slumps in the reeds. Her crown of twigs slides off. She gives one furious, very tired hiss.', '"Keep your swamp, two legs." She slinks off into the willows, and the birds start to sing.']
    }
  };
  function TH() { return THEMES[b.id] || THEMES.rat_king; }
  var INTENT_SHORT_FOR = function () { return TH().short; };
  function intentFor(turn) { var seq = b.hp <= b.max / 2 ? ['summon', 'charge', 'charge', 'cannon'] : ['summon', 'charge', 'cannon', 'charge']; return seq[turn % seq.length]; }

  // returns true if the action used up your turn
  async function resolveBoss(a) {
    var T = TH();
    if (a === 'trap') {
      if (b.traps >= 3) { await msg('Three traps are already down. Time to use them!'); return false; }
      b.traps++; N.audio.play('good'); setBars();
      await msg('You set trap number ' + b.traps + ' of 3. ' + (b.traps >= 2 ? T.trapMore : 'One more and you can spring them together.'));
    } else if (a === 'barrage') {
      if (b.traps < 2) { await msg('You need at least two traps set to spring them together.'); return false; }
      var n = b.traps, dmg = n >= 3 ? T.dmgs[1] : T.dmgs[0];
      b.anim = { type: 'barrage', t: 0, dur: 0.8, n: n }; await N.sleep(820);
      b.traps = 0; b.hp = Math.max(0, b.hp - dmg); b.fx.wobble = 700; N.audio.play('hit'); floatText('Yelp!', 'enemy', '#ffd23a'); setBars();
      await msg('SNAP SNAP' + (n >= 3 ? ' SNAP' : '') + '! You spring the traps all at once. ' + T.barrage);
    } else if (a === 'fence') {
      if (b.fenced) { await msg('The fence panel is already up.'); return false; }
      b.fenced = true; setBars(); await msg(T.fence);
    } else if (a === 'spray_bottle') {
      var gone = Math.min(3, b.rats); b.rats -= gone; b.hp = Math.max(0, b.hp - 1); hit(); floatText('-1', 'enemy'); setBars();
      await msg(T.spray(gone));
    } else if (a === 'boot') {
      if (b.rats < 1) { await msg(T.bootNone); return false; }
      if (Math.random() < 0.35) { N.audio.play('bad'); await msg(T.bootMiss); }
      else { b.rats--; b.hp = Math.max(0, b.hp - 2); hit(); floatText('-2', 'enemy'); setBars(); await msg(T.bootHit); }
    } else if (a === 'cuppa') {
      if (b.cuppas < 1) { await msg('The thermos is empty. Tragic.'); return false; }
      b.cuppas--; b.php = Math.min(b.pmax, b.php + 8); setBars(); N.audio.play('good'); await msg('You take a quick cuppa. Tea fixes most things. (+8 health)');
    }
    return true;
  }
  async function kingAct() {
    if (b.hp <= 0) return;
    var it = b.intent, T = TH(), half = b.hp <= b.max / 2;
    if (it === 'summon') {
      var n = Math.min(6 - b.rats, half ? 4 : 3);
      b.fx.wobble = 400; N.audio.play('bad');
      if (n <= 0) await msg(T.summonFull);
      else { b.rats += n; setBars(); await N.sleep(350); await msg(T.summon(n)); }
    } else if (it === 'charge') {
      if (b.rats === 0) await msg(T.chargeNone);
      else if (b.fenced && !T.slips) {
        b.anim = { type: 'charge', t: 0, dur: 1.1, n: b.rats, caught: 0, blocked: true }; await N.sleep(1150);
        b.fenced = false; setBars(); N.audio.play('good'); await msg(T.chargeBlocked);
      } else {
        var caught = Math.min(b.traps, b.rats);
        b.anim = { type: 'charge', t: 0, dur: 1.1, n: b.rats, caught: caught, blocked: false }; await N.sleep(1150);
        b.rats -= caught; b.traps -= caught; var dmg = b.rats; b.php = Math.max(0, b.php - dmg);
        if (dmg) { b.fx.playerHit = 450; N.audio.play('bad'); floatText('-' + dmg, 'player', '#ff6a5a'); } else N.audio.play('good');
        setBars();
        var lines = [];
        if (caught) lines.push('Your traps snap shut on ' + caught + ' ' + (caught > 1 ? T.minions : T.minion) + '!');
        lines.push(dmg ? dmg + ' ' + (dmg > 1 ? T.minions : T.minion) + (dmg > 1 ? ' get' : ' gets') + ' through and ' + (T.slips ? 'bite' : 'nibble') + ' you. (-' + dmg + ')' : 'Nothing gets through!');
        await msg(lines.join(' '));
      }
    } else if (it === 'cannon') {
      var blocked = b.fenced;
      b.anim = { type: 'cannon', t: 0, dur: 0.7, blocked: blocked }; await N.sleep(750);
      if (blocked) { b.fenced = false; setBars(); N.audio.play('good'); await msg(T.shotBlocked); }
      else { b.php = Math.max(0, b.php - 4); b.fx.playerHit = 450; N.audio.play('bad'); floatText('-4', 'player', '#ff6a5a'); setBars(); await msg(T.shotHit); }
    }
    b.turn++; b.intent = intentFor(b.turn);
    if (b.php <= 0) {
      await msg(T.regroup);
      b.php = b.pmax; b.traps = 0; b.fenced = false; b.rats = 0; b.cuppas = Math.max(b.cuppas, 1);
    }
    setBars();
  }

  // Run a whole battle. ctx = { bg: tile sprite key }. Resolves { result: 'win'|'flee'|'faint', spread: n }
  N.startBattle = async function (id, ctx) {
    var S = N.S, d = N.ENEMIES[id];
    b = { id: id, def: d, hp: d.hp, max: d.hp, uses: {}, spread: 0, wrong: 0, bg: (ctx && ctx.bg) || 'tiles/forest_floor',
      boosts: {}, props: [], traps: 0, rats: 0, fenced: false, turn: 0, intent: 'summon', anim: null, php: 20, pmax: 20, cuppas: 2, t: 0,
      fx: { shake: 0, flash: 0, wobble: 0, playerHit: 0, dead: 0 }, floats: [] };
    S.seen[id] = true; b.host = ctx && ctx.host; b.hostKey = ctx && ctx.hostKey; N.audio.scene(d.kind === 'boss' ? 'boss' : 'battle');
    $('battle').hidden = false; $('hud').hidden = true; setBars();
    N.ui.blocking++;
    var out = { result: 'win', spread: 0 };
    await msg((ctx && ctx.intro) || d.intro);
    if (d.dayJokes) { var jn = S.jokeN['e_' + id] || 0; if (jn < d.dayJokes.length) { S.jokeN['e_' + id] = jn + 1; await msg(d.dayJokes[jn]); } }
    for (;;) {
      var a = await chooseAction();
      if (a === 'flee') { N.spend(0.5); N.passTime(2); await msg('You back away from the ' + d.name.toLowerCase() + '.'); out.result = 'flee'; break; }
      if (a === 'snack') { await eatSnack(); continue; }
      if (a === 'boost') { await useBoost(); continue; }
      var spent = true;
      if (d.kind === 'boss') spent = await resolveBoss(a); else await resolveSimple(a);
      if (b.hp <= 0) {
        b.fx.dead = 1; N.audio.play('win');
        if (d.kind === 'boss') {
          for (var wi = 0; wi < TH().win.length; wi++) await msg(TH().win[wi]);
        } else if (d.kind === 'weed') await msg('You removed the ' + d.name.toLowerCase() + '!');
        else await msg('The ' + d.name.toLowerCase() + ' is dealt with.');
        if (d.kind !== 'boss') { var loot = rollLoot(d); if (loot) await msg(loot); }
        if (!S.learned[id] && d.kind !== 'boss') { S.learned[id] = true; await msg('Field guide updated. Right tool: ' + d.tip); }
        out.spread = b.spread; var usedK = Object.keys(b.uses); out.hand = d.kind === 'weed' && usedK.length > 0 && usedK.every(function (k) { return k === 'hand' || k === 'loppers' || k === 'silky_saw' || k === 'pole_snips'; }); out.uses = d.kind === 'weed' ? Object.assign({}, b.uses) : null;   // beaten with hand tools only (counts towards the spray ticket)
        break;
      }
      if (d.kind !== 'boss' && S.faint) {
        N.audio.play('bad');
        await msg('You are completely out of energy. Your knees give way and everything goes fuzzy...');
        out.result = 'faint'; break;
      }
      if (d.kind === 'boss' && spent) await kingAct();
    }
    $('battle').hidden = true; $('hud').hidden = false; $('b-menu').textContent = ''; if (out.result !== 'win' || d.kind !== 'boss') N.audio.scene(N.S.map);
    N.ui.blocking--; b = null; tapResolve = null;
    return out;
  };

  // ---- drawing (called from the main loop with the logical canvas size) ----
  N.drawBattle = function (g, LW, LH, Z, dt, time) {
    if (!b) return;
    b.t += dt;
    var dpr = window.devicePixelRatio || 1;
    var pr = $('b-panel').getBoundingClientRect(), hr = $('b-hud').getBoundingClientRect();
    var land = pr.left > window.innerWidth * 0.3;                       // panel sits at the side on wide, short screens
    var arenaW = land ? Math.max(120, pr.left * dpr / Z - 4) : LW;
    var arenaH = land ? LH : Math.max(120, pr.top * dpr / Z - 4);
    // floor
    var bg = N.IMG[b.bg], ts = 64;
    g.fillStyle = '#10190f'; g.fillRect(0, 0, LW, LH);
    for (var y = 0; y < LH; y += ts) for (var x = 0; x < LW; x += ts) g.drawImage(bg, x, y, ts, ts);
    var gr = g.createLinearGradient(0, 0, 0, LH); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)');
    g.fillStyle = gr; g.fillRect(0, 0, LW, LH);

    var host = null, swarm = !!b.def.swarm;
    var potKey = swarm ? (b.hostKey || 'seedlings/pot_sprout') : null;   // the pot the flies are hovering over
    var im = N.IMG[host || potKey || b.def.sprite], pl = N.IMG['characters/ranger/battle'];
    var hudTop = Math.max(40, (hr.bottom + 6) * dpr / Z); // keep sprites below the HUD cards
    function fit(img, maxW, maxH) { var s = 1; while ((img.width * (s + 1) <= maxW) && (img.height * (s + 1) <= maxH) && s < 4) s++; return s; }
    var es = fit(im, arenaW * 0.55, (arenaH - hudTop) * 0.5);
    var ps = fit(pl, arenaW * 0.4, (arenaH - hudTop) * 0.45);
    var enter = Math.min(1, b.t / 0.45), slide = (1 - enter) * arenaW * 0.5;
    var ex = Math.round(arenaW * 0.66 + slide), ey = Math.round(hudTop + (arenaH - hudTop) * 0.5);
    var px = Math.round(arenaW * 0.27 - slide), py = Math.round(arenaH - 8);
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
    if (b.def.kind === 'weed' && b.spread > 0 && !swarm && !host) {   // each time it spreads, another copy of the weed pops up beside it
      for (var sk = 0; sk < b.spread; sk++) {
        var sdx = (sk % 2 ? 1 : -1) * Math.round(im.width * es * 0.62), sc = 0.82, sw = Math.round(im.width * es * sc), sh = Math.round(im.height * es * sc);
        var sbob = Math.round(Math.sin(time / 380 + sk * 1.7) * 2);
        g.drawImage(im, Math.round(ex + sdx - sw / 2 + ox * 0.5), Math.round(ey - sh + 2 * es - 4 + sbob), sw, sh);
      }
    }
    var edx = ex - im.width * es / 2 + ox, edy = ey - im.height * es + 2 * es + oy + bob;
    g.drawImage(im, edx, edy, im.width * es, im.height * es);
    if (swarm) {   // the cloud of flies buzzes over the pot
      var fl = N.IMG['gen/fx_flies_2'], jt = Math.floor(time / 140);
      g.drawImage(fl, Math.round(ex + ox - fl.width * es / 2 + ((jt * 7) % 5 - 2) * es), Math.round(ey - im.height * es * 0.62 + oy - fl.height * es / 2 + ((jt * 3) % 3 - 1) * es), fl.width * es, fl.height * es);
    }
    if (host) N.fx.rustPoints(host, 3, 14).forEach(function (pt) { g.fillStyle = pt.c; g.fillRect(Math.round(edx + pt.x * es), Math.round(edy + pt.y * es), 2 * es, 2 * es); });   // red and yellow spots on the leaves
    if (f.flash > 0 && !swarm) {
      f.flash -= dt * 2.5;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, f.flash);
      g.drawImage(im, ex - im.width * es / 2 + ox, ey - im.height * es + 2 * es + oy + bob, im.width * es, im.height * es);
    }
    g.restore();
    // player (back view)
    var pox = 0; if (f.playerHit > 0) { f.playerHit -= dt * 1000; pox = Math.round(Math.sin(b.t * 80) * 4); }
    g.drawImage(pl, px - pl.width * ps / 2 + pox, py - pl.height * ps + 2 * ps, pl.width * ps, pl.height * ps);
    // traps and fences you have put down in front of an ordinary pest
    if (b.def.kind === 'pest' && b.props.length) {
      var ptr = N.IMG[b.id === 'sciarid_fly' ? 'gen/sticky' : 'gen/trap_set'], pfn = N.IMG['objects/fence'], tc = 0, fc = 0;
      b.props.forEach(function (k) {
        if (k === 'trap') { g.drawImage(ptr, Math.round(ex - 38 - tc * 36 - ptr.width / 2), Math.round(ey + 16 - ptr.height)); tc++; }
        else { g.drawImage(pfn, Math.round(ex - 56 - fc * 12 - pfn.width / 2), Math.round(ey + 16 - pfn.height)); fc++; }
      });
    }
    // boss field: visible swarm, traps, fence, projectiles
    if (b.def.kind === 'boss') {
      var rat = N.IMG[TH().sprite], tr = N.IMG['gen/trap_set'], fnc = N.IMG['objects/fence'], an = b.anim, pr = 0;
      if (an) { an.t += dt; pr = Math.min(1, an.t / an.dur); if (an.t >= an.dur + 0.1) { b.anim = null; an = null; } }
      // the swarm gathers in a staggered cluster below the king, clear of you and of each other
      // spread the swarm over the free width (clear of you), zig-zagging so rats never pile on each other
      var minRatX = px + pl.width * ps / 2 + rat.width / 2 - 4, maxRatX = Math.max(minRatX, arenaW - rat.width / 2 - 2), span = maxRatX - minRatX;
      function ratBase(i) {
        var col = i % 2, row = (i / 2) | 0;
        return { x: Math.round(minRatX + span * (col ? 0.97 : 0.06) + (row % 2 ? (col ? -span * 0.14 : span * 0.14) : 0)), y: ey + 36 + row * 21 + (col ? 11 : 0) };
      }
      var fenceX = px + 84;
      // swarm (during a charge they run at you)
      var showN = (an && an.type === 'charge') ? an.n : b.rats;
      for (var ri = 0; ri < showN; ri++) {
        var rb = ratBase(ri), rxp = rb.x, ryp = rb.y;
        if (an && an.type === 'charge') {
          if (!an.blocked && ri < an.caught && pr > 0.55) continue; // caught by a trap
          var tx = an.blocked ? fenceX + 8 : px + 40, ty = py - 6 + (ri % 3) * 5, q = an.blocked ? (pr < 0.65 ? pr / 0.65 : 1 - (pr - 0.65) * 0.9) : Math.min(1, pr * 1.15);
          rxp = rb.x + (tx - rb.x) * q; ryp = rb.y + (ty - rb.y) * q;
        }
        var hop = Math.round(Math.abs(Math.sin(time / 140 + ri * 1.7)) * 3);
        g.drawImage(rat, Math.round(rxp - rat.width / 2), Math.round(ryp - rat.height + 2 - hop));
      }
      // traps set at his feet; when sprung they snap with a burst (they are never thrown)
      for (var ti = 0; ti < (an && an.type === 'barrage' ? an.n : b.traps); ti++) {
        var tpx = Math.round(ex - 86 + ti * 38 - tr.width / 2 + 18), tpy = Math.round(ey + 14 - tr.height);
        g.drawImage(tr, tpx, tpy + (an && an.type === 'barrage' && pr > 0.4 ? 3 : 0));
        if (an && an.type === 'barrage') {
          var bx = tpx + tr.width / 2, by = tpy + tr.height / 2;
          g.strokeStyle = 'rgba(255,245,200,' + Math.max(0, 1 - pr).toFixed(2) + ')'; g.lineWidth = 2;
          for (var kk = 0; kk < 8; kk++) { var an2 = kk * Math.PI / 4 + ti; g.beginPath(); g.moveTo(bx + Math.cos(an2) * (7 + pr * 8), by + Math.sin(an2) * (7 + pr * 8)); g.lineTo(bx + Math.cos(an2) * (15 + pr * 20), by + Math.sin(an2) * (15 + pr * 20)); g.stroke(); }
        }
      }
      // fence panels
      if (b.fenced || (an && an.type === 'charge' && an.blocked) || (an && an.type === 'cannon' && an.blocked)) {
        g.drawImage(fnc, Math.round(fenceX - fnc.width / 2), Math.round(py - fnc.height + 6));
        g.drawImage(fnc, Math.round(fenceX - fnc.width / 2), Math.round(py - 26 - fnc.height + 6));
      }
      // cheese cannon
      if (an && an.type === 'cannon') {
        var cx0 = ex - 30, cy0 = ey - im.height * es * 0.55, cx1 = an.blocked ? fenceX : px, cy1 = py - 70, cq = an.blocked ? Math.min(1, pr * 1.1) : pr;
        var cx = cx0 + (cx1 - cx0) * cq, cy = cy0 + (cy1 - cy0) * cq - Math.sin(cq * Math.PI) * 30;
        if (TH().projectile === 'egg') {   // the queen's screech throws shock rings, with a stolen egg riding in the middle
          g.strokeStyle = 'rgba(255,240,200,0.9)'; g.lineWidth = 2; for (var rg = 0; rg < 3; rg++) { g.beginPath(); g.arc(cx, cy, 6 + rg * 7 + (time / 40) % 7, 0, 7); g.stroke(); }
          g.fillStyle = '#f4ecd8'; g.beginPath(); g.ellipse(cx, cy, 7, 9, 0, 0, 7); g.fill(); g.fillStyle = '#c9b88a'; g.fillRect(Math.round(cx - 2), Math.round(cy - 2), 3, 3);
        } else {
        g.fillStyle = '#2a1c24'; g.beginPath(); g.moveTo(cx - 13, cy + 9); g.lineTo(cx + 13, cy + 9); g.lineTo(cx + 9, cy - 8); g.closePath(); g.fill();
        g.fillStyle = '#ffd23a'; g.beginPath(); g.moveTo(cx - 10, cy + 7); g.lineTo(cx + 10, cy + 7); g.lineTo(cx + 7, cy - 5); g.closePath(); g.fill();
        g.fillStyle = '#c28a10'; g.fillRect(Math.round(cx - 3), Math.round(cy), 3, 3); g.fillRect(Math.round(cx + 3), Math.round(cy + 3), 3, 3);
        }
      }
      // intent marker above the king
      if (!an && b.hp > 0) { var bub = N.IMG['ui/bubble_alert']; if (b.intent !== 'summon') g.drawImage(bub, Math.round(ex + im.width * es * 0.3), Math.round(ey - im.height * es - 20 + Math.sin(time / 120) * 3)); }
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
