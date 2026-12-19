// Foldline Post content tables: the three wing folds, the five named wind
// currents, the three postal courses (45 rings, 30 letters in all), the
// seven goals checked on every course, and the nine collectible stamps.
// Every number in the entry title is counted from these tables.

export const FOLDS = [
  {
    id: 'dart', key: '1', name: 'DART', tag: 'narrow + fast',
    span: 0.52, sweep: 0.9, cruise: 118, topSpeed: 168, stall: 54,
    lift: 0.55, turn: 0.62, drag: 0.35, climb: 0.5,
    colour: '#ffd166', dark: '#c98a2d',
    blurb: 'Tucked wings. Dives hard, wins speed gates, hates slow turns.',
  },
  {
    id: 'glider', key: '2', name: 'GLIDER', tag: 'wide + lifting',
    span: 1.0, sweep: 0.25, cruise: 82, topSpeed: 112, stall: 38,
    lift: 1.25, turn: 0.85, drag: 0.8, climb: 1.3,
    colour: '#7fe7dc', dark: '#2a9d8f',
    blurb: 'Broad wings. Rides thermals, sips lift, forgives a rough hand.',
  },
  {
    id: 'loop', key: '3', name: 'LOOP', tag: 'curled + nimble',
    span: 0.74, sweep: 0.55, cruise: 96, topSpeed: 132, stall: 44,
    lift: 0.9, turn: 1.45, drag: 0.6, climb: 0.95,
    colour: '#c3a6ff', dark: '#7b5cc9',
    blurb: 'Curled tips. Turns inside a ring, recovers a stall, sheds gusts.',
  },
];

export const CURRENTS = [
  {
    id: 'gold', name: 'GOLD TERRACE CURRENT', colour: '#ffb703',
    glow: 'rgba(255,183,3,0.30)', lift: 6, boost: 26, synergy: 'dart',
    lane: -46, height: 118, wave: 34, period: 900, radius: 34,
    note: 'DART + gold = speed-gate money',
  },
  {
    id: 'teal', name: 'TEAL SEA BREEZE', colour: '#2ee6c8',
    glow: 'rgba(46,230,200,0.28)', lift: 9, boost: 14, synergy: 'glider',
    lane: 88, height: 96, wave: 26, period: 760, radius: 38,
    note: 'GLIDER + teal = free climb',
  },
  {
    id: 'rose', name: 'ROSE THERMAL', colour: '#ff8fab',
    glow: 'rgba(255,143,171,0.30)', lift: 15, boost: 4, synergy: 'glider',
    lane: -8, height: 132, wave: 18, period: 620, radius: 30,
    note: 'a warm column that refills lift',
  },
  {
    id: 'violet', name: 'VIOLET STORM SHEAR', colour: '#b388ff',
    glow: 'rgba(179,136,255,0.32)', lift: 11, boost: 20, synergy: 'loop',
    lane: 34, height: 150, wave: 48, period: 540, radius: 32,
    note: 'LOOP + violet = turn on a coin',
  },
  {
    id: 'white', name: 'WHITE RIDGE LIFT', colour: '#f4f1de',
    glow: 'rgba(244,241,222,0.30)', lift: 14, boost: 8, synergy: 'loop',
    lane: -104, height: 104, wave: 22, period: 980, radius: 36,
    note: 'ridge air over the terrace steps',
  },
];

export const RING_KINDS = {
  letter: { label: 'LETTER RING', colour: '#ffb703', icon: '✉', points: 2700 },
  speed: { label: 'SPEED GATE', colour: '#2ee6c8', icon: '»', points: 2100 },
  fold: { label: 'FOLD GATE', colour: '#b388ff', icon: '◇', points: 2400 },
  thermal: { label: 'THERMAL RING', colour: '#ff8fab', icon: '↑', points: 1800 },
};

export const COURSES = [
  {
    id: 'terrace-dawn', name: 'COURSE 1 · TERRACE DAWN', short: 'TERRACE DAWN',
    place: 'Sawah Post, over the rice steps', rings: 12, letters: 8,
    length: 6800, dusk: 155, wind: 6, gustEvery: 26, rainCells: 0,
    currents: ['gold', 'teal', 'rose'], par: 150000,
    sky: ['#2b3a67', '#7f6a93', '#e88ca0', '#ffd9a0'],
    sun: [0.78, 0.30], sea: 0.35, storm: 0,
    briefing: 'First post of the day. Learn the folds, ride the gold current, put eight letters through their rings and land on the terrace strip.',
    radio: [
      ['SARI · POSTMISTRESS', 'Seven, terrace strip is yours. Gold current runs sweet.'],
      ['SARI · POSTMISTRESS', 'Glider for the rose thermal. Dart only for speed gates.'],
      ['BIMO · LIGHTHOUSE', 'Teal sea breeze right — it carries a glider home.'],
    ],
  },
  {
    id: 'coastal-post', name: 'COURSE 2 · COASTAL POST', short: 'COASTAL POST',
    place: 'Karang Bay, lighthouse to harbour', rings: 15, letters: 10,
    length: 8600, dusk: 185, wind: 11, gustEvery: 19, rainCells: 2,
    currents: ['gold', 'teal', 'violet', 'white'], par: 128000,
    sky: ['#1d3557', '#457b9d', '#e9a87a', '#ffe3b3'],
    sun: [0.16, 0.34], sea: 0.62, storm: 0.35,
    briefing: 'Ten letters along the coast. Rain cells soften paper, the violet shear pays a loop fold, and the harbour strip is short.',
    radio: [
      ['BIMO · LIGHTHOUSE', 'Rain cell at the harbour. Wet paper tears — skirt it.'],
      ['SARI · POSTMISTRESS', 'Fragile parcel aboard. No hard banking, Seven.'],
      ['BIMO · LIGHTHOUSE', 'White ridge lift left if the breeze drops you.'],
    ],
  },
  {
    id: 'last-light', name: 'COURSE 3 · LAST LIGHT STORM', short: 'LAST LIGHT',
    place: 'Gunung Post, home before dark', rings: 18, letters: 12,
    length: 10600, dusk: 220, wind: 17, gustEvery: 14, rainCells: 4,
    currents: ['gold', 'teal', 'rose', 'violet', 'white'], par: 142000,
    sky: ['#191d3a', '#4a3a6b', '#c65d7b', '#ffb703'],
    sun: [0.62, 0.42], sea: 0.48, storm: 1,
    briefing: 'Twelve letters, all five currents, a storm front walking the ridge. Spend lift like money and be on the strip before last light.',
    radio: [
      ['SARI · POSTMISTRESS', 'Storm eye on the ridge. Violet shear lit — loop fold!'],
      ['BIMO · LIGHTHOUSE', 'Lamp turning for you. Land lit, under ninety knots.'],
      ['SARI · POSTMISTRESS', 'Last letters, last light. Bring my bird home.'],
    ],
  },
];

export const GOALS = [
  { id: 'letters', label: 'Deliver every letter', test: (g) => g.lettersDone >= g.course.letters },
  { id: 'rings', label: 'Thread 80% of rings', test: (g) => g.ringsHit >= Math.ceil(g.course.rings * 0.8) },
  { id: 'combo', label: 'Hold combo x5', test: (g) => g.bestCombo >= 5 },
  { id: 'currents', label: 'Ride 3 currents', test: (g) => g.currentsRidden.size >= 3 },
  { id: 'folds', label: 'Use all 3 folds', test: (g) => g.foldsUsed.size >= 3 },
  { id: 'paper', label: 'Land with paper over 50%', test: (g) => g.integrity > 50 },
  { id: 'dusk', label: 'Land before dusk', test: (g) => (g.phase === 'landed' || g.phase === 'rollout') && g.duskLeft > 0 },
];

export const STAMPS = [
  { id: 'first-fold', name: 'FIRST FOLD', hint: 'change wing shape in flight' },
  { id: 'gold-rider', name: 'GOLD RIDER', hint: 'ride the gold current 8s' },
  { id: 'letter-streak', name: 'LETTER STREAK', hint: '4 letters without a miss' },
  { id: 'speed-gate', name: 'SPEED GATE', hint: 'clear a speed gate over 130kt' },
  { id: 'fold-gate', name: 'TRUE FOLD', hint: 'clear a fold gate in its fold' },
  { id: 'thermal', name: 'THERMAL CLIMB', hint: 'gain 120m in one thermal' },
  { id: 'storm', name: 'STORM SHEAR', hint: 'ride violet shear in rain' },
  { id: 'gentle', name: 'GENTLE HANDS', hint: 'land under 72kt, centred' },
  { id: 'dusk', name: 'BEFORE DUSK', hint: 'finish course 3 with light left' },
];

export const TITLE_LINE =
  'FOLDLINE POST: fold 3 wing shapes, ride 5 wind currents, thread 45 rings, ' +
  'deliver 30 letters across 3 courses before dusk, combo x5, 9 stamps';

export const TOTAL_RINGS = COURSES.reduce((n, c) => n + c.rings, 0);
export const TOTAL_LETTERS = COURSES.reduce((n, c) => n + c.letters, 0);
