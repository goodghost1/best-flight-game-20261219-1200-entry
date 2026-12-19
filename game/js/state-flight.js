// Flight model and mission rules for Foldline Post. Pure simulation: no
// DOM, no canvas, so the same module runs in the browser, in the fixed-seed
// screenshot staging, and in a headless autopilot check under Node.
//
// World axes: z runs down-course in metres, x is lateral (sea to the
// right), y is altitude in metres. Speed is kept in knots for the HUD.

import { COURSES, CURRENTS, FOLDS, GOALS, RING_KINDS, STAMPS } from './config-courses.js';
import { clamp, hash2, lerp, makeRng } from './rng.js';

export const G = {
  phase: 'title', // title | briefing | flying | landed | crashed
  courseIndex: 0,
  course: COURSES[0],
  seed: 20261219,
  time: 0,
  paused: false,
  muted: false,
  camera: 'chase', // chase | nose
  help: false,
  best: 0,
  totalScore: 0,
  stampsWon: new Set(),
  events: [],
};

export function fold() { return FOLDS[G.foldIndex]; }
export function currentById(id) { return CURRENTS.find((c) => c.id === id); }

export function currentCentre(cur, z) {
  const t = z / cur.period;
  return {
    x: cur.lane + Math.sin(t * Math.PI * 2) * cur.wave,
    y: cur.height + Math.sin(t * Math.PI * 2 + 1.3) * 16,
  };
}

export function terrainHeight(x, z) {
  if (x > 210) return 0; // open sea
  const ridge = Math.max(0, (-x - 60) / 200);
  const steps = Math.floor(ridge * 7) * 7;
  const swell = Math.sin(z / 640 + x / 210) * 5 + Math.sin(z / 173) * 2.5;
  const coast = x > 120 ? Math.max(0, (210 - x) / 90) : 1;
  return Math.max(0, (6 + steps + swell) * coast);
}

function ringKinds(course) {
  const kinds = [];
  const rest = course.rings - course.letters;
  const pattern = ['speed', 'fold', 'thermal', 'speed', 'fold', 'thermal'];
  for (let i = 0; i < course.letters; i++) kinds.push('letter');
  for (let i = 0; i < rest; i++) kinds.push(pattern[i % pattern.length]);
  // Interleave so letter rings carry the course and gates punctuate it.
  const out = [];
  let li = 0, oi = 0;
  const others = kinds.slice(course.letters);
  while (out.length < course.rings) {
    out.push('letter'); li++;
    if (li % 2 === 0 && oi < others.length) out.push(others[oi++]);
    if (li >= course.letters) { while (oi < others.length) out.push(others[oi++]); break; }
  }
  return out.slice(0, course.rings);
}

export function buildCourse(index, seed) {
  const course = COURSES[index];
  const rng = makeRng(seed + index * 7919);
  const kinds = ringKinds(course);
  const rings = [];
  let x = 0, y = 118;
  for (let i = 0; i < course.rings; i++) {
    const z = 620 + (course.length - 2050) * (i / Math.max(1, course.rings - 1)) + rng() * 90;
    x = clamp(x + (rng() - 0.5) * 118, -142, 142);
    y = clamp(y + (rng() - 0.5) * 56, 78, 192);
    const taper = i >= course.rings - 3 ? [96, 74, 54][i - (course.rings - 3)] : 999;
    y = Math.min(y, taper);
    const kind = kinds[i];
    rings.push({
      i, kind, x, y, z,
      radius: kind === 'letter' ? 36 : 32,
      needFold: kind === 'fold' ? FOLDS[i % 3].id : null,
      needSpeed: kind === 'speed' ? 118 + (i % 3) * 9 : 0,
      fragile: kind === 'letter' && i % 4 === 3,
      letterKind: kind !== 'letter' ? null : i % 4 === 3 ? 'fragile' : i % 5 === 4 ? 'urgent' : i % 6 === 5 ? 'heavy' : 'standard',
      state: 'open', // open | hit | missed | clipped
    });
  }
  const rain = [];
  for (let i = 0; i < course.rainCells; i++) {
    rain.push({
      z0: 1400 + i * (course.length / Math.max(1, course.rainCells)) + rng() * 500,
      z1: 0, x: (rng() - 0.5) * 220, width: 130 + rng() * 70,
    });
    rain[i].z1 = rain[i].z0 + 520 + rng() * 320;
  }
  const patches = [];
  for (let i = 0; i < 4; i++) {
    patches.push({
      z: 1100 + i * (course.length / 4.4) + rng() * 300,
      x: (rng() - 0.5) * 240, y: 84 + rng() * 90, taken: false,
    });
  }
  const pads = [0.36, 0.68].map((frac, i) => ({
    z: course.length * frac + rng() * 240,
    x: (i === 0 ? -1 : 1) * (46 + rng() * 50),
    used: false,
  }));
  return { rings, rain, patches, pads };
}

export function newCourse(index, seed = G.seed) {
  G.courseIndex = clamp(index, 0, COURSES.length - 1);
  G.course = COURSES[G.courseIndex];
  const built = buildCourse(G.courseIndex, seed);
  Object.assign(G, {
    phase: 'briefing', time: 0, paused: false, help: false,
    rings: built.rings, rain: built.rain, patches: built.patches, pads: built.pads,
    x: 0, y: 122, z: 0, heading: 8, bank: 0, pitch: 0,
    speed: 92, vspeed: 0, foldIndex: 1, foldFrom: 1, foldAnim: 1,
    score: 0, combo: 0, bestCombo: 0, comboTimer: 0,
    lettersDone: 0, lettersMissed: 0, ringsHit: 0, ringsMissed: 0,
    integrity: 100, creaseL: 0, creaseR: 0, lift: 82, stamina: 100,
    duskLeft: G.course.dusk, gust: 0, gustWarn: 0, gustDir: 1,
    gustTimer: G.course.gustEvery, inCurrent: null, currentTime: 0,
    currentsRidden: new Set(), foldsUsed: new Set(['glider']),
    currentRideTime: {}, thermalGain: 0, thermalStartY: null,
    letterStreak: 0, radioIndex: 0, radioUntil: 14,
    toast: '', toastSub: '', toastUntil: 0,
    decision: '', decisionUntil: 0,
    landingGrade: '', crashReason: '', shake: 0, flash: 0,
    particles: [], trail: [], events: [], popups: [], drops: [],
    stats: { flaps: 0, folds: 0, gustHits: 0, patches: 0, nearGround: 0 },
    rivalZ: 200, rivalRings: 0, rivalName: 'KIRANA',
    synergy: false, synergyTick: 0, rivalWarnedAhead: false, rivalWarnedBehind: false, stalled: false, called2km: false, called1km: false, goalsAnnounced: new Set(),
  });
  return G;
}

export function startFlying() {
  if (G.phase === 'briefing' || G.phase === 'title') {
    G.phase = 'flying';
    say(G.course.radio[0][0], G.course.radio[0][1], 9);
  }
}

export function say(who, line, secs = 8) {
  G.radioWho = who; G.radioLine = line; G.radioUntil = G.time + secs;
}

export function toast(main, sub = '', secs = 2.6) {
  G.toast = main; G.toastSub = sub; G.toastUntil = G.time + secs;
}

function awardStamp(id) {
  if (G.stampsWon.has(id)) return;
  G.stampsWon.add(id);
  const stamp = STAMPS.find((s) => s.id === id);
  G.events.push({ type: 'stamp', id });
  toast('STAMP · ' + stamp.name, stamp.hint, 3.2);
}

export function setFold(index, silent = false) {
  index = clamp(index, 0, FOLDS.length - 1);
  if (index === G.foldIndex && G.foldAnim >= 1) return;
  G.foldFrom = G.foldIndex;
  G.foldIndex = index;
  G.foldAnim = 0;
  G.foldsUsed.add(FOLDS[index].id);
  G.stats.folds++;
  G.lift = Math.max(0, G.lift - 2);
  if (!silent) {
    G.events.push({ type: 'fold', id: FOLDS[index].id });
    toast('FOLD · ' + FOLDS[index].name, FOLDS[index].blurb, 2.2);
  }
  awardStamp('first-fold');
}

export function nextRing() {
  return G.rings.find((r) => r.state === 'open' && r.z > G.z - 40) || null;
}

export function goalsDone() {
  return GOALS.map((goal) => ({ ...goal, done: goal.test(G) }));
}

function damage(amount, why) {
  G.integrity = clamp(G.integrity - amount, 0, 100);
  G.shake = Math.min(1, G.shake + amount / 26);
  // Rain calls this every step: throttle the sound/flash event so a
  // cell is a steady soak, not sixty alarms a second.
  if (G.time - (G.lastDamageAt || -9) > 0.8) {
    G.lastDamageAt = G.time;
    G.flash = 1;
    G.events.push({ type: 'damage', why, amount });
  }
  if (G.integrity <= 0) crash('The paper tore through — ' + why + '.');
}

export function crash(reason) {
  if (G.phase !== 'flying') return;
  G.phase = 'tumbling';
  G.phaseTimer = 1.35;
  G.crashReason = reason;
  G.events.push({ type: 'crash' });
}

function land() {
  G.phase = 'rollout';
  G.phaseTimer = 1.7;
  const centred = Math.abs(G.x) < 26;
  const gentle = G.speed < 72;
  G.landingGrade = gentle && centred && G.integrity > 70 ? 'S'
    : G.speed < 90 && Math.abs(G.x) < 48 ? 'A'
    : G.speed < 108 ? 'B' : 'C';
  const bonus = { S: 18000, A: 12000, B: 7000, C: 3000 }[G.landingGrade];
  const beatRival = G.ringsHit > G.rivalRings;
  const allGoals = GOALS.every((goal) => goal.test(G));
  G.score += bonus + Math.round(G.duskLeft) * 25 + Math.round(G.integrity) * 40
    + (beatRival ? 6000 : 0) + (allGoals ? 10000 : 0);
  if (allGoals) toast('POSTMASTER’S CHALLENGE +10,000', 'every post goal checked on one sortie', 5);
  else if (beatRival) toast('BEAT KIRANA +6,000', G.ringsHit + ' rings to her ' + G.rivalRings, 5);
  G.totalScore += G.score;
  G.best = Math.max(G.best, G.totalScore);
  if (gentle && centred) awardStamp('gentle');
  if (G.courseIndex === 2 && G.duskLeft > 0) awardStamp('dusk');
  G.events.push({ type: 'landed', grade: G.landingGrade });
  say('SARI · POSTMISTRESS', 'Down safe, Seven. ' + G.lettersDone + ' letters home, grade ' + G.landingGrade + '.', 12);
}

function passRing(ring) {
  const dx = G.x - ring.x, dy = G.y - ring.y;
  const dist = Math.hypot(dx, dy);
  const kind = RING_KINDS[ring.kind];
  if (dist > ring.radius) {
    ring.state = dist < ring.radius + 13 ? 'clipped' : 'missed';
    G.ringsMissed++;
    G.combo = 0; G.comboTimer = 0; G.letterStreak = 0;
    if (ring.kind === 'letter') {
      G.lettersMissed++;
      toast('LETTER MISSED', 'the ring took no parcel — combo snapped', 2.4);
    } else toast(kind.label + ' MISSED', 'combo snapped', 2.0);
    if (ring.state === 'clipped') {
      if (dx < 0) G.creaseL = clamp(G.creaseL + 22, 0, 100);
      else G.creaseR = clamp(G.creaseR + 22, 0, 100);
      damage(5, 'a ring edge creased the wing');
    }
    G.events.push({ type: 'miss', ring });
    return;
  }
  ring.state = 'hit';
  G.ringsHit++;
  G.combo = Math.min(5, G.combo + 1);
  G.bestCombo = Math.max(G.bestCombo, G.combo);
  G.comboTimer = 14;
  let points = kind.points * G.combo;
  let sub = '';
  if (ring.kind === 'letter') {
    if (ring.fragile && Math.abs(G.bank) > 34) {
      points = Math.round(points / 2);
      sub = 'fragile parcel rattled — half points';
      damage(3, 'the fragile parcel swung hard');
    } else if (ring.letterKind === 'urgent' && G.duskLeft > G.course.dusk * 0.35) {
      points += 1500 * G.combo;
      sub = 'urgent letter beat the clock — bonus';
    } else if (ring.letterKind === 'heavy') {
      points += 1200 * G.combo;
      sub = 'heavy parcel delivered — wings breathe again';
    } else sub = 'parcel away, right through the ring';
    G.lettersDone++;
    G.letterStreak++;
    if (G.letterStreak >= 4) awardStamp('letter-streak');
  } else if (ring.kind === 'speed') {
    if (G.speed >= ring.needSpeed) {
      sub = Math.round(G.speed) + 'kt through a ' + ring.needSpeed + 'kt gate';
      if (G.speed >= 130) awardStamp('speed-gate');
    } else { points = Math.round(points / 3); sub = 'too slow for the gate — third points'; }
  } else if (ring.kind === 'fold') {
    if (fold().id === ring.needFold) {
      sub = 'true ' + ring.needFold.toUpperCase() + ' fold through its gate';
      awardStamp('fold-gate');
    } else { points = Math.round(points / 3); sub = 'gate wanted ' + ring.needFold.toUpperCase() + ' — third points'; }
  } else if (ring.kind === 'thermal') {
    G.lift = clamp(G.lift + 26, 0, 100);
    sub = 'warm air — lift reserve refilled';
  }
  if (dist > ring.radius - 9) {
    points += 500;
    sub += ' · threadbare edge +500';
  }
  G.score += points;
  G.popups.push({ x: ring.x, y: ring.y + ring.radius * 0.6, z: ring.z, text: '+' + points.toLocaleString('en-US'), colour: kind.colour, life: 1.6 });
  if (ring.kind === 'letter') {
    G.drops.push({ x: G.x, y: G.y - 6, z: G.z, vy: -2, life: 4 });
  }
  for (const goal of goalsDone()) {
    if (goal.done && goal.id !== 'paper' && goal.id !== 'dusk' && !G.goalsAnnounced.has(goal.id)) {
      G.goalsAnnounced.add(goal.id);
      sub += ' · goal: ' + goal.label.toLowerCase();
    }
  }
  toast('+' + points.toLocaleString('en-US') + ' ' + kind.label + '  x' + G.combo, sub, 2.6);
  G.events.push({ type: 'ring', ring, points });
  burst(G.x, G.y, G.z, kind.colour, 26);
}

export function burst(x, y, z, colour, n) {
  for (let i = 0; i < n; i++) {
    const a = hash2(i * 31 + Math.floor(G.time * 10), n) * Math.PI * 2;
    G.particles.push({
      x, y, z, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9 + 4, vz: -6,
      life: 1.1, colour, size: 2 + hash2(i, n * 7) * 3,
    });
  }
}

// input: {left,right,up,down,dive,flap,rudderL,rudderR,mouseX,mouseY}
export function stepFlight(dt, input = {}) {
  if (G.paused) return;
  if (G.phase === 'rollout' || G.phase === 'tumbling') {
    G.time += dt;
    G.phaseTimer -= dt;
    if (G.phase === 'rollout') {
      G.speed = Math.max(0, G.speed - dt * 34);
      G.z += G.speed * 0.514 * dt * 1.22;
      G.bank *= Math.exp(-dt * 3);
      G.pitch *= Math.exp(-dt * 3);
      G.y = 9;
      if (G.speed > 18 && Math.floor(G.time * 11) !== Math.floor((G.time - dt) * 11)) {
        G.particles.push({
          x: G.x + (hash2(Math.floor(G.time * 11), 4) - 0.5) * 22, y: 8, z: G.z - 14,
          vx: (hash2(Math.floor(G.time * 11), 9) - 0.5) * 9, vy: 5, vz: -16,
          life: 0.9, colour: '#d9c8a4', size: 4,
        });
      }
    } else {
      G.bank += dt * 190;
      G.pitch -= dt * 60;
      G.speed = Math.max(0, G.speed - dt * 60);
      G.z += G.speed * 0.514 * dt;
      G.y = Math.max(terrainHeight(G.x, G.z) + 2, G.y - dt * 16);
      G.shake = Math.max(G.shake, 0.55);
    }
    for (const part of G.particles) {
      part.x += part.vx * dt; part.y += part.vy * dt; part.z += part.vz * dt; part.life -= dt;
    }
    G.particles = G.particles.filter((part) => part.life > 0);
    if (G.phaseTimer <= 0) {
      G.phase = G.phase === 'rollout' ? 'landed' : 'crashed';
      if (G.phase === 'landed') G.events.push({ type: 'report' });
    }
    return;
  }
  if (G.phase !== 'flying') return;
  G.time += dt;
  G.duskLeft -= dt;
  const f = fold();
  G.foldAnim = Math.min(1, G.foldAnim + dt / 0.55);

  // --- steering: bank rolls the heading, pitch trades speed for height
  // Held keys are gentler than full mouse deflection so a keyboard pilot
  // can hold a line through a ring without oscillating around it.
  const rollIn = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 0.62
    + (input.mouseX ? clamp(input.mouseX, -1, 1) * 0.9 : 0);
  const pitchIn = ((input.up ? 1 : 0) - (input.down ? 1 : 0)) * 0.78
    + (input.mouseY ? clamp(-input.mouseY, -1, 1) * 0.8 : 0);
  const creaseBias = (G.creaseR - G.creaseL) / 100 * 7;
  const bankTarget = rollIn * 52 * f.turn + creaseBias + G.gust * 16;
  G.bank = lerp(G.bank, bankTarget, 1 - Math.exp(-dt * (Math.abs(rollIn) > 0.05 ? 3.2 : 4.6)));
  G.heading += G.bank * dt * 0.74 * f.turn;
  G.heading = ((G.heading + 540) % 360) - 180;
  const pitchTarget = pitchIn * 24 - (input.dive ? 26 : 0);
  G.pitch = lerp(G.pitch, pitchTarget, 1 - Math.exp(-dt * 2.6));
  const rudder = (input.rudderR ? 1 : 0) - (input.rudderL ? 1 : 0);
  G.x += (Math.sin(G.heading * Math.PI / 180) * G.speed * 0.52 + G.bank * 0.26 + rudder * 13 + G.gust * 9) * dt;
  G.x = clamp(G.x, -300, 320);

  // --- wind currents: ride one for lift, boost and combo ticks
  let riding = null;
  for (const id of G.course.currents) {
    const cur = currentById(id);
    const c = currentCentre(cur, G.z);
    if (Math.hypot(G.x - c.x, G.y - c.y) < cur.radius) { riding = cur; break; }
  }
  if (riding) {
    const synergy = fold().id === riding.synergy;
    G.inCurrent = riding;
    G.synergy = synergy;
    G.currentTime += dt;
    if (!G.currentsRidden.has(riding.id)) G.events.push({ type: 'current', synergy });
    if (!G.currentsRidden.has(riding.id) && G.time > G.toastUntil) {
      toast('RIDING ' + riding.name.toUpperCase(),
        synergy ? 'synergy fold — lift, boost and combo time' : 'fold ' + riding.synergy.toUpperCase() + ' pays synergy here', 2.6);
    }
    G.currentsRidden.add(riding.id);
    G.currentRideTime[riding.id] = (G.currentRideTime[riding.id] || 0) + dt;
    const approachCalm = clamp((G.course.length - 650 - G.z) / 950, 0, 1);
    G.vspeed += (riding.lift * (synergy ? 1.35 : 1) * approachCalm + G.pitch * 0.75 - G.vspeed) * dt * 1.6;
    G.speed = lerp(G.speed, f.cruise + riding.boost * (synergy ? 1.45 : 1), dt * 0.8);
    G.lift = clamp(G.lift + dt * (riding.id === 'rose' ? 9 : 2.4), 0, 100);
    G.comboTimer = Math.max(G.comboTimer, 6);
    if (synergy) {
      G.synergyTick = (G.synergyTick || 0) + dt;
      if (G.synergyTick >= 4) {
        G.synergyTick = 0;
        const tick = 250 * Math.max(1, G.combo);
        G.score += tick;
        G.popups.push({ x: G.x, y: G.y + 16, z: G.z + 60, text: 'SYNERGY +' + tick, colour: riding.colour, life: 1.3 });
      }
    }
    if (riding.id === 'gold' && G.currentRideTime.gold >= 8) awardStamp('gold-rider');
    if (riding.id === 'violet' && inRain()) awardStamp('storm');
    if (riding.id === 'rose') {
      if (G.thermalStartY === null) G.thermalStartY = G.y;
      if (G.y - G.thermalStartY >= 120) awardStamp('thermal');
    }
  } else {
    if (G.inCurrent && G.inCurrent.id === 'rose') G.thermalStartY = null;
    G.inCurrent = null;
    G.synergy = false;
    G.currentTime = 0;
  }

  // --- energy: pitch, flap, dive, drag, stall
  const flap = input.flap && G.stamina > 4 && G.lift > 1;
  if (flap) {
    G.vspeed += 26 * dt;
    G.stamina = Math.max(0, G.stamina - dt * 30);
    G.lift = Math.max(0, G.lift - dt * 3.2);
    G.stats.flaps++;
    if (Math.floor(G.time * 6) !== Math.floor((G.time - dt) * 6)) {
      G.events.push({ type: 'flap' });
    }
  } else G.stamina = clamp(G.stamina + dt * 17, 0, 100);
  const climbRate = G.pitch * 0.78 * f.climb;
  if (!riding) G.vspeed = lerp(G.vspeed, climbRate - (f.lift < 0.7 ? 3.5 : 0.8), dt * 1.9);
  else G.vspeed += climbRate * dt * 0.7;
  const heavyDrag = (() => { const r = nextRing(); return r && r.letterKind === 'heavy' ? 7 : 0; })();
  const speedTarget = f.cruise - heavyDrag - G.pitch * 1.02 + (input.dive ? 44 : 0)
    + (flap ? 5 : 0) - Math.abs(G.bank) * 0.16;
  if (!riding) G.speed = lerp(G.speed, clamp(speedTarget, 30, f.topSpeed + 34), dt * (0.55 + f.drag * 0.4));
  const stalled = G.speed < f.stall;
  if (stalled) {
    G.vspeed -= dt * 34;
    G.bank += Math.sin(G.time * 9) * dt * 26;
    if (fold().id === 'loop') G.speed += dt * 17; // curled tips bite again
    G.decision = 'STALL — nose down or fold LOOP';
    G.decisionUntil = G.time + 0.4;
  }
  G.y += G.vspeed * dt;
  G.y = Math.min(G.y, 330);
  G.z += G.speed * 0.514 * dt * 1.22;
  G.lift = clamp(G.lift - dt * (0.55 + Math.max(0, G.pitch) * 0.045), 0, 100);
  if (G.lift <= 0) G.vspeed -= dt * 9;

  // --- gusts with a telegraphed warning
  G.gustTimer -= dt;
  if (G.gustTimer < 3 && G.gustTimer > 0 && G.gustWarn === 0) {
    G.gustWarn = 1;
    G.gustDir = hash2(Math.floor(G.z), G.courseIndex) > 0.5 ? 1 : -1;
    toast('GUST FRONT ' + (G.gustDir > 0 ? '→' : '←'), 'fold LOOP or lean into it', 2.4);
    G.events.push({ type: 'gustwarn' });
  }
  if (G.gustTimer <= 0) {
    G.gust = G.gustDir * (0.6 + G.course.wind / 22);
    G.gustTimer = G.course.gustEvery * (0.75 + hash2(Math.floor(G.time), 3) * 0.6);
    G.gustWarn = 0;
    G.stats.gustHits++;
    if (fold().id !== 'loop') damage(1.2 + G.course.wind / 14, 'a gust front wrenched the wing');
    else {
      G.score += 1000;
      G.popups.push({ x: G.x, y: G.y + 18, z: G.z + 70, text: 'GUST SHED +1,000', colour: '#b388ff', life: 1.5 });
    }
    G.events.push({ type: 'gust' });
  }
  G.gust = lerp(G.gust, 0, dt * 0.9);
  // Leaves streaming sideways telegraph the front.
  if ((G.gustWarn || Math.abs(G.gust) > 0.3) && Math.floor(G.time * 9) !== Math.floor((G.time - dt) * 9)) {
    G.particles.push({
      x: G.x - G.gustDir * 90, y: G.y + (hash2(Math.floor(G.time * 9), 7) - 0.5) * 50,
      z: G.z + 120, vx: G.gustDir * 55, vy: 4, vz: -20,
      life: 1.8, colour: '#a7c957', size: 3.4,
    });
  }

  // --- rain softens paper
  if (inRain()) {
    damage(dt * 1.7, 'rain soaked the paper soft');
    G.speed = lerp(G.speed, G.speed - 6, dt);
    G.decision = 'RAIN CELL — paper softening, climb out';
    G.decisionUntil = G.time + 0.4;
  }

  // --- rings, patches, combo decay
  for (const ring of G.rings) {
    if (ring.state === 'open' && G.z >= ring.z) passRing(ring);
  }
  for (const patch of G.patches) {
    if (!patch.taken && Math.abs(G.z - patch.z) < 26
      && Math.hypot(G.x - patch.x, G.y - patch.y) < 30) {
      patch.taken = true;
      G.integrity = clamp(G.integrity + 16, 0, 100);
      G.creaseL = Math.max(0, G.creaseL - 30);
      G.creaseR = Math.max(0, G.creaseR - 30);
      G.stats.patches++;
      toast('SUN PATCH +16 PAPER', 'creases ironed out in warm air', 2.4);
      G.events.push({ type: 'patch' });
      burst(patch.x, patch.y, patch.z, '#ffe9a8', 18);
    }
  }
  // Refold pads: skim one low and slow to iron the paper out.
  for (const pad of G.pads) {
    if (!pad.used && Math.abs(G.z - pad.z) < 90 && Math.abs(G.x - pad.x) < 44
      && G.y < terrainHeight(pad.x, pad.z) + 34 && G.speed < 102) {
      pad.used = true;
      G.integrity = clamp(G.integrity + 26, 0, 100);
      G.creaseL = 0; G.creaseR = 0;
      G.lift = clamp(G.lift + 22, 0, 100);
      G.stats.patches++;
      toast('REFOLD PAD +26 PAPER', 'creases ironed, lift topped up', 2.8);
      G.events.push({ type: 'patch' });
      burst(pad.x, G.y, pad.z, '#8be28b', 22);
    }
  }
  if (G.comboTimer > 0) {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0 && G.combo > 0) { G.combo = 0; }
  }

  // Rival callout when Kirana pulls ahead or falls behind on rings.
  const rivalGap = G.rivalRings - G.ringsHit;
  if (rivalGap >= 3 && !G.rivalWarnedAhead) {
    G.rivalWarnedAhead = true;
    say('KIRANA · RIVAL POST', 'Three rings up, Seven. Catch me if the paper holds!', 7);
  } else if (rivalGap <= -3 && !G.rivalWarnedBehind) {
    G.rivalWarnedBehind = true;
    say('SARI · POSTMISTRESS', 'You are three rings clear of Kirana. Bring it home.', 7);
  }
  const fragileNext = nextRing();
  if (fragileNext && fragileNext.fragile && fragileNext.z - G.z < 520 && !fragileNext.warned) {
    fragileNext.warned = true;
    say('SARI · POSTMISTRESS', 'Fragile parcel next, Seven. Wings level through the ring.', 7);
  }

  // Strip distance calls on final.
  const toStrip = G.course.length - G.z;
  if (toStrip < 2100 && toStrip > 1900 && !G.called2km) {
    G.called2km = true;
    say('SARI · POSTMISTRESS', 'Strip 07 two kilometres, Seven. Lamps lit, wind steady.', 7);
  } else if (toStrip < 1050 && toStrip > 850 && !G.called1km) {
    G.called1km = true;
    say('BIMO · LIGHTHOUSE', 'One kilometre. Glider, under ninety, centre the localizer.', 7);
  }

  // --- radio rotation and decision prompts
  if (G.time > G.radioUntil && G.radioIndex < G.course.radio.length - 1) {
    G.radioIndex++;
    say(G.course.radio[G.radioIndex][0], G.course.radio[G.radioIndex][1], 11);
  }
  // First-course tutorial prompts, in the order a new pilot meets them.
  if (G.courseIndex === 0 && G.time > G.decisionUntil) {
    const hint = G.z < 420 ? '← → BANK · ↑ ↓ PITCH · 1 2 3 FOLD'
      : G.z < 1050 ? 'THREAD THE GOLD LETTER RING'
      : G.z < 1750 ? 'RIDE A COLOURED CURRENT FOR LIFT'
      : G.z < 2500 ? 'SPACE FLAP · SHIFT DIVE FOR SPEED GATES'
      : '';
    if (hint) { G.decision = hint; G.decisionUntil = G.time + 0.5; }
  }
  const ring = nextRing();
  if (ring && ring.z - G.z < 170 && ring.z > G.z && !ring.beeped) {
    ring.beeped = true;
    G.events.push({ type: 'approach' });
  }
  if (ring && ring.z - G.z < 420 && G.time > G.decisionUntil) {
    if (ring.kind === 'fold' && fold().id !== ring.needFold) {
      G.decision = 'FOLD ' + ring.needFold.toUpperCase() + ' FOR THE GATE';
      G.decisionUntil = G.time + 0.5;
    } else if (ring.kind === 'speed' && G.speed < ring.needSpeed) {
      G.decision = 'DIVE — gate wants ' + ring.needSpeed + 'kt';
      G.decisionUntil = G.time + 0.5;
    } else if (G.lift < 20) {
      G.decision = 'LIFT LOW — find rose thermal or teal breeze';
      G.decisionUntil = G.time + 0.5;
    }
  }
  if (G.y < terrainHeight(G.x, G.z) + 24 && G.z < G.course.length - 900 && G.time > G.decisionUntil) {
    G.decision = 'LOW — climb or flap before the terraces';
    G.decisionUntil = G.time + 0.5;
  }

  // --- ground, sea and the landing strip
  const ground = terrainHeight(G.x, G.z);
  const onStrip = G.z > G.course.length - 260 && Math.abs(G.x) < 62;
  if (G.y <= ground + 3 || (onStrip && G.y <= 11)) {
    if (onStrip && G.speed < 118 && G.vspeed > -26) { G.y = 9; land(); }
    else if (G.x > 210) crash('Ditched in the bay — wet letters, brave pilot.');
    else if (onStrip) crash('Came in too hot and folded the nose on the strip.');
    else crash('Clipped the terrace steps and crumpled.');
    return;
  }
  if (G.y < ground + 22) {
    G.stats.nearGround++;
    G.vspeed += dt * 7; // ground effect cushion
  }
  if (G.z > G.course.length + 700) {
    crash('Overshot the strip into the dark beyond the post office.');
    return;
  }
  if (G.duskLeft <= 0) {
    G.duskLeft = 0;
    crash('Last light went. A paper plane cannot fly by memory.');
    return;
  }

  // Torn paper sheds bits when integrity is low.
  if (G.integrity < 38 && Math.floor(G.time * 7) !== Math.floor((G.time - dt) * 7)) {
    G.particles.push({
      x: G.x, y: G.y, z: G.z, vx: (hash2(Math.floor(G.time * 7), 5) - 0.5) * 8,
      vy: -3, vz: -14, life: 1.4, colour: '#f3e2b8', size: 3,
    });
  }

  // --- rival post plane flying the same route on her own line
  const rivalSpeed = 45 + G.courseIndex * 4 + Math.sin(G.time / 17) * 7;
  G.rivalZ = Math.min(G.course.length, G.rivalZ + rivalSpeed * dt);
  G.rivalRings = Math.floor((G.rivalZ / G.course.length) * G.course.rings);

  // --- particles and wingtip trail
  for (const p of G.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const pop of G.popups) { pop.y += dt * 9; pop.life -= dt; }
  G.popups = G.popups.filter((pop) => pop.life > 0);
  for (const drop of G.drops) {
    drop.vy = Math.max(drop.vy - dt * 14, -13);
    drop.y += drop.vy * dt;
    drop.x += Math.sin(G.time * 2.4 + drop.z) * dt * 4;
    drop.life -= dt;
  }
  G.drops = G.drops.filter((drop) => drop.life > 0 && drop.y > terrainHeight(drop.x, drop.z) + 2);
  G.trail.push({ x: G.x, y: G.y, z: G.z, fold: fold().id, t: G.time });
  if (G.trail.length > 90) G.trail.shift();
  G.shake = Math.max(0, G.shake - dt * 2.2);
  G.flash = Math.max(0, G.flash - dt * 2.6);
}

export function inRain() {
  return G.rain.some((r) => G.z > r.z0 && G.z < r.z1 && Math.abs(G.x - r.x) < r.width / 2);
}

export function approachInfo() {
  const dist = G.course.length - G.z;
  return { dist, onFinal: dist < 1100, stripX: 0 };
}

newCourse(0);
G.phase = 'title';
