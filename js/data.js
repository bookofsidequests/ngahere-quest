'use strict';
/* data.js: all game content as plain data (species, critters, enemies, text).
   No em dashes anywhere in this file, please. */
window.NQ = window.NQ || {};
(function (N) {
  N.T = 32; // tile size in px

  // Rarity tiers: germination nights and critter buff length (in days)
  N.TIER = {
    common: { label: 'Common', germ: 1, buff: 1 },
    rare: { label: 'Rare', germ: 2, buff: 2 },
    ultra: { label: 'Ultra rare', germ: 3, buff: 3 }
  };

  // The 12 native seeds. src says how the player finds each one.
  N.SEEDS = [
    { id: 'mahoe', maori: 'Māhoe', common: 'Whiteywood', tier: 'common', latin: 'Melicytus ramiflorus', src: 'ground', where: 'Lying on the forest floor near the entrance.' },
    { id: 'manuka', maori: 'Mānuka', common: 'Tea tree', tier: 'common', latin: 'Leptospermum scoparium', src: 'ground', where: 'Look in the open forest west of the main path.' },
    { id: 'kanuka', maori: 'Kānuka', common: 'White tea tree', tier: 'common', latin: 'Kunzea robusta', src: 'ground', where: 'Look in the open forest east of the main path.' },
    { id: 'harakeke', maori: 'Harakeke', common: 'Flax', tier: 'common', latin: 'Phormium tenax', src: 'ground', where: 'Flax likes wet feet. Try the stream bank.' },
    { id: 'kowhai', maori: 'Kōwhai', common: 'Kōwhai', tier: 'common', latin: 'Sophora microphylla', src: 'tree', where: 'Shake the golden kōwhai tree.' },
    { id: 'titoki', maori: 'Titoki', common: 'NZ ash', tier: 'common', latin: 'Alectryon excelsus', src: 'tree', where: 'Shake the titoki tree in the open forest.' },
    { id: 'hukihuki', maori: 'Hukihuki', common: 'Swamp coprosma', tier: 'rare', latin: 'Coprosma tenuicaulis', src: 'ground', where: 'Somewhere wet and hidden behind a gate of weeds.' },
    { id: 'mangeao', maori: 'Mangeao', common: 'Mangeao', tier: 'rare', latin: 'Litsea calicaris', src: 'ground', where: 'Deep in a glade guarded by weeds.' },
    { id: 'pukatea', maori: 'Pukatea', common: 'Pukatea', tier: 'rare', latin: 'Laurelia novae-zelandiae', src: 'tree', where: 'A pukatea grows near the stream. Shake it.' },
    { id: 'miro', maori: 'Miro', common: 'Miro', tier: 'rare', latin: 'Prumnopitys ferruginea', src: 'tree', where: 'A miro stands in a far glade. Shake it.' },
    { id: 'kauri', maori: 'Kauri', common: 'Kauri', tier: 'ultra', latin: 'Agathis australis', src: 'tree', where: 'One hidden kauri. Seeds fall rarely.' },
    { id: 'tanekaha', maori: 'Tānekaha', common: 'Celery pine', tier: 'ultra', latin: 'Phyllocladus trichomanoides', src: 'tree', where: 'One hidden tānekaha. Seeds fall rarely.' }
  ];
  N.seed = {};
  N.SEEDS.forEach(function (s) { s.sprite = 'seedlings/' + s.id; N.seed[s.id] = s; });

  // ---- Chapter 2: the restoration plot (unlocks after the Rat King) ----
  // Four shade seeds, found in the ngahere after chapter 1. They are not part of N.SEEDS, so the chapter 1 counts stay at 12.
  // The pictures are placeholders borrowed from chapter 1 plants until the real art arrives.
  N.SEEDS2 = [
    { id: 'kawakawa', maori: 'Kawakawa', common: 'Pepper tree', tier: 'rare', latin: 'Piper excelsum', src: 'ground', shade: true, strict: true, where: 'Damp and shady, in the open forest after the Rat King.' },
    { id: 'pate', maori: 'Patē', common: 'Seven finger', tier: 'rare', latin: 'Schefflera digitata', src: 'ground', shade: true, strict: true, where: 'Near the stream, in the shade.' },
    { id: 'whauwhaupaku', maori: 'Whauwhaupaku', common: 'Five finger', tier: 'rare', latin: 'Pseudopanax arboreus', src: 'ground', shade: true, strict: false, where: 'In a forest gap in the east.' },
    { id: 'kotukutuku', maori: 'Kōtukutuku', common: 'Tree fuchsia', tier: 'rare', latin: 'Fuchsia excorticata', src: 'ground', shade: true, strict: false, where: 'A damp spot at the forest edge.' }
  ];
  N.SEEDS2.forEach(function (s) { s.sprite = 'seedlings/' + s.id; N.seed[s.id] = s; });
  // Chapter 3 wetland seeds, found in the awa (pictures are placeholders until the real art arrives). wet: true keeps them out of the dry restoration plot.
  N.SEEDS3 = [
    { id: 'purei', maori: 'Pūrei', common: 'Swamp sedge', tier: 'common', latin: 'Carex secta', src: 'tree', wet: true, where: 'Shake the big sedge tussocks along the stream in the awa.' },
    { id: 'tikouka', maori: 'Tī kōuka', common: 'Cabbage tree', tier: 'common', latin: 'Cordyline australis', src: 'tree', wet: true, where: 'A cabbage tree stands on the bank in the awa. Shake it.' },
    { id: 'astelia', maori: 'Swamp astelia', common: 'Swamp astelia', tier: 'rare', latin: 'Astelia grandis', src: 'tree', wet: true, where: 'Shake the big shady clumps by the awa for their berries.' },
    { id: 'kahikatea', maori: 'Kahikatea', common: 'White pine', tier: 'ultra', latin: 'Dacrycarpus dacrydioides', src: 'tree', wet: true, tool: 'pole_snips', where: 'A giant on the far bank of the awa. The cones are far too high to shake. You will need a long reach.' }
  ];
  N.SEEDS3.forEach(function (s) { s.sprite = 'seedlings/' + s.id; N.seed[s.id] = s; });
  // the sprite a planted-out plant grows into (trees are the big seed trees, the rest are the planted shrubs)
  var TREE_IDS = ['kauri', 'kowhai', 'miro', 'pukatea', 'tanekaha', 'titoki'];
  N.matureKey = function (id) { var s = N.seed[id]; return s && s.mature ? s.mature : (TREE_IDS.indexOf(id) >= 0 ? 'objects/tree_' + id + '_0' : 'seedlings/' + id + '_ground'); };
  // Four stages, each unlocked by getting enough of the stage before it established.
  N.C2 = {
    cells: 16, cols: 4, nasty: ['c2w_moth', 'c2w_asparagus', 'c2w_privet'],
    stages: [
      { n: 1, name: 'Pioneers', blurb: 'Tough, fast plants that shade out the weeds.', species: ['manuka', 'kanuka', 'harakeke', 'hukihuki'], need: 3 },
      { n: 2, name: 'Understorey', blurb: 'They grow once the pioneers shelter them.', species: ['kowhai', 'mahoe', 'mangeao'], need: 3 },
      { n: 3, name: 'Canopy', blurb: 'Slow giants that need shelter and shade first.', species: ['kauri', 'miro', 'pukatea', 'tanekaha', 'titoki'], need: 4 },
      { n: 4, name: 'Shade layer', blurb: 'Plants of the forest floor, under the canopy.', species: ['kawakawa', 'pate', 'whauwhaupaku', 'kotukutuku'], need: 4 }
    ]
  };

  // The wetland restoration zone (level 2), beside the awa. Same rules as the dry plot with three stages.
  N.C3 = {
    cells: 12, cols: 3, nasty: ['c3w_willow', 'c3w_blackberry', 'c3w_willow2'], name: 'wetland zone',
    stages: [
      { n: 1, name: 'Edge and shelter', blurb: 'Hardy plants that cope with wet feet and shelter the rest.', species: ['purei', 'tikouka', 'harakeke', 'manuka'], need: 3 },
      { n: 2, name: 'Damp understorey', blurb: 'They like shade and damp ground once the shelter is up.', species: ['astelia', 'hukihuki'], need: 2 },
      { n: 3, name: 'Swamp canopy', blurb: 'Slow swamp trees that need shelter and shade first.', species: ['kahikatea', 'pukatea'], need: 2 }
    ]
  };

  // Critters. Spotting one fills the field guide and grants a buff.
  N.CRITTERS = [
    { id: 'piwakawaka', maori: 'Pīwakawaka', common: 'Fantail', tier: 'common', buff: 'Follows you, wasps leave you alone, and you walk a bit faster.', text: 'The fantail flicks its tail and decides you are interesting.' },
    { id: 'tui', maori: 'Tūī', common: 'Tūī', tier: 'common', buff: 'Highlights nearby seeds and seed trees.', text: 'The tūī gurgles, clicks and whistles at you. Showoff.' },
    { id: 'duck', maori: 'Pārera', common: 'Grey duck', tier: 'common', buff: 'Snails are cleared from the nursery.', text: 'A duck paddles past, very pleased with itself.' },
    { id: 'kahu', maori: 'Kāhu', common: 'Harrier hawk', tier: 'common', buff: 'Rabbits and possums stay away.', text: 'The kāhu rides a thermal and sizes up the neighbourhood.' },
    { id: 'moko', maori: 'Moko', common: 'Copper skink', tier: 'common', buff: 'More fertiliser and speed grow pickups.', text: 'A skink freezes mid sunbathe, then relaxes.' },
    { id: 'kereru', maori: 'Kererū', common: 'NZ pigeon', tier: 'rare', buff: 'Better chance of rare seeds.', text: 'The kererū is far too round to be flying. It does anyway.' },
    { id: 'tuna', maori: 'Tuna', common: 'Longfin eel', tier: 'rare', buff: 'Watered pots stay watered an extra night.', text: 'A tuna slides through the shallows. It may be older than you.' },
    { id: 'pepeketua', maori: 'Pepeketua', common: 'Native frog', tier: 'rare', buff: 'Pots that need water or have mildew glow.', text: 'The frog blinks once. That is as excited as it gets.' },
    { id: 'ruru', maori: 'Ruru', common: 'Morepork', tier: 'rare', buff: 'Rats cannot raid at night.', text: 'Two huge eyes. The ruru has seen everything and says so.',
      dayJoke: ['Hang on. It is the middle of the day. Moreporks are nocturnal. The ruru gives you a look that says: do not ask.', 'A ruru, wide awake in daylight, again. Nobody mentions it. The ruru is grateful.'] },
    { id: 'pekapeka', maori: 'Pekapeka-tou-roa', common: '', tier: 'rare', buff: 'Seedlings germinate overnight a bit faster.', text: 'A pekapeka-tou-roa flutters by. Tiny, fast, rare.',
      dayJoke: ['A bat. In the daytime. Someone has definitely set their alarm wrong.', 'The pekapeka-tou-roa squints at the sun and flutters off to find a nice dark corner.'] },
    { id: 'karearea', maori: 'Kārearea', common: 'NZ falcon', tier: 'ultra', buff: 'Rats and magpies stay away.', text: 'The kārearea fixes you with a look. Everything else goes quiet.' }
  ];
  // display name: Māori name, plus the common name in brackets when there is a different one
  N.critterName = function (c) { return c.common && c.common !== c.maori ? c.maori + ' (' + c.common + ')' : c.maori; };
  N.critter = {};
  N.CRITTERS.forEach(function (c) { c.sprite = 'critters/' + c.id; N.critter[c.id] = c; });
  // Chapter 2 critters, found after the plot transforms. Kept out of N.CRITTERS so the chapter 1 count of 11 does not change.
  // Their buffs reuse existing buff effects (see ALIAS in game.js). Placeholder pictures for now.
  N.CRITTERS2 = [
    { id: 'korimako', maori: 'Korimako', common: 'Bellbird', tier: 'common', where: 'forest', buff: 'Its song shows nearby seeds and seed trees.', text: 'The korimako sings the whole forest awake. Your forest.' },
    { id: 'kotare', maori: 'Kōtare', common: 'Kingfisher', tier: 'common', where: 'awa', buff: 'Snails are cleared from the nursery.', text: 'A flash of blue on a branch over the water. The kōtare is not here to chat.' },
    { id: 'weta', maori: 'Wētā', common: 'Tree wētā', tier: 'rare', where: 'awa', buff: 'More fertiliser and speed grow pickups.', text: 'A wētā lowers its spiky legs and stares at you. It is bigger than your thumb and not at all sorry.',
      dayJoke: ['A wētā in daylight? They are nocturnal. This one is clearly on the wrong shift.', 'The wētā blinks sleepily. It would like you to come back after dark.'] },
    { id: 'puriri', maori: 'Pūriri moth', common: '', tier: 'ultra', where: 'forest', buff: 'Seedlings germinate overnight a bit faster.', text: 'A huge green moth, the biggest in Aotearoa, resting on a trunk like a leaf with ambitions.',
      dayJoke: ['A pūriri moth in daylight. They fly at night. Somebody is not getting much sleep.', 'The pūriri moth folds its wings and pretends to be a leaf. It is very bad at pretending in daytime.'] }
  ];
  N.CRITTERS2.forEach(function (c) { c.sprite = 'critters/' + c.id; N.critter[c.id] = c; });

  // Actions the player can pick in a battle
  N.ACTIONS = {
    weed_eater: { label: 'Weed eater', icon: 'ui/tool_weed_eater', tool: true },
    silky_saw: { label: 'Silky saw', icon: 'ui/tool_silky_saw', tool: true },
    pole_snips: { label: 'Pole snips', icon: 'ui/tool_pole_snips', tool: true },
    loppers: { label: 'Loppers', icon: 'ui/tool_loppers', tool: true },
    spray_bottle: { label: 'Spray bottle', icon: 'ui/tool_spray_bottle', tool: true },
    gel: { label: 'Cut and paste gel', icon: 'ui/tool_gel', tool: true },
    baking_soda: { label: 'Baking soda', icon: 'ui/tool_baking_soda', tool: true },
    hand: { label: 'Pull by hand' },
    trap: { label: 'Set Trap' },
    fence: { label: 'Fence It' },
    scare: { label: 'Scare off' },
    slug_bait: { label: 'Slug bait' },
    cuppa: { label: 'Cuppa break' },
    barrage: { label: 'Spring the Traps' },
    boot: { label: 'Boot a rat back' }
  };
  // Battle boosts: dropped by enemies, used from the battle menu
  N.BOOSTS = {
    whetstone: { label: 'Pocket whetstone', icon: 'gen/whetstone', sub: 'Your next hit does +1 damage.', used: 'You run the whetstone down your blade. Your next hit will bite harder.' },
    gloves: { label: 'Grippy gloves', icon: 'gen/gloves', sub: 'Your next action cannot fumble.', used: 'You pull on the grippy gloves. Nothing is slipping out of your hands now.' },
    sweet: { label: 'Lolly', icon: 'gen/sweet', sub: 'Your next action costs no energy.', used: 'You pop a lolly in your mouth. Instant second wind.' }
  };
  N.TOOL_FOUND = {
    spray_bottle: 'Found in the chest by the nursery shed.',
    baking_soda: 'Found in a chest in the nursery.',
    silky_saw: 'Found in a chest in the south clearing.',
    loppers: 'Found in a chest by the stream.',
    weed_eater: 'Found in a chest in the open forest.',
    gel: 'Found in a chest in a hidden glade.'
  };

  // Each enemy lists only the actions that make sense against it (menu), with
  // a best answer, a slower "in a pinch" answer, and some decoys that do nothing.
  // Entry fields: dmg, msg (string or list by use), cost (energy), fail (chance to fumble),
  // spread (the action makes it worse), when ('full' = only while undamaged).
  function A(dmg, msg, o) { var e = { dmg: dmg, msg: msg }; if (o) for (var k in o) e[k] = o[k]; return e; }
  function SP(msg) { return { spread: msg }; }

  N.ENEMIES = {
    // ---- nursery weeds (in pots) ----
    liverwort: { kind: 'weed', name: 'Liverwort', sprite: 'weeds/liverwort', hp: 2, zone: 'nursery',
      menu: ['baking_soda', 'spray_bottle', 'hand', 'weed_eater'], labels: { hand: 'Scrape by hand' },
      intro: 'Liverwort is crusting over the pot!', tool: 'baking soda',
      tip: 'Baking soda is the fix, then water less. Spraying or scraping works in a pinch.',
      acts: {
        baking_soda: A(2, 'You dust the liverwort with baking soda. It shrivels away! Water that pot a little less.'),
        spray_bottle: A(1, 'You spritz it. The top layer browns off but the roots hang on.'),
        hand: A(1, 'You scrape the crust off with your fingernails. Slow, tiring work.', { cost: 1.5, fail: 0.3, failMsg: 'Your fingers slip off the slimy crust.' }),
        weed_eater: SP('The weed eater sprays soil and spores everywhere. The liverwort spreads!') } },
    moss: { kind: 'weed', name: 'Moss', sprite: 'weeds/moss', hp: 2, zone: 'nursery',
      menu: ['spray_bottle', 'baking_soda', 'hand', 'loppers'], labels: { hand: 'Peel by hand' },
      intro: 'A cushion of moss has taken over this pot!', tool: 'spray bottle',
      tip: 'Spray bottle. Baking soda or peeling by hand work in a pinch.',
      acts: {
        spray_bottle: A(2, 'You spritz the moss. It browns off and lifts out in one piece!'),
        baking_soda: A(1, 'A dusting of baking soda browns it off a bit.'),
        hand: A(1, 'You peel the cushion off in clumps. Messy and slow.', { cost: 1.5, fail: 0.25, failMsg: 'The moss crumbles in your fingers and most of it stays put.' }) },
      wrong: { loppers: 'Loppers cannot cut moss. You just look silly.' } },
    oxalis: { kind: 'weed', name: 'Oxalis', sprite: 'weeds/oxalis', hp: 3, zone: 'nursery',
      menu: ['hand', 'spray_bottle', 'weed_eater', 'baking_soda'], labels: { hand: 'Pull by hand' },
      intro: 'Oxalis! Cheerful flowers, sneaky bulbs.', tool: 'hand',
      tip: 'Pull by hand and get every bulb. Spraying only kills the leaves. The weed eater scatters bulbs.',
      acts: {
        hand: A(2, ['You ease it out and dig out a clump of bulbs.', 'You dig out the last of the bulbs. Gotcha!'], { cost: 1 }),
        spray_bottle: A(1, 'You spray the leaves. They wilt, but the bulbs underground are fine.'),
        weed_eater: SP('The weed eater flings bulbs everywhere. The oxalis spreads!') } },
    // ---- ngahere weeds ----
    privet: { kind: 'weed', name: 'Privet', sprite: 'weeds/privet', hp: 3, zone: 'ngahere',
      menu: ['silky_saw', 'loppers', 'hand', 'weed_eater'], labels: { hand: 'Haul by hand' },
      intro: 'A tall privet shrub is crowding the forest.', tool: 'Silky saw',
      tip: 'Silky saw. Loppers only handle the thin stems, and hauling is a last resort.',
      acts: {
        silky_saw: A(2, ['The Silky saw bites deep into the privet trunk.', 'Timber! The privet topples.']),
        loppers: A(1, 'You snip the thinner stems. The main trunk is too thick for loppers.', { cost: 1, fail: 0.2, failMsg: 'The loppers jam in the fork of the trunk.' }),
        hand: A(1, 'You haul a seedling out by hand. The big one barely notices.', { cost: 2, fail: 0.4, failMsg: 'It does not budge. Your back files a complaint.' }) },
      wrong: { weed_eater: 'The weed eater whines against the trunk and bounces off.' } },
    woolly_nightshade: { kind: 'weed', name: 'Woolly nightshade', sprite: 'weeds/woolly_nightshade', hp: 3, zone: 'ngahere',
      menu: ['loppers', 'silky_saw', 'hand', 'spray_bottle'], labels: { hand: 'Pull with gloves' },
      intro: 'Woolly nightshade, all soft grey leaves and bad intentions.', tool: 'loppers',
      tip: 'Loppers. A saw works but is clumsy, and the fuzz makes pulling miserable.',
      acts: {
        loppers: A(2, ['Snip, snip. The woolly nightshade loses its main stems.', 'The last stem comes away. Done!']),
        silky_saw: A(1, 'You saw through a stem or two. A bit much for a saw this fine.', { cost: 1 }),
        hand: A(1, 'You pull with gloves on. The fuzz gets absolutely everywhere.', { cost: 2, fail: 0.35, failMsg: 'You sneeze, lose your grip and the shrub wins that round.' }) },
      wrong: { spray_bottle: 'It beads off the fuzzy leaves like they are waterproof.' } },
    japanese_honeysuckle: { kind: 'weed', name: 'Japanese honeysuckle', sprite: 'weeds/japanese_honeysuckle', hp: 3, zone: 'ngahere',
      menu: ['spray_bottle', 'loppers', 'hand', 'weed_eater'], labels: { hand: 'Pull the vines' },
      intro: 'Japanese honeysuckle is strangling the saplings.', tool: 'spray bottle',
      tip: 'Spray bottle. Cutting or pulling only sets it back for a bit.',
      acts: {
        spray_bottle: A(2, ['You spray the honeysuckle thoroughly. The vine starts to droop.', 'The vine goes limp. Saplings breathe again.']),
        loppers: A(1, 'You cut the vines back. They will regrow from the roots.', { cost: 1 }),
        hand: A(1, 'You tug out a long vine. It snaps, leaving half the root behind.', { cost: 2, fail: 0.3, failMsg: 'The vine snaps off at the ground. Nothing gained.' }) },
      wrong: { weed_eater: 'The weed eater just flicks vine bits around.' } },
    tradescantia: { kind: 'weed', name: 'Tradescantia', sprite: 'weeds/tradescantia', hp: 3, zone: 'ngahere',
      menu: ['hand', 'loppers', 'spray_bottle', 'weed_eater'], labels: { hand: 'Roll it up by hand' },
      intro: 'Tradescantia. A soft green mat that roots from every scrap.', tool: 'hand',
      tip: 'Pull and roll it up by hand. Loppers only trim it. The weed eater leaves scraps that root.',
      acts: {
        hand: A(2, ['You roll the mat up like a carpet, bagging every scrap.', 'Tradescantia gone. Not a stem left behind.']),
        loppers: A(1, 'Snip. The cut pieces drop and look ready to root.', { cost: 1 }),
        spray_bottle: A(1, 'The spray beads up. It only burns the top leaves.', { cost: 1, fail: 0.25, failMsg: 'The spray runs off the glossy leaves.' }),
        weed_eater: SP('The weed eater chops it into scraps. Every scrap roots. It spreads!') } },
    convolvulus: { kind: 'weed', name: 'Convolvulus (bindweed)', sprite: 'weeds/convolvulus', hp: 3, zone: 'ngahere',
      menu: ['spray_bottle', 'loppers', 'hand', 'weed_eater'], labels: { hand: 'Dig the roots' },
      intro: 'Convolvulus has wound itself around everything.', tool: 'spray bottle',
      tip: 'Spray bottle. Cutting or digging only slows it. The weed eater chops it into spreading pieces.',
      acts: {
        spray_bottle: A(2, ['You spray the bindweed. The leaves start to curl.', 'The bindweed shrivels back to the root.']),
        loppers: A(1, 'You snip the top growth. The roots will sulk, then regrow.', { cost: 1 }),
        hand: A(1, 'You follow the white roots as far as you can.', { cost: 2, fail: 0.3, failMsg: 'The root snaps. A new shoot is already thinking about it.' }),
        weed_eater: SP('The weed eater chops it into a hundred pieces. Every piece regrows. It spreads!') } },
    // ---- rare weeds ----
    moth_plant: { kind: 'weed', name: 'Moth plant', sprite: 'weeds/moth_plant', hp: 3, zone: 'ngahere',
      menu: ['hand', 'loppers', 'silky_saw', 'spray_bottle'], labels: { hand: 'By hand' },
      intro: 'A moth plant, heavy with fat seed pods.', tool: 'hand, then loppers',
      tip: 'Bag the pods by hand first, then loppers on the vine. Cut it with pods on and they burst.',
      acts: {
        hand: [{ when: 'full', dmg: 1, msg: 'You carefully pick and bag every pod. Now the vine.' },
          { dmg: 1, msg: 'You haul the vine by hand. Sticky sap and slow going.', cost: 2, fail: 0.35, failMsg: 'The vine slips out of your sticky hands.' }],
        loppers: [{ when: 'full', spread: 'The pods burst and fluffy seeds drift everywhere. The moth plant spreads!' },
          { dmg: 2, msg: 'Loppers through the vine. The moth plant is done!' }],
        silky_saw: [{ when: 'full', spread: 'The saw jolts the pods and they burst. The moth plant spreads!' },
          { dmg: 1, msg: 'You saw through the thick vine. Works, but loppers would be quicker.', cost: 1 }] },
      wrong: { spray_bottle: 'It does not even slow the moth plant down.' } },
    climbing_asparagus: { kind: 'weed', name: 'Climbing asparagus', sprite: 'weeds/climbing_asparagus', hp: 3, zone: 'ngahere',
      menu: ['gel', 'loppers', 'hand', 'weed_eater'], labels: { hand: 'Dig the tubers' },
      intro: 'Climbing asparagus, thick with orange berries.', tool: 'cut and paste gel',
      tip: 'Cut and paste gel. Loppers and digging only partly work. The weed eater just spreads it.',
      acts: {
        gel: A(2, ['You cut the stem and dab it with gel. It starts to yellow.', 'The asparagus is finished.']),
        loppers: A(1, 'You cut the stems. It will resprout unless pasted.', { cost: 1 }),
        hand: A(1, 'You dig out some tubers. The rest stay put.', { cost: 2, fail: 0.3, failMsg: 'You come up with a handful of dirt and no tubers.' }),
        weed_eater: SP('The weed eater scatters berries across the ground. It spreads!') } },

    // ---- pests ----
    rat: { kind: 'pest', name: 'Rat', sprite: 'pests/rat', hp: 4, ambush: 'a rat',
      menu: ['trap', 'scare', 'hand', 'fence'], labels: { scare: 'Stamp and shout', hand: 'Grab it' },
      intro: 'A rat is after your seeds!', tool: 'trap',
      tip: 'Set Trap. Shouting scares it a bit. Grabbing it is a bad idea.',
      acts: {
        trap: A(2, ['You set a trap with a dab of peanut butter. The rat creeps closer.', 'SNAP! Rat trapped!']),
        scare: A(1, 'You stamp and shout. The rat bolts, then creeps back.', { cost: 1 }),
        hand: A(1, 'You lunge and grab it. It bites your glove.', { cost: 1.5, fail: 0.5, failMsg: 'It squirms out of your hands and nips your glove.' }) },
      wrong: { fence: 'Rats squeeze through fences like it is nothing.' } },
    possum: { kind: 'pest', name: 'Possum', sprite: 'pests/possum', hp: 4, ambush: 'a possum',
      menu: ['trap', 'scare', 'fence', 'spray_bottle'], labels: { scare: 'Bang a bucket' },
      intro: 'A possum is wrecking the canopy!', tool: 'trap',
      dayJokes: ['Wait, it is the middle of the day. Possums are meant to be asleep. This one has clearly missed the memo.', 'Another possum out in broad daylight. Is the whole ngahere running on the wrong timetable?', 'The possum yawns mid-fight. Fair enough. It is well past its bedtime, which is now.'],
      tip: 'Set Trap. A noisy bucket only moves it on for a bit.',
      acts: {
        trap: A(2, ['You wedge a trap against the trunk. The possum eyes it up.', 'SNAP! One less possum in the ngahere.']),
        scare: A(1, 'You bang a bucket and the possum hisses, then backs off.', { cost: 1, fail: 0.3, failMsg: 'The possum just stares at you. Rude.' }) },
      wrong: { fence: 'Possums climb. A fence is a ladder.', spray_bottle: 'The possum is pleased with its free shower.' } },
    wasp: { kind: 'pest', name: 'Wasp', sprite: 'pests/wasp', hp: 3, ambush: 'a wasp',
      menu: ['spray_bottle', 'scare', 'trap', 'fence'], labels: { scare: 'Swat it with your hat' },
      intro: 'A wasp is buzzing about!', tool: 'spray bottle',
      tip: 'Spray bottle. Swatting is risky.',
      acts: {
        spray_bottle: A(2, ['You give it a good spray. It staggers.', 'The wasp drops. Nest problem sorted.']),
        scare: A(1, 'You swat it with your hat. It stings you through the glove.', { cost: 1.5, fail: 0.5, failMsg: 'Swish. You miss, and it is angry now.' }) },
      wrong: { trap: 'Wasps do not care about traps.', fence: 'It flies over the fence.' } },
    magpie: { kind: 'pest', name: 'Magpie', sprite: 'pests/magpie', hp: 3,
      menu: ['scare', 'spray_bottle', 'trap', 'fence'], labels: { scare: 'Scare it off', spray_bottle: 'Squirt it with water' },
      intro: 'A magpie swoops!', tool: 'scare it off',
      tip: 'Scare it off. A squirt of water helps a little.',
      acts: {
        scare: A(2, ['You duck, wave your hat and yell. The magpie wobbles.', 'The magpie flaps off, muttering.'], { cost: 1 }),
        spray_bottle: A(1, 'You squirt it. It squawks and loops back round.', { cost: 0.5, fail: 0.3, failMsg: 'It dodges the spray with an annoyed flap.' }) },
      wrong: { trap: 'It hops over the trap.', fence: 'It simply flies over.' } },
    rabbit: { kind: 'pest', name: 'Rabbit', sprite: 'pests/rabbit', hp: 3,
      menu: ['fence', 'trap', 'scare', 'spray_bottle'], labels: { trap: 'Set a snare', scare: 'Wave your arms' },
      intro: 'A rabbit is nibbling around the nursery!', tool: 'fence',
      tip: 'Fence It. A snare or waving your arms works in a pinch.',
      acts: {
        fence: A(2, ['You drag a fence panel into place. The rabbit hops back.', 'Fenced out! The rabbit sulks off.']),
        trap: A(1, 'You set a snare. The rabbit squeals and wriggles half free.', { cost: 1, fail: 0.3, failMsg: 'The rabbit hops right over the snare.' }),
        scare: A(1, 'You wave your arms. It hops off a bit, then right back.', { cost: 1 }) },
      wrong: { spray_bottle: 'The rabbit has no opinion on mist.' } },
    snail: { kind: 'pest', name: 'Snail', sprite: 'pests/snail', hp: 3,
      menu: ['slug_bait', 'hand', 'spray_bottle', 'scare'], labels: { hand: 'Hand pick' },
      intro: 'A snail is munching your seedlings!', tool: 'slug bait',
      tip: 'Slug bait. Hand picking works but is slow.',
      acts: {
        slug_bait: A(2, ['A pinch of slug bait and the snail slows to a stop.', 'The snail is finished. Seedlings safe.']),
        hand: A(1, 'You pick snails off one by one. Slow but safe.', { cost: 1.5 }) },
      wrong: { spray_bottle: 'A spray just gives it a drink.', scare: 'The snail is not scared. The snail is never in a hurry.' } },
    myrtle_rust: { kind: 'pest', name: 'Myrtle rust', sprite: 'pests/myrtle_rust', hp: 3,
      menu: ['spray_bottle', 'baking_soda', 'hand'], labels: { hand: 'Rub it off' },
      intro: 'Myrtle rust! Yellow powder on the new growth.', tool: 'spray bottle',
      tip: 'Spray bottle. It only attacks myrtles (mānuka and kānuka), seedlings included. Baking soda slows it. Never rub it off.',
      acts: {
        spray_bottle: A(2, ['You spray it down carefully, no shaking.', 'The rust is gone. Wash your gear!']),
        baking_soda: A(1, 'A baking soda wash slows the rust a little.'),
        hand: SP('You brush the spores everywhere. Myrtle rust spreads!') } },
    powdery_mildew: { kind: 'pest', name: 'Powdery mildew', sprite: 'pests/powdery_mildew', hp: 3,
      menu: ['spray_bottle', 'baking_soda', 'hand'], labels: { hand: 'Wipe it off' },
      intro: 'Powdery mildew has dusted a seedling white.', tool: 'spray bottle',
      tip: 'Spray bottle. Baking soda helps a bit. Wiping spreads it. Space the pots out.',
      acts: {
        spray_bottle: A(2, ['You spray the mildew. It starts to clear.', 'All clean. A bit more space between pots would not hurt.']),
        baking_soda: A(1, 'A baking soda spray is an old garden fix. It helps a bit.'),
        hand: SP('Wiping it just puffs spores onto the next pot. It spreads!') } },

    sciarid_fly: { kind: 'pest', name: 'Sciarid fly', sprite: 'gen/fx_flies_2', swarm: true, hp: 3,
      menu: ['trap', 'spray_bottle', 'hand', 'scare'], labels: { trap: 'Hang a sticky trap', spray_bottle: 'Soapy spray', hand: 'Swat them', scare: 'Shoo them away' },
      intro: 'Sciarid flies are hovering over soggy potting mix!', tool: 'sticky trap',
      tip: 'Hang a sticky trap and water that pot less so the mix dries out. A soapy spray or swatting only helps a little.',
      acts: {
        trap: A(2, ['You hang a yellow sticky trap over the pot. Flies start landing on it.', 'The sticky trap is thick with flies. Let that soil dry out now.']),
        spray_bottle: A(1, 'A soapy spray knocks a few down, but more hatch from the soil.', { cost: 0.5 }),
        hand: A(1, 'You swat a cloud of them. Most just come straight back.', { cost: 1.5, fail: 0.5, failMsg: 'You swing and hit nothing but air. They are tiny and quick.' }) },
      wrong: { scare: 'You wave your arms. The flies find this hilarious.' } },

    // ---- the boss ----
    rat_king: { kind: 'boss', name: 'Rat King', sprite: 'bosses/rat_king_battle', hp: 30,
      menu: ['trap', 'barrage', 'fence', 'spray_bottle', 'boot', 'cuppa'], labels: { spray_bottle: 'Spray It' },
      intro: 'The Rat King squares up, bandaged tail stub twitching!', tip: 'Read his next move, then answer it. Set traps at his feet and spring them together.' }
  };
  // Chapter 2 pests, wandering in the awa. c2: true keeps them out of the Rat King unlock count.
  // the level 2 boss, waiting in the wetland once the zone is fully restored (c2: true keeps her out of the field guide counts)
  N.ENEMIES.stoat_queen = { kind: 'boss', c2: true, name: 'Stoat Queen', sprite: 'bosses/stoat_queen_battle', hp: 40,
    menu: ['trap', 'barrage', 'fence', 'spray_bottle', 'boot', 'cuppa'], labels: { spray_bottle: 'Spray It', boot: 'Shoo a stoat back' },
    intro: 'The Stoat Queen rears up, her crown of twigs askew!', tip: 'Read her next move, then answer it. Stoats slip through fences, so use traps on the pack. A fence only stops her screech.' };
  // wetland weeds (chapter 3, placeholder pictures): the blackberry uses the old barberry fight, and the pole snips work on the willow
  N.ENEMIES.crack_willow = Object.assign({}, N.ENEMIES.privet, { c2: true, name: 'Crack willow', sprite: 'weeds/crack_willow', zone: 'wet', menu: ['pole_snips', 'silky_saw', 'loppers', 'hand'],
    intro: 'A crack willow is spreading through the wetland. Even a snapped twig takes root.', tool: 'Pole snips',
    tip: 'Pole snips or the Silky saw. Loppers only handle thin twigs.' });
  N.ENEMIES.crack_willow.acts = Object.assign({}, N.ENEMIES.privet.acts, { pole_snips: A(2, ['The pole snips reach the high branches and bite through.', 'The willow comes down. The wetland gets some light back.']) });
  N.ENEMIES.blackberry = (function () {
    var e = {
  blackberry: { kind: 'weed', name: 'Blackberry', sprite: 'weeds/blackberry', hp: 3, zone: 'ngahere',
      menu: ['silky_saw', 'loppers', 'hand', 'spray_bottle'], labels: { hand: 'Yank by hand' },
      intro: 'Blackberry. Prickly, and not even sorry.', tool: 'Silky saw',
      tip: 'Silky saw. Loppers help a little. Bare hands will regret it.',
      acts: {
        silky_saw: A(2, ['The Silky saw makes short work of the main stems.', 'Blackberry down. Not a scratch on you.']),
        loppers: A(1, 'Snip. The prickles fight back.', { cost: 1, fail: 0.2, failMsg: 'The loppers get tangled in the thorns.' }),
        hand: A(1, 'Ouch! You yank a small blackberry out, thorns and all.', { cost: 2, fail: 0.4, failMsg: 'The thorns win. You let go.' }) },
      wrong: { spray_bottle: 'The spray runs straight off the waxy leaves.' } }
    }.blackberry; e.c2 = true; e.zone = 'wet'; return e;
  })();
  N.ENEMIES.stoat = { kind: 'pest', c2: true, name: 'Stoat', sprite: 'pests/stoat', hp: 4,
    menu: ['trap', 'scare', 'hand', 'fence'], labels: { scare: 'Wave and shout', hand: 'Grab it' },
    intro: 'A stoat! Fast, hungry and after the birds.', tool: 'trap',
    tip: 'Set Trap. Stoats are fast and slip through fences. Grabbing one is a bad idea.',
    acts: {
      trap: A(2, ['You set a trap baited with an egg. The stoat circles it, then goes in.', 'SNAP! Stoat trapped. The birds just got safer.']),
      scare: A(1, 'You wave and shout. The stoat bounds off, then looks back at you.', { cost: 1 }),
      hand: A(1, 'You lunge. Stoats are quick, and they bite.', { cost: 1.5, fail: 0.6, failMsg: 'It twists out of your hands and bites your glove.' }) },
    wrong: { fence: 'A stoat slips through a fence like water.' } };
  N.ENEMIES.feral_cat = { kind: 'pest', c2: true, name: 'Feral cat', sprite: 'pests/feral_cat', hp: 4,
    menu: ['trap', 'scare', 'spray_bottle', 'fence'], labels: { scare: 'Hiss and stamp', spray_bottle: 'Squirt it' },
    intro: 'A feral cat, stalking the birds!', tool: 'trap',
    tip: 'Set Trap (a cage trap and some tuna). Scaring it only works for a bit.',
    acts: {
      trap: A(2, ['You set a cage trap with a tin of tuna. The cat stalks it for a long time.', 'Click! The feral cat is caught. Cats are a real danger to our native birds.']),
      scare: A(1, 'You hiss, wave and stamp. The cat narrows its eyes and leaves, for now.', { cost: 1, fail: 0.35, failMsg: 'The cat just yawns and licks a paw.' }),
      spray_bottle: A(1, 'A squirt of water makes it flinch. It sulks off to a safe distance.', { cost: 0.5 }) },
    wrong: { fence: 'Cats climb. A fence is a ladder with extra steps.' } };

  // Seed ids for weeds that grow in pots in the nursery
  N.NURSERY_WEEDS = ['liverwort', 'moss', 'oxalis'];

  N.TUTORIAL_TEXT = {
    opening: [
      'Welcome to the nursery. Your job: bring the ngahere back, one seedling at a time.',
      'Tap the ground to walk there. Tap things to use them. That is all the controls.'
    ]
  };
})(window.NQ);
