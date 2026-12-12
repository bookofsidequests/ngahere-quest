'use strict';
/* ui.js: all DOM UI (dialogs, menus, field guide, pouch, HUD, ending). */
(function (N) {
  var $ = function (id) { return document.getElementById(id); };
  var ui = N.ui = { blocking: 0 };

  function h(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  N.h = h;
  // An <img> for a sprite key. scale = whole-number multiple of the native size.
  function imgEl(key, scale) {
    var i = new Image(); i.className = 'px'; i.alt = '';
    if (key.indexOf('gen/') === 0 && N.IMG[key] && N.IMG[key].toDataURL) { try { i.src = N.IMG[key].toDataURL(); } catch (e) { i.src = 'assets/seedlings/manuka.png'; } } else i.src = 'assets/' + key + '.png' + (N.VERSION ? '?v=' + N.VERSION : '');
    var im = N.IMG[key];
    if (im && scale) { var w = im.naturalWidth || im.width; i.style.width = (w * scale) + 'px'; i.style.height = 'auto'; }
    return i;
  }
  ui.imgEl = imgEl;

  // ---- toast ----
  var toastTimer = null;
  ui.toast = function (text, ms) {
    var t = $('toast'); t.textContent = text; t.hidden = false;
    // sit just under the top banner (the objective bar, or the status chips when there is none) so it never covers the action
    var ob = $('hud-obj'), orc = ob ? ob.getBoundingClientRect() : null, en = $('hud-energy'), erc = en ? en.getBoundingClientRect() : null;
    var below = Math.max(orc && orc.height > 0 ? orc.bottom : 0, erc && erc.height > 0 ? erc.bottom : 0, 60);
    t.style.top = Math.round(below + 6) + 'px';
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, ms || 2200);
  };

  // ---- dialog: resolves when the last line is dismissed ----
  ui.say = function (lines, opt) {
    lines = [].concat(lines); opt = opt || {};
    return new Promise(function (resolve) {
      var box = $('dialog'), txt = $('dialog-text'), i = 0;
      $('dialog-name').textContent = opt.name || '';
      var pic = $('dialog-pic'); pic.textContent = '';
      if (opt.pic) pic.appendChild(imgEl(opt.pic, opt.picScale || 1));
      box.hidden = false; ui.blocking++;
      function show() { txt.textContent = lines[i]; }
      function next(ev) {
        if (ev) ev.stopPropagation();
        N.audio.play('tap'); i++;
        if (i >= lines.length) { box.hidden = true; ui.blocking--; box.onclick = null; ui.dialogOpen = null; resolve(); } else show();
      }
      ui.dialogOpen = next;
      box.onclick = next; show();
    });
  };

  // ---- modal ----
  var modalResolve = null;
  ui.modal = function (title, build) {
    return new Promise(function (resolve) {
      var m = $('modal'), body = $('modal-body');
      $('modal-title').textContent = title; body.textContent = '';
      m.hidden = false; ui.blocking++;
      function close(val) { if (m.hidden) return; m.hidden = true; ui.blocking--; modalResolve = null; resolve(val); }
      modalResolve = close;
      $('modal-close').onclick = function () { close(null); };
      m.onclick = function (e) { if (e.target === m) close(null); };
      build(body, close);
      body.scrollTop = 0;
    });
  };
  ui.closeModal = function (v) { if (modalResolve) modalResolve(v == null ? null : v); };

  // list of choices; resolves with item.value, or null if closed
  ui.choose = function (title, intro, items) {
    return ui.modal(title, function (body, close) {
      if (intro) body.appendChild(h('p', 'note', intro));
      var list = h('div', 'list');
      items.forEach(function (it) {
        if (it.header) { list.appendChild(h('div', 'row-head', it.header)); return; }   // a heading, not a choice
        var b = h('button', 'row'); if (it.disabled) b.disabled = true;
        var ico = h('div', 'ico' + (it.wideIcon ? ' wide' : '')); if (it.icon) ico.appendChild(imgEl(it.icon, it.iconScale || 1)); b.appendChild(ico);
        var t = h('div', 'txt', it.label); if (it.sub) t.appendChild(h('small', null, it.sub)); b.appendChild(t);
        b.onclick = function () { if (!it.disabled) { N.audio.play('tap'); close(it.value); } };
        list.appendChild(b);
      });
      body.appendChild(list);
    });
  };
  ui.confirm = function (title, text, yes, no) {
    return ui.modal(title, function (body, close) {
      body.appendChild(h('p', 'note', text));
      var list = h('div', 'list');
      var a = h('button', 'btn accent', yes || 'Yes'); a.onclick = function () { close(true); };
      var b = h('button', 'btn', no || 'Not yet'); b.onclick = function () { close(false); };
      list.appendChild(a); list.appendChild(b); body.appendChild(list);
    }).then(function (v) { return v === true; });
  };

  // ---- fade to black with a line of text ----
  ui.fade = async function (text, fn) {
    var f = $('fade'); f.firstChild.textContent = text || ''; f.classList.add('on');
    await N.sleep(650);
    var r = fn ? await fn() : null;
    await N.sleep(350); f.classList.remove('on'); await N.sleep(450);
    return r;
  };

  // ---- HUD ----
  ui.hud = function () {
    var S = N.S; if (!S) return;
    $('hud-day').textContent = 'Day ' + S.day + '  ' + N.clockText(); $('hud-day').classList.toggle('late', S.clock >= 930);
    $('hud-seeds').textContent = 'Seeds ' + N.seedsFound() + '/12';
    $('hud-crit').textContent = 'Critters ' + N.spotCount() + '/11';
    var rb = $('b-ride'); rb.style.display = (S.ride && S.map !== 'nursery' && S.map !== 'shade') ? '' : 'none'; rb.textContent = N.G && N.G.riding ? 'Hop off' : 'Ride';   // no ride option in the nursery or shade house
    var mo = $('hud-money'); mo.style.display = (S.money > 0 || (S.soldIds && Object.keys(S.soldIds).length)) ? '' : 'none'; mo.textContent = '$' + (S.money | 0) + (S.ride ? (S.ride === 'ute' ? ' (ute)' : ' (e-bike)') : '');
    var en = $('hud-energy'); en.textContent = 'Energy ';
    var bar = h('span', 'ebar' + (S.energy / S.maxEnergy < 0.25 ? ' low' : '')), fill = h('i'); fill.style.width = Math.round(S.energy / S.maxEnergy * 100) + '%'; bar.appendChild(fill); en.appendChild(bar);
    $('hud-obj').textContent = N.objectiveText ? N.objectiveText() : '';
    var bf = $('hud-buffs'); bf.textContent = '';
    Object.keys(S.buffs).forEach(function (id) {
      if (S.buffs[id] <= 0) return;
      var b = h('span', 'buff'); b.appendChild(imgEl('critters/' + id, 0)); b.firstChild.style.height = '20px';
      b.appendChild(document.createTextNode(S.buffs[id] + 'd')); b.title = N.critter[id].maori + ': ' + N.critter[id].buff;
      bf.appendChild(b);
    });
    var k = $('b-knock'); k.textContent = S.map === 'nursery' && window.innerWidth >= 340 ? 'Knock off work' : 'Knock off';
    k.classList.toggle('accent', S.map === 'nursery');
    $('b-sound').textContent = N.audio.on ? 'Sound on' : 'Sound off';
    $('title-sound').textContent = N.audio.on ? 'Sound on' : 'Sound off';
  };

  // ---- status helper ----
  function seedStatus(id) {
    var S = N.S, st = 'Not found yet';
    if (S.seeds.indexOf(id) >= 0) st = 'In your pouch';
    S.pots.forEach(function (p) { if (p.seed === id) st = p.germ ? 'Germinated!' : 'Planted'; });
    if (S.c2 && S.c2.cells.some(function (c) { return c.st === 'planted' && c.sp === id; })) st = 'Planted out';
    return st;
  }
  N.seedStatus = seedStatus;

  // ---- field guide ----
  ui.guide = function (tab) {
    var cur = tab || 'critters';
    return ui.modal('Field guide', function (body) {
      function render() {
        body.textContent = '';
        var tabs = h('div', 'tabs');
        var tabList = [['critters', 'Critters'], ['seeds', 'Seeds'], ['pests', 'Weeds & pests']];
        if (N.S.c2 && N.S.c2.unlocked) tabList.push(['restoration', 'Restoration']);
        if (N.S.c3 && N.S.c3.unlocked) tabList.push(['wetland', 'Wetland']);
        tabList.forEach(function (t) {
          var b = h('button', 'btn' + (cur === t[0] ? ' on' : ''), t[1]); b.onclick = function () { cur = t[0]; render(); }; tabs.appendChild(b);
        });
        body.appendChild(tabs);
        var kp = N.kingProgress();
        if (cur !== 'restoration' && cur !== 'wetland' && N.S.won) { var tk = N.tix(), cn = N.S.stats.cnt || {}; ['dry', 'wet', 'shade'].forEach(function (z) { var T = N.TICKETS[z], nm = { dry: 'Dry zone', wet: 'Wet zone', shade: 'Shade house' }[z]; body.appendChild(h('p', 'note', 'Spray ticket, ' + nm + ': ' + (tk[z] ? 'earned.' : Math.min(T.goal, cn[z] || 0) + ' of ' + T.goal + ' ' + T.how + '.'))); }); }
        if (cur !== 'restoration' && cur !== 'wetland') body.appendChild(h('p', 'note', 'Restoring the ngahere: seedlings ' + kp.germ + '/12, critters ' + kp.crit + '/11, pests and weeds beaten ' + kp.foes + '/' + kp.foesTotal + '. Finish all three to draw out whatever is lurking.'));
        var grid = h('div', 'grid');
        if (cur === 'restoration' || cur === 'wetland') {
          var pi = N.plotInfo(cur === 'wetland' ? 'wet' : undefined);
          if (cur === 'wetland') body.appendChild(h('p', 'note', pi.transformed ? 'The Stoat Queen is gone and the wetland has grown into a swamp forest. Well done!' : pi.done ? 'The wetland is fully restored. The swamp layers are all back!' : (pi.prepped ? 'Stage ' + pi.open + ' of ' + pi.stages.length + ' is open. Get enough plants in each stage established to unlock the next.' : 'Beat the three weeds (willow and blackberry), then clear the zone at the planning table.')));
          else body.appendChild(h('p', 'note', pi.transformed ? 'The plot has grown into a forest, and the awa is open beyond it. Well done!' : (pi.done ? 'All four stages are done. Get every plant to zero weeds (' + pi.weedFree + '/' + pi.plantedCount + ' now), then knock off for the night.' : (pi.prepped ? 'Stage ' + pi.open + ' of 4 is open. Get enough plants in each stage established to unlock the next.' : 'Beat the three weeds, then clear the plot at the planning table.'))));
          pi.stages.forEach(function (si) {
            var locked = si.st.n > pi.open, card = h('div', 'card' + (locked ? ' locked' : ''));
            if (N.IMG['plot/medal_' + si.st.n]) { var md = h('div', 'art'); md.appendChild(imgEl('plot/medal_' + si.st.n, 1)); if (!si.met) md.style.opacity = '0.45'; card.appendChild(md); }   // stage medal, bright once done
            card.appendChild(h('b', null, 'Stage ' + si.st.n + ': ' + si.st.name));
            card.appendChild(h('span', 'tag ' + (si.met ? 'common' : 'rare'), (si.met ? 'Done ' : (locked ? 'Locked ' : 'Open ')) + Math.min(si.est, si.need) + '/' + si.need + ' established'));
            card.appendChild(h('small', null, si.st.blurb));
            si.st.species.forEach(function (id) {
              var sd = N.seed[id], cell = pi.cells.filter(function (c) { return c.st === 'planted' && c.sp === id; })[0];
              card.appendChild(h('small', null, (cell ? (cell.nights >= 2 && cell.weed < 2 ? '[x] ' : '[ ] ') : '[ ] ') + sd.maori + (cell ? (cell.nights >= 2 && cell.weed < 2 ? ' (established)' : ' (planted)') : '')));
            });
            grid.appendChild(card);
          });
        } else if (cur === 'critters') {
          N.CRITTERS.forEach(function (c) {
            var got = N.S.spotted[c.id], card = h('div', 'card' + (got ? '' : ' locked'));
            var art = h('div', 'art'); art.appendChild(imgEl(c.sprite, 1)); card.appendChild(art);
            card.appendChild(h('b', null, got ? c.maori : '???'));
            if (got && c.common && c.common !== c.maori) card.appendChild(h('small', null, c.common));
            card.appendChild(h('span', 'tag ' + c.tier, N.TIER[c.tier].label + ' (' + N.TIER[c.tier].buff + 'd buff)'));
            card.appendChild(h('small', null, got ? c.buff : 'Spot it in the ngahere to find out.'));
            grid.appendChild(card);
          });
          if (N.S.c2 && N.S.c2.transformed) {   // chapter 2: the four new critters
            var got2 = N.CRITTERS2.filter(function (c) { return N.S.spotted[c.id]; }).length;
            grid.appendChild(h('p', 'note', 'New critters, from the grown forest and the awa: ' + got2 + '/4'));
            N.CRITTERS2.forEach(function (c) {
              var got = N.S.spotted[c.id], card = h('div', 'card' + (got ? '' : ' locked'));
              var art = h('div', 'art'); art.appendChild(imgEl(c.sprite, 1)); card.appendChild(art);
              card.appendChild(h('b', null, got ? c.maori : '???'));
              if (got && c.common && c.common !== c.maori) card.appendChild(h('small', null, c.common));
              card.appendChild(h('span', 'tag ' + c.tier, N.TIER[c.tier].label + ' (' + N.TIER[c.tier].buff + 'd buff)'));
              card.appendChild(h('small', null, got ? c.buff : 'Spot it in the ' + (c.where === 'awa' ? 'awa' : 'grown forest') + ' to find out.'));
              grid.appendChild(card);
            });
          }
        } else if (cur === 'seeds') {
          N.SEEDS.forEach(function (s) {
            var st = seedStatus(s.id), got = st !== 'Not found yet', card = h('div', 'card' + (got ? '' : ' locked'));
            var art = h('div', 'art'); art.appendChild(imgEl(s.sprite, 1)); card.appendChild(art);
            card.appendChild(h('b', null, got ? s.maori : '???'));
            if (got) card.appendChild(h('small', null, s.common + ' (' + s.latin + ')'));
            card.appendChild(h('span', 'tag ' + s.tier, N.TIER[s.tier].label + ', ' + N.TIER[s.tier].germ + ' night' + (N.TIER[s.tier].germ > 1 ? 's' : '')));
            card.appendChild(h('small', null, got ? st : s.where));
            grid.appendChild(card);
          });
        } else {
          var ids = Object.keys(N.ENEMIES).filter(function (k) { return k !== 'rat_king' && k !== 'stoat_queen'; });
          ids.forEach(function (id) {
            var d = N.ENEMIES[id], seen = N.S.seen[id], learned = N.S.learned[id];
            var card = h('div', 'card' + (seen ? '' : ' locked'));
            var art = h('div', 'art'); art.appendChild(imgEl(d.guideSprite || d.sprite, 1)); card.appendChild(art);
            card.appendChild(h('b', null, seen ? d.name : '???'));
            card.appendChild(h('span', 'tag ' + (d.kind === 'weed' ? '' : 'rare'), d.kind === 'weed' ? 'Weed' : 'Pest'));
            card.appendChild(h('small', null, learned ? 'Beat it with: ' + d.tip : (seen ? 'Beat it once to learn the right tool.' : 'Not met yet.')));
            grid.appendChild(card);
          });
        }
        body.appendChild(grid);
      }
      render();
    });
  };

  // ---- pouch ----
  ui.pouch = function () {
    return ui.modal('Pouch', function (body) {
      var S = N.S;
      body.appendChild(h('p', 'note', 'Snacks and boosters:'));
      var inv = h('div', 'list');
      var f = h('div', 'row'); f.style.cursor = 'default'; var fi = h('div', 'ico'); fi.appendChild(imgEl('gen/fert', 2)); f.appendChild(fi);
      var ft = h('div', 'txt', 'Fertiliser x' + S.fert); ft.appendChild(h('small', null, 'Tap a watered pot. It grows even if you forget to water tomorrow.')); f.appendChild(ft); inv.appendChild(f);
      var g = h('div', 'row'); g.style.cursor = 'default'; var gi = h('div', 'ico'); gi.appendChild(imgEl('gen/speed', 2)); g.appendChild(gi);
      var gt = h('div', 'txt', 'Speed grow x' + S.speed); gt.appendChild(h('small', null, 'Tap a planted pot. Takes a whole night off its germination.')); g.appendChild(gt); inv.appendChild(g);
      var sn = h('div', 'row'); sn.style.cursor = 'default'; var sni = h('div', 'ico'); sni.appendChild(imgEl('gen/snack', 2)); sn.appendChild(sni);
      var snt = h('div', 'txt', 'Snacks x' + S.snacks); var sns = h('small', null, 'Eat one for +2 energy, in a battle or out walking. You restock to 3 each morning.'); snt.appendChild(sns); sn.appendChild(snt);
      var eat = h('button', 'btn small', 'Eat one'); eat.disabled = S.snacks < 1;
      eat.onclick = function () {
        if (S.snacks < 1) return;
        if (S.energy >= S.maxEnergy - 0.05) { ui.toast('You are not hungry. Save it for later.'); return; }
        S.snacks--; S.energy = Math.min(S.maxEnergy, S.energy + 2); if (S.energy > 0.06) S.faint = false;
        N.audio.play('good'); snt.firstChild.textContent = 'Snacks x' + S.snacks; eat.disabled = S.snacks < 1;
        ui.toast('Nom. +2 energy'); ui.hud(); N.save();
      };
      sn.appendChild(eat); inv.appendChild(sn);
      Object.keys(N.BOOSTS).forEach(function (k) {
        var bo = N.BOOSTS[k], r = h('div', 'row'); r.style.cursor = 'default'; var ri = h('div', 'ico'); ri.appendChild(imgEl(bo.icon, 2)); r.appendChild(ri);
        var rt = h('div', 'txt', bo.label + ' x' + (S.boosts[k] || 0)); rt.appendChild(h('small', null, 'Battle boost. ' + bo.sub + ' Use it from the battle menu.')); r.appendChild(rt);
        if (!(S.boosts[k] > 0)) r.style.opacity = '.6';
        inv.appendChild(r);
      });
      body.appendChild(inv);
      body.appendChild(h('p', 'note', ' '));
      body.appendChild(h('p', 'note', 'Tools you have found. Chests hide the rest.'));
      var grid = h('div', 'grid');
      Object.keys(N.ACTIONS).filter(function (k) { return N.ACTIONS[k].tool; }).forEach(function (k) {
        var a = N.ACTIONS[k], got = S.tools[k], card = h('div', 'card' + (got ? '' : ' locked'));
        var art = h('div', 'art'); art.appendChild(imgEl(a.icon, 2)); card.appendChild(art);
        card.appendChild(h('b', null, got ? a.label : '???'));
        card.appendChild(h('small', null, got ? 'Ready to use' : N.TOOL_FOUND[k]));
        grid.appendChild(card);
      });
      body.appendChild(grid);
      body.appendChild(h('p', 'note', ' '));
      body.appendChild(h('p', 'note', ' '));
      body.appendChild(h('p', 'note', S.seeds.length ? 'Seeds in your pouch (plant them in an empty pot at the nursery):' : 'No loose seeds right now.'));
      var sg = h('div', 'grid');
      S.seeds.forEach(function (id) {
        var s = N.seed[id], card = h('div', 'card'); var art = h('div', 'art'); art.appendChild(imgEl(s.sprite, 1)); card.appendChild(art);
        card.appendChild(h('b', null, s.maori)); card.appendChild(h('small', null, s.common)); card.appendChild(h('span', 'tag ' + s.tier, N.TIER[s.tier].label));
        sg.appendChild(card);
      });
      body.appendChild(sg);
    });
  };

  // ---- ending / certificate ----
  ui.ending = function () {
    var S = N.S, sc = $('ending'); sc.textContent = ''; sc.hidden = false; N.audio.scene('ending');
    var c = h('div', 'cert');
    c.appendChild(h('h1', null, 'Ngahere restored!'));
    c.appendChild(h('p', null, 'This certifies that'));
    c.appendChild(h('div', 'big-name', S.name));
    c.appendChild(h('p', null, 'grew twelve Aotearoa native seedlings, saw off the weeds and pests, and sent the Rat King packing. The forest says kia ora.'));
    var row = h('div', 'seedrow'); N.SEEDS.forEach(function (s) { row.appendChild(imgEl(s.sprite, 1)); }); c.appendChild(row);
    var st = h('div', 'stats');
    [['Days worked', S.day], ['Critters spotted', N.spotCount() + '/11'], ['Weeds removed', S.stats.weeds], ['Pests and rats beaten', S.stats.pests], ['Rats trapped overnight', S.stats.trapped], ['Trees shaken', S.stats.shakes]]
      .forEach(function (r) { st.appendChild(h('span', null, r[0] + ': ' + r[1])); });
    c.appendChild(st);
    c.appendChild(h('p', 'note', 'A fence has come down at the east end of the mid path. There is a restoration plot waiting beyond it. You can clear it, but you will need an e-bike or a ute to haul plants out. Sell plants to save up.'));
    var d = new Date(); c.appendChild(h('p', null, d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric' })));
    var bt = h('div', 'btns');
    var save = h('button', 'btn accent', 'Save certificate'); save.onclick = function () { N.saveCertificate(); }; bt.appendChild(save);
    var again = h('button', 'btn', 'Play again'); again.onclick = function () { N.clearSave(); location.reload(); }; bt.appendChild(again);
    var back = h('button', 'btn', 'Keep exploring'); back.onclick = function () { sc.hidden = true; N.audio.scene(S.map); }; bt.appendChild(back);
    c.appendChild(bt); sc.appendChild(c);
  };

  // Draw the certificate to an image and download it
  N.saveCertificate = function () {
    var S = N.S, W = 640, Hh = 460, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
    var g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    g.fillStyle = '#fff7dc'; g.fillRect(0, 0, W, Hh);
    g.strokeStyle = '#3b2a1a'; g.lineWidth = 8; g.strokeRect(10, 10, W - 20, Hh - 20); g.lineWidth = 2; g.strokeRect(22, 22, W - 44, Hh - 44);
    g.textAlign = 'center'; g.fillStyle = '#2a5a2a'; g.font = 'bold 46px monospace'; g.fillText('Ngahere restored!', W / 2, 90);
    g.fillStyle = '#2a1c10'; g.font = 'bold 18px monospace'; g.fillText('This certifies that', W / 2, 130);
    g.fillStyle = '#c25a14'; g.font = 'bold 40px monospace'; g.fillText(S.name, W / 2, 180);
    g.fillStyle = '#2a1c10'; g.font = 'bold 16px monospace';
    g.fillText('grew twelve Aotearoa native seedlings and sent the Rat King packing.', W / 2, 220);
    var x0 = (W - N.SEEDS.length * 48) / 2;
    N.SEEDS.forEach(function (s, i) { var im = N.IMG[s.sprite]; g.drawImage(im, x0 + i * 48, 240, 48, 62); });
    g.font = 'bold 15px monospace';
    g.fillText('Days ' + S.day + '   Critters ' + N.spotCount() + '/11   Weeds ' + S.stats.weeds + '   Pests ' + S.stats.pests, W / 2, 345);
    g.fillText(new Date().toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 385);
    try {
      cv.toBlob(function (b) {
        var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'ngahere-quest-certificate.png';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      });
    } catch (e) { ui.toast('Could not save the image. Take a screenshot instead!'); }
  };

  // keyboard: space or enter advances dialogs
  document.addEventListener('keydown', function (e) {
    if ((e.key === ' ' || e.key === 'Enter') && ui.dialogOpen && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); ui.dialogOpen(); }
    if (e.key === 'Escape') ui.closeModal();
  });
})(window.NQ);
