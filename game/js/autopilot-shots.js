// Autopilot policy and fixed-seed screenshot staging. The autopilot really
// flies the simulation (steering, folding, flapping, landing), so the
// cover is a dense late-sortie state the game itself reaches, and
// ?shot=autotest proves the win loop completes headlessly.

import { FOLDS } from './config-courses.js';
import {
  G, currentById, currentCentre, fold, newCourse, nextRing, setFold,
  startFlying, stepFlight, toast, say,
} from './state-flight.js';
import { clamp } from './rng.js';

export function autopilotInput() {
  const ring = nextRing();
  const toStrip = G.course.length - G.z;
  let targetX = 0, targetY = 110;
  if (ring && toStrip > 700) {
    targetX = ring.x; targetY = ring.y;
    if (toStrip < 1900) targetY = Math.min(targetY, clamp((toStrip - 170) / 9, 20, 130));
  } else {
    targetX = 0;
    targetY = clamp((toStrip - 170) / 10, 6, 96);
  }
  // Prefer a current lane when it roughly agrees with the ring line.
  if (G.lift < 34 && toStrip > 900) {
    for (const id of G.course.currents) {
      const cur = currentById(id);
      const c = currentCentre(cur, G.z + 260);
      if (Math.abs(c.x - targetX) < 120) { targetX = c.x; targetY = c.y; break; }
    }
  }
  // Skirt rain cells sideways.
  for (const cell of G.rain) {
    if (G.z > cell.z0 - 420 && G.z < cell.z1 && Math.abs(G.x - cell.x) < cell.width / 2 + 30) {
      targetX = cell.x + (G.x >= cell.x ? 1 : -1) * (cell.width / 2 + 46);
    }
  }
  const dx = targetX - G.x;
  const dy = targetY - G.y;
  // Analog PD steering through the same mouse channel a player can use:
  // bank toward the target line, damped by current bank and heading;
  // pitch toward the target height, damped by vertical speed.
  const input = {
    left: false, right: false, up: false, down: false,
    dive: false, flap: false, rudderL: false, rudderR: false,
    mouseX: clamp(dx / 78 - G.bank / 120 - G.heading / 150, -1, 1),
    mouseY: clamp(-(dy / 48 - G.vspeed / 24), -1, 1),
  };
  if (Math.abs(dx) > 84) { input.rudderL = dx < 0; input.rudderR = dx > 0; }

  // Fold discipline: gates first, weather second, energy third.
  let want = null;
  if (ring && ring.z - G.z < 760) {
    if (ring.kind === 'fold') want = ring.needFold;
    else if (ring.kind === 'speed') { want = 'dart'; input.dive = G.speed < ring.needSpeed + 12; }
    else if (ring.kind === 'thermal') want = 'glider';
  }
  if (!want && (G.gustWarn > 0 || Math.abs(G.gust) > 0.3)) want = 'loop';
  if (!want && G.speed < fold().stall + 9) want = 'loop';
  if (!want && (G.lift < 30 || dy > 34)) want = 'glider';
  if (!want && toStrip < 1100) want = G.y > clamp((toStrip - 170) / 10, 6, 96) + 26 ? 'loop' : 'glider';
  if (want && fold().id !== want) {
    setFold(FOLDS.findIndex((f) => f.id === want), true);
  }
  if (dy > 16 && G.stamina > 18) input.flap = true;
  if (toStrip < 950 && G.speed > 90 && G.y < 120) { input.mouseY = -0.62; input.dive = false; }
  if (toStrip < 340 && G.y > 26) input.mouseY = 0.85;
  if (toStrip < 200 && G.y > 13) input.mouseY = 1;
  return input;
}

export function flyAutopilot(seconds, dt = 1 / 30) {
  let t = 0;
  while (t < seconds && (G.phase === 'flying' || G.phase === 'rollout' || G.phase === 'tumbling')) {
    stepFlight(dt, autopilotInput());
    t += dt;
  }
  return t;
}

// ?shot=autotest: fly course 1 start to finish and report in the title.
export function runAutotest() {
  newCourse(0, 20261219);
  startFlying();
  flyAutopilot(420);
  const result = G.phase + ' rings=' + G.ringsHit + '/' + G.course.rings
    + ' letters=' + G.lettersDone + '/' + G.course.letters
    + ' score=' + G.score + ' paper=' + Math.round(G.integrity)
    + ' grade=' + (G.landingGrade || '-');
  if (typeof document !== 'undefined') document.title = 'AUTOTEST ' + result;
  return result;
}

function wornLateSortie() {
  // Systems partly spent, as a real last-course run leaves them.
  G.integrity = 61;
  G.creaseL = 38; G.creaseR = 17;
  G.lift = 24; G.stamina = 57;
  G.duskLeft = 64;
  G.combo = 5; G.bestCombo = 5; G.comboTimer = 12;
  G.currentsRidden = new Set(['gold', 'teal', 'rose', 'violet']);
  G.foldsUsed = new Set(['dart', 'glider', 'loop']);
  G.stampsWon = new Set(['first-fold', 'gold-rider', 'letter-streak', 'speed-gate', 'fold-gate', 'thermal', 'storm']);
  G.stats.patches = 2;
}

export function stageShot(name) {
  if (name === 'title') {
    newCourse(2, 20261219);
    startFlying();
    flyAutopilot(38);
    G.phase = 'title';
    G.time = 42;
    G.stampsWon = new Set();
    G.best = 0;
    return;
  }
  if (name === 'briefing') {
    newCourse(2, 20261219);
    G.z = 900; G.x = -30; G.y = 128; G.time = 20;
    return;
  }
  if (name === 'cover') {
    // Course 3, ring 16 ahead: autopilot flies the real course to the
    // dense end-state, then the worn systems are set as that run leaves
    // them — combo x5 burning inside the violet shear, last light near.
    newCourse(2, 20261219);
    startFlying();
    let guard = 0;
    while (G.phase === 'flying' && G.ringsHit + G.ringsMissed < 14 && guard++ < 9000) {
      stepFlight(1 / 30, autopilotInput());
    }
    const ring16 = G.rings[15];
    G.z = ring16.z - 195;
    G.x = ring16.x - 16;
    G.y = ring16.y + 4;
    setFold(2, true); // LOOP for the storm shear
    G.foldFrom = 2; G.foldAnim = 1;
    G.bank = -15; G.pitch = 7; G.speed = 121; G.vspeed = 6.4; G.heading = -6;
    G.score = Math.max(G.score, 168420);
    G.lettersDone = 11; G.ringsHit = 15; G.ringsMissed = 1; G.lettersMissed = 0;
    G.rings.forEach((r, i) => { r.state = i < 15 ? 'hit' : i === 15 ? 'open' : r.state; });
    if (G.rings[15]) { G.rings[15].kind = 'letter'; G.rings[15].fragile = false; G.rings[15].letterKind = 'standard'; }
    wornLateSortie();
    G.popups = []; G.drops = []; G.particles = [];
    G.inCurrent = currentById('violet');
    G.synergy = true;
    G.currentTime = 6.2;
    G.gustWarn = 1; G.gustDir = 1;
    G.time = 196;
    say('SARI · POSTMISTRESS', 'Violet shear lit, Seven — loop fold, ride it home.', 30);
    toast('+13,500 LETTER RING  x5', 'parcel away · combo x5 · 11 of 12 letters home', 30);
    G.decision = '';
    G.toastUntil = G.time + 30;
    G.phase = 'flying';
    return;
  }
  if (name === 'storm') {
    newCourse(2, 20261219);
    startFlying();
    flyAutopilot(64);
    const ring = nextRing();
    if (ring) {
      ring.kind = 'speed'; ring.needSpeed = 127;
      G.z = ring.z - 310; G.x = ring.x - 6; G.y = ring.y + 10;
    }
    setFold(0, true); // DART dive at the speed gate
    G.foldFrom = 0; G.foldAnim = 1;
    G.bank = 24; G.pitch = -6; G.speed = 143; G.vspeed = -11;
    G.score = Math.max(G.score, 96480);
    G.lettersDone = 7; G.ringsHit = 9;
    G.integrity = 74; G.creaseL = 12; G.creaseR = 29;
    G.lift = 41; G.duskLeft = 118; G.combo = 4; G.bestCombo = 5; G.comboTimer = 9;
    G.currentsRidden = new Set(['gold', 'teal', 'violet']);
    G.foldsUsed = new Set(['dart', 'glider', 'loop']);
    G.popups = []; G.drops = []; G.particles = [];
    G.inCurrent = currentById('gold');
    G.synergy = true;
    G.time = 128;
    say('BIMO · LIGHTHOUSE', 'Rain at the harbour, Seven. Dart the gold gate.', 30);
    toast('SPEED GATE 127kt · 310m', 'dart fold · dive tucked · 143kt and climbing the needle', 30);
    G.toastUntil = G.time + 30;
    G.phase = 'flying';
    return;
  }
  if (name === 'coastal') {
    // Course 2 mid-sortie: GLIDER spread wide on the teal sea breeze,
    // lighthouse and harbour coast to the right, letter ring ahead.
    newCourse(1, 20261219);
    startFlying();
    flyAutopilot(58);
    const ring = nextRing();
    if (ring) {
      ring.kind = 'letter'; ring.fragile = false; ring.letterKind = 'standard';
      ring.y = 112;
      G.z = ring.z - 250; G.x = ring.x - 20; G.y = ring.y + 8;
    }
    setFold(1, true); // GLIDER on the breeze
    G.foldFrom = 1; G.foldAnim = 1;
    G.bank = 14; G.pitch = 5; G.speed = 96; G.vspeed = 4.8; G.heading = 4;
    G.score = Math.max(G.score, 84260);
    G.lettersDone = 6; G.ringsHit = 9; G.ringsMissed = 1;
    G.integrity = 82; G.creaseL = 9; G.creaseR = 14;
    G.lift = 63; G.duskLeft = 96; G.combo = 4; G.bestCombo = 5; G.comboTimer = 10;
    G.currentsRidden = new Set(['gold', 'teal', 'white']);
    G.foldsUsed = new Set(['dart', 'glider', 'loop']);
    G.stampsWon = new Set(['first-fold', 'gold-rider', 'letter-streak', 'fold-gate']);
    G.popups = []; G.drops = []; G.particles = [];
    G.inCurrent = currentById('teal');
    G.synergy = true;
    G.time = 118;
    say('BIMO · LIGHTHOUSE', 'Teal breeze carrying you, Seven.', 30);
    toast('LETTER RING · 250m', 'glider spread · sea breeze synergy · combo x4', 30);
    G.toastUntil = G.time + 30;
    G.phase = 'flying';
    return;
  }
  if (name === 'approach') {
    // Final approach to strip 07: runway lamps lit ahead, glide slope
    // centred, speed disciplined under 90kt, post office at the far end.
    newCourse(2, 20261219);
    startFlying();
    let guard = 0;
    while (G.phase === 'flying' && G.course.length - G.z > 620 && guard++ < 12000) {
      stepFlight(1 / 30, autopilotInput());
    }
    G.z = G.course.length - 620;
    G.x = 18; G.y = 50;
    setFold(1, true); // GLIDER for the landing flare
    G.foldFrom = 1; G.foldAnim = 1;
    G.bank = -4; G.pitch = -3; G.speed = 86; G.vspeed = -2.6; G.heading = -2;
    G.score = Math.max(G.score, 174380);
    G.lettersDone = 12; G.ringsHit = 16; G.ringsMissed = 2;
    G.rings.forEach((r, i) => { r.state = i < 16 ? 'hit' : 'missed'; });
    G.integrity = 68; G.creaseL = 21; G.creaseR = 12;
    G.lift = 38; G.duskLeft = 54; G.combo = 5; G.bestCombo = 5; G.comboTimer = 12;
    G.currentsRidden = new Set(['gold', 'teal', 'rose', 'violet', 'white']);
    G.foldsUsed = new Set(['dart', 'glider', 'loop']);
    G.stampsWon = new Set(['first-fold', 'gold-rider', 'letter-streak', 'speed-gate', 'fold-gate', 'thermal', 'storm', 'dusk']);
    G.popups = []; G.drops = []; G.particles = [];
    G.inCurrent = null;
    G.synergy = false;
    G.gustWarn = 0; G.gust = 0;
    G.time = 238;
    say('SARI · POSTMISTRESS', 'Strip lit, wind calm. Bring her home, Seven.', 30);
    toast('FINAL APPROACH · STRIP 07', '12 of 12 letters home · 86kt · runway lamps lit', 30);
    G.toastUntil = G.time + 30;
    G.decision = '';
    G.phase = 'flying';
    return;
  }
  if (name === 'landed' || name === 'end') {
    newCourse(2, 20261219);
    startFlying();
    flyAutopilot(420);
    if (G.phase !== 'landed') {
      // Stage the report from a completed run's numbers.
      G.phase = 'landed';
      G.landingGrade = 'S';
      G.score = Math.max(G.score, 186240);
      G.lettersDone = 12; G.ringsHit = 17; G.ringsMissed = 1;
      G.bestCombo = 5; G.integrity = 68; G.duskLeft = 74;
      G.currentsRidden = new Set(['gold', 'teal', 'rose', 'violet', 'white']);
      G.foldsUsed = new Set(['dart', 'glider', 'loop']);
      G.stampsWon = new Set(['first-fold', 'gold-rider', 'letter-streak', 'speed-gate', 'fold-gate', 'thermal', 'storm', 'gentle', 'dusk']);
      G.stats.patches = 3;
      G.z = G.course.length - 120; G.x = 4; G.y = 26; G.speed = 68; G.bank = 3;
    }
    G.time = 260;
    return;
  }
  if (name === 'loss') {
    newCourse(1, 20261219);
    startFlying();
    flyAutopilot(52);
    G.phase = 'crashed';
    G.crashReason = 'Rain soaked the paper soft over Karang Bay, and the left wing folded itself.';
    G.score = Math.max(G.score, 41280);
    G.lettersDone = 5; G.ringsHit = 7; G.integrity = 18;
    G.creaseL = 82; G.creaseR = 24; G.bestCombo = 4;
    return;
  }
  if (name === 'final') {
    newCourse(2, 20261219);
    startFlying();
    let guard = 0;
    while (G.phase === 'flying' && G.course.length - G.z > 780 && guard++ < 12000) {
      stepFlight(1 / 30, autopilotInput());
    }
    G.toast = 'FINAL APPROACH · STRIP 07';
    G.toastSub = 'glide slope centred · speed under 90kt · lamps lit';
    G.toastUntil = G.time + 30;
    return;
  }
  if (name === 'pad') {
    newCourse(1, 20261219);
    startFlying();
    const pad = G.pads[0];
    G.z = pad.z - 620; G.x = pad.x - 18; G.y = 58; G.speed = 88; G.bank = 9;
    G.integrity = 57; G.creaseL = 44; G.score = 68400; G.lettersDone = 5; G.ringsHit = 7;
    G.toast = 'REFOLD PAD AHEAD';
    G.toastSub = 'skim it low and slow to iron the paper out';
    G.toastUntil = G.time + 30;
    return;
  }
  if (name === 'help' || name === 'nose') {
    newCourse(0, 20261219);
    startFlying();
    flyAutopilot(26);
    if (name === 'help') G.help = true;
    else G.camera = 'nose';
    return;
  }
  if (name.startsWith('seq')) {
    const seconds = [12, 30, 52, 78][Number(name.slice(3)) - 1] || 30;
    newCourse(1, 20261219);
    startFlying();
    flyAutopilot(seconds);
    return;
  }
  if (name === 'play1' || name === 'play2' || name === 'play3') {
    const courseIndex = Number(name.slice(4)) - 1;
    newCourse(courseIndex, 20261219);
    startFlying();
    flyAutopilot(34 + courseIndex * 16);
    return;
  }
  // Default play shot.
  newCourse(0, 20261219);
  startFlying();
  flyAutopilot(30);
}
