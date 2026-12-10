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

  // The 12 Waikato native seeds. src says how the player finds each one.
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
    { id: 'ruru', maori: 'Ruru', common: 'Morepork', tier: 'rare', buff: 'Rats cannot raid at night.', text: 'Two huge eyes. The ruru has seen everything and says so.' },
    { id: 'pekapeka', maori: 'Pekapeka', common: 'Long-tailed bat', tier: 'rare', buff: 'Seedlings germinate overnight a bit faster.', text: 'A Hamilton long-tailed bat flutters by. Tiny, fast, rare.' },
    { id: 'karearea', maori: 'Kārearea', common: 'NZ falcon', tier: 'ultra', buff: 'Rats and magpies stay away.', text: 'The kārearea fixes you with a look. Everything else goes quiet.' }
  ];
  N.critter = {};
  N.CRITTERS.forEach(function (c) { c.sprite = 'critters/' + c.id; N.critter[c.id] = c; });

  // Actions the player can pick in a battle
  N.ACTIONS = {
    weed_eater: { label: 'Weed eater', icon: 'ui/tool_weed_eater', tool: true },
    silky_saw: { label: 'Silky saw', icon: 'ui/tool_silky_saw', tool: true },
    loppers: { label: 'Loppers', icon: 'ui/tool_loppers', tool: true },
    spray_bottle: { label: 'Spray bottle', icon: 'ui/tool_spray_bottle', tool: true },
    gel: { label: 'Cut and paste gel', icon: 'ui/tool_gel', tool: true },
    baking_soda: { label: 'Baking soda', icon: 'ui/tool_baking_soda', tool: true },
    hand: { label: 'Pull by hand' },
    trap: { label: 'Set Trap' },
    fence: { label: 'Fence It' },
    scare: { label: 'Scare off' },
    slug_bait: { label: 'Slug bait' },
    cuppa: { label: 'Cuppa break' }
  };
  N.TOOL_FOUND = {
    spray_bottle: 'Found in the chest by the nursery shed.',
    baking_soda: 'Found in a chest in the nursery.',
    silky_saw: 'Found in a chest in the south clearing.',
    loppers: 'Found in a chest by the stream.',
    weed_eater: 'Found in a chest in the open forest.',
    gel: 'Found in a chest in a hidden glade.'
  };

  var WEED_TOOLS = ['weed_eater', 'silky_saw', 'loppers', 'spray_bottle', 'gel', 'baking_soda', 'hand'];
  var PEST_MENU = ['trap', 'fence', 'spray_bottle', 'scare', 'hand', 'slug_bait'];
  var PEST_LABELS = { spray_bottle: 'Biosecurity Spray Down', hand: 'Hand pick' };
  function A(dmg, msg) { return { dmg: dmg, msg: msg }; }
  function SP(msg) { return { spread: msg }; }

  N.ENEMIES = {
    // ---- nursery weeds (in pots) ----
    liverwort: { kind: 'weed', name: 'Liverwort', sprite: 'weeds/liverwort', hp: 1, zone: 'nursery', menu: WEED_TOOLS,
      intro: 'Liverwort is crusting over the pot!', tool: 'baking_soda',
      tip: 'Baking soda, then water less. Overwatering grows it.',
      acts: { baking_soda: A(1, 'You dust the liverwort with baking soda. It shrivels away! Water that pot a little less.') } },
    moss: { kind: 'weed', name: 'Moss', sprite: 'weeds/moss', hp: 1, zone: 'nursery', menu: WEED_TOOLS,
      intro: 'A cushion of moss has taken over this pot!', tool: 'spray_bottle',
      tip: 'Spray bottle. Overwatering grows it.',
      acts: { spray_bottle: A(1, 'You spritz the moss. It browns off and lifts out in one piece!') } },
    oxalis: { kind: 'weed', name: 'Oxalis', sprite: 'weeds/oxalis', hp: 1, zone: 'nursery', menu: WEED_TOOLS,
      intro: 'Oxalis! Cheerful flowers, sneaky bulbs.', tool: 'hand',
      tip: 'Pull by hand and get every bulb. The weed eater scatters them.',
      acts: { hand: A(1, 'You ease it out by hand and dig out every last bulb. Gotcha!'),
        weed_eater: SP('The weed eater flings bulbs everywhere. The oxalis spreads!') } },
    // ---- ngahere weeds ----
    privet: { kind: 'weed', name: 'Privet', sprite: 'weeds/privet', hp: 1, zone: 'ngahere', menu: WEED_TOOLS,
      intro: 'A tall privet shrub is crowding the forest.', tool: 'silky_saw',
      tip: 'Silky saw.',
      acts: { silky_saw: A(1, 'You saw through the privet trunk. Timber!') } },
    woolly_nightshade: { kind: 'weed', name: 'Woolly nightshade', sprite: 'weeds/woolly_nightshade', hp: 1, zone: 'ngahere', menu: WEED_TOOLS,
      intro: 'Woolly nightshade, all soft grey leaves and bad intentions.', tool: 'loppers',
      tip: 'Loppers.',
      acts: { loppers: A(1, 'Snip, snip. The woolly nightshade comes down!') } },
    japanese_honeysuckle: { kind: 'weed', name: 'Japanese honeysuckle', sprite: 'weeds/japanese_honeysuckle', hp: 1, zone: 'ngahere', menu: WEED_TOOLS,
      intro: 'Japanese honeysuckle is strangling the saplings.', tool: 'spray_bottle',
      tip: 'Spray bottle.',
      acts: { spray_bottle: A(1, 'You spray the honeysuckle thoroughly. The vine goes limp.') } },
    barberry: { kind: 'weed', name: 'Barberry', sprite: 'weeds/barberry', hp: 1, zone: 'ngahere', menu: WEED_TOOLS,
      intro: 'Barberry. Prickly, and not even sorry.', tool: 'silky_saw',
      tip: 'Silky saw.',
      acts: { silky_saw: A(1, 'The Silky saw makes short work of the barberry.') } },
    convolvulus: { kind: 'weed', name: 'Convolvulus (bindweed)', sprite: 'weeds/convolvulus', hp: 1, zone: 'ngahere', menu: WEED_TOOLS,
      intro: 'Convolvulus has wound itself around everything.', tool: 'spray_bottle',
      tip: 'Spray bottle. The weed eater chops it into spreading pieces.',
      acts: { spray_bottle: A(1, 'You spray the bindweed. It shrivels back to the root.'),
        weed_eater: SP('The weed eater chops it into a hundred pieces. Every piece regrows. It spreads!') } },
    // ---- rare weeds ----
    moth_plant: { kind: 'weed', name: 'Moth plant', sprite: 'weeds/moth_plant', hp: 2, zone: 'ngahere', menu: WEED_TOOLS,
      intro: 'A moth plant, heavy with fat seed pods.', tool: 'hand, then loppers',
      tip: 'Pick the pods off by hand first, then loppers on the vine. Cut it with pods on and they burst.',
      acts: {
        hand: [{ when: 'full', dmg: 1, msg: 'You carefully pick off every pod and bag them. Now the vine.' }],
        loppers: [{ when: 'full', spread: 'The pods burst and fluffy seeds drift everywhere. The moth plant spreads!' },
          { dmg: 1, msg: 'Loppers through the vine. The moth plant is done!' }]
      } },
    climbing_asparagus: { kind: 'weed', name: 'Climbing asparagus', sprite: 'weeds/climbing_asparagus', hp: 1, zone: 'ngahere', menu: WEED_TOOLS,
      intro: 'Climbing asparagus, thick with orange berries.', tool: 'gel',
      tip: 'Cut and paste gel. The weed eater just spreads it.',
      acts: { gel: A(1, 'You cut the stem and dab it with gel. The asparagus is finished.'),
        weed_eater: SP('The weed eater scatters berries across the ground. It spreads!') } },

    // ---- pests (short fights) ----
    rat: { kind: 'pest', name: 'Rat', sprite: 'pests/rat', hp: 2, menu: PEST_MENU, labels: PEST_LABELS, tool: 'trap',
      intro: 'A rat is after your seeds!', tip: 'Set Trap, every day.',
      acts: { trap: A(1, ['You set a trap with a dab of peanut butter. The rat creeps closer.', 'SNAP! Rat trapped!']) },
      wrong: { fence: 'Rats squeeze through fences like it is nothing.', spray_bottle: 'The rat is unimpressed by a damp nose.', scare: 'The rat just twitches its whiskers.', hand: 'You are not grabbing a rat with your bare hand.', slug_bait: 'The rat eats the slug bait and asks for more.' } },
    possum: { kind: 'pest', name: 'Possum', sprite: 'pests/possum', hp: 2, menu: PEST_MENU, labels: PEST_LABELS, tool: 'trap',
      intro: 'A possum is wrecking the canopy!', tip: 'Set Trap.',
      acts: { trap: A(1, ['You wedge a trap against the trunk. The possum eyes it up.', 'SNAP! One less possum in the ngahere.']) },
      wrong: { fence: 'Possums climb. A fence is a ladder.', scare: 'The possum hisses back. Rude.' } },
    wasp: { kind: 'pest', name: 'Wasp', sprite: 'pests/wasp', hp: 2, menu: PEST_MENU, labels: PEST_LABELS, tool: 'spray_bottle',
      intro: 'A wasp is buzzing about!', tip: 'Biosecurity Spray Down (the spray bottle).',
      acts: { spray_bottle: A(1, ['You give it a Biosecurity Spray Down. It staggers.', 'The wasp drops. Nest problem sorted.']) },
      wrong: { trap: 'Wasps are not interested in traps like that.', fence: 'It flies over the fence.', scare: 'The wasp just gets angrier.' } },
    magpie: { kind: 'pest', name: 'Magpie', sprite: 'pests/magpie', hp: 2, menu: PEST_MENU, labels: PEST_LABELS, tool: 'scare', cost: { scare: 1 },
      intro: 'A magpie swoops!', tip: 'Scare it off. It costs a little energy.',
      acts: { scare: A(1, ['You duck, wave your hat and yell. The magpie wobbles.', 'The magpie flaps off, muttering.']) },
      wrong: { trap: 'It hops over the trap.', fence: 'It simply flies over.' } },
    rabbit: { kind: 'pest', name: 'Rabbit', sprite: 'pests/rabbit', hp: 2, menu: PEST_MENU, labels: PEST_LABELS, tool: 'fence',
      intro: 'A rabbit is nibbling around the nursery!', tip: 'Fence It.',
      acts: { fence: A(1, ['You drag a fence panel into place. The rabbit hops back.', 'Fenced out! The rabbit sulks off.']) },
      wrong: { scare: 'The rabbit just thumps its foot.' } },
    snail: { kind: 'pest', name: 'Snail', sprite: 'pests/snail', hp: 2, menu: PEST_MENU, labels: PEST_LABELS, tool: 'hand, or slug bait',
      intro: 'A snail is munching your seedlings!', tip: 'Hand pick or slug bait.',
      acts: { hand: A(2, 'You pick the snail off by hand and drop it over the fence.'), slug_bait: A(2, 'A pinch of slug bait and the snail slows to a stop.') },
      wrong: { scare: 'The snail is not scared. The snail is never in a hurry.' } },
    myrtle_rust: { kind: 'pest', name: 'Myrtle rust', sprite: 'pests/myrtle_rust', hp: 2, menu: PEST_MENU, labels: PEST_LABELS, tool: 'spray_bottle',
      intro: 'Myrtle rust! Yellow powder on the leaves.', tip: 'Biosecurity Spray Down. Do not rub it around.',
      acts: { spray_bottle: A(1, ['You spray it down carefully, no shaking.', 'The rust is gone. Wash your gear!']) },
      wrong: { hand: null },
      spreadActs: { hand: 'You brush the spores everywhere. Myrtle rust spreads!' } },
    powdery_mildew: { kind: 'pest', name: 'Powdery mildew', sprite: 'pests/powdery_mildew', hp: 2, menu: PEST_MENU, labels: PEST_LABELS, tool: 'spray_bottle',
      intro: 'Powdery mildew has dusted a seedling white.', tip: 'Biosecurity Spray Down. Space the pots out.',
      acts: { spray_bottle: A(1, ['You spray the mildew. It starts to clear.', 'All clean. A bit more space between pots would not hurt.']) },
      wrong: {} },

    // ---- the boss ----
    rat_king: { kind: 'boss', name: 'Rat King', sprite: 'bosses/rat_king', hp: 30, menu: ['trap', 'fence', 'spray_bottle', 'cuppa'], labels: { spray_bottle: 'Biosecurity Spray Down', trap: 'Set Trap' },
      intro: 'The Rat King squares up, bandaged tail stub twitching!', tip: 'Set three traps, then watch the barrage.' }
  };
  // Seed ids for weeds that grow in pots in the nursery
  N.NURSERY_WEEDS = ['liverwort', 'moss', 'oxalis'];

  N.TUTORIAL_TEXT = {
    opening: [
      'Welcome to the nursery. Your job: bring the ngahere back, one seedling at a time.',
      'Tap the ground to walk there. Tap things to use them. That is all the controls.'
    ]
  };
})(window.NQ);
