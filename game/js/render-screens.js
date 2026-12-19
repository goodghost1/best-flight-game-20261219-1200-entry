// Title, course briefing, delivery report, crash report and help screens.
// Each sits over the live terrain so even a menu screenshot shows the
// chase view, the aircraft and the rings; each returns its click zones.

import { COURSES, CURRENTS, FOLDS, STAMPS, TITLE_LINE } from './config-courses.js';
import { G, goalsDone } from './state-flight.js';
import { panel, wrapText } from './render-hud-instruments.js';
import { H, W, roundRect } from './world-projection.js';

const PAPER = '#fff8e7';
const AMBER = '#ffb703';
const TEAL = '#2ee6c8';
const ROSE = '#ff8fab';

function text(ctx, s, x, y, size, colour = PAPER, weight = 700, align = 'left') {
  ctx.fillStyle = colour;
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

function button(ctx, x, y, w, h, labelText, primary = false) {
  ctx.fillStyle = primary ? AMBER : 'rgba(255,248,231,0.12)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = primary ? '#fff3d6' : 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  text(ctx, labelText, x + w / 2, y + h / 2 + 8, 21, primary ? '#14213d' : PAPER, 900, 'center');
  return { x, y, w, h, label: labelText };
}

function foldGlyph(ctx, cx, cy, f, scale = 1) {
  const span = 54 * f.span * scale;
  ctx.strokeStyle = f.colour;
  ctx.lineWidth = 5 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - span, cy + f.sweep * 16 * scale);
  ctx.lineTo(cx, cy - 20 * scale);
  ctx.lineTo(cx + span, cy + f.sweep * 16 * scale);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,248,231,0.85)';
  ctx.lineWidth = 2.4 * scale;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 20 * scale);
  ctx.lineTo(cx, cy + 24 * scale);
  ctx.stroke();
}

export function drawTitle(ctx) {
  const buttons = [];
  panel(ctx, 54, 44, 760, 632, 'rgba(11,18,38,0.86)');
  text(ctx, '✉  FOLDLINE POST', 92, 112, 58, AMBER, 900);
  text(ctx, 'a giant paper plane, three folds, five winds, last light', 94, 146, 21, PAPER, 700);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#bcd0e8';
  ctx.textAlign = 'left';
  wrapText(ctx, TITLE_LINE.replace('FOLDLINE POST: ', ''), 94, 178, 680, 23, 2);

  // Mechanic diagram: the three folds with their trade-offs.
  FOLDS.forEach((f, i) => {
    const x = 92 + i * 238, y = 226;
    ctx.fillStyle = 'rgba(255,248,231,0.07)';
    roundRect(ctx, x, y, 222, 128, 12); ctx.fill();
    ctx.strokeStyle = f.colour; ctx.lineWidth = 2;
    roundRect(ctx, x, y, 222, 128, 12); ctx.stroke();
    foldGlyph(ctx, x + 111, y + 44, f, 0.92);
    text(ctx, f.key + ' · ' + f.name, x + 111, y + 94, 22, f.colour, 900, 'center');
    text(ctx, f.tag + ' · stall ' + f.stall + 'kt', x + 111, y + 117, 14.5, PAPER, 700, 'center');
  });

  // The five currents as coloured ribbons with synergy notes.
  text(ctx, 'RIDE THE VISIBLE WIND', 94, 392, 19, TEAL, 900);
  CURRENTS.forEach((cur, i) => {
    const y = 416 + i * 27;
    ctx.strokeStyle = cur.colour;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let px = 0; px <= 190; px += 10) {
      const py = y - 6 + Math.sin(px / 34 + i) * 5;
      if (px === 0) ctx.moveTo(94 + px, py); else ctx.lineTo(94 + px, py);
    }
    ctx.stroke();
    text(ctx, cur.name, 302, y, 15.5, cur.colour, 900);
    text(ctx, cur.note, 302 + ctx.measureText(cur.name).width + 18, y, 14.5, '#bcd0e8', 600);
  });

  text(ctx, 'Thread gold letter rings · clear speed + fold gates · land on strip 07 before dusk.', 94, 574, 17, PAPER, 700);
  text(ctx, 'Arrows / WASD fly · 1 2 3 fold · Space flap · Shift dive · C camera · H help', 94, 602, 15.5, '#bcd0e8', 600);
  buttons.push({ ...button(ctx, 94, 620, 300, 44, '▶  FLY COURSE 1', true), action: 'fly' });
  buttons.push({ ...button(ctx, 414, 620, 300, 44, 'COURSES · ENTER'), action: 'briefing' });

  // Course cards down the right side, over the terrain.
  COURSES.forEach((course, i) => {
    const x = 850, y = 58 + i * 168, w = 376, h = 150;
    panel(ctx, x, y, w, h, i === G.courseIndex ? 'rgba(38,44,80,0.92)' : 'rgba(11,18,38,0.82)');
    text(ctx, course.name, x + 20, y + 36, 21, i === G.courseIndex ? AMBER : PAPER, 900);
    text(ctx, course.place, x + 20, y + 62, 15.5, '#bcd0e8', 600);
    text(ctx, course.rings + ' rings · ' + course.letters + ' letters · wind ' + course.wind + 'kt', x + 20, y + 92, 18, TEAL, 900);
    text(ctx, 'par ' + course.par.toLocaleString('en-US') + ' · dusk ' + Math.floor(course.dusk / 60) + ':' + String(course.dusk % 60).padStart(2, '0')
      + ' · ' + course.currents.length + ' currents' + (course.rainCells ? ' · ' + course.rainCells + ' rain' : ' · dry'), x + 20, y + 120, 15.5, PAPER, 700);
    buttons.push({ x, y, w, h, action: 'course', index: i });
  });
  panel(ctx, 850, 562, 376, 66, 'rgba(11,18,38,0.82)');
  text(ctx, 'click a course, or press 1–3 then Enter', 1038, 590, 15, PAPER, 700, 'center');
  text(ctx, 'stamps ' + G.stampsWon.size + '/9 · best ' + G.best.toLocaleString('en-US'), 1038, 616, 15, '#c3a6ff', 800, 'center');
  return buttons;
}

export function drawBriefing(ctx) {
  const buttons = [];
  const course = G.course;
  panel(ctx, 150, 62, 980, 596, 'rgba(11,18,38,0.90)');
  text(ctx, course.name, 196, 128, 42, AMBER, 900);
  text(ctx, course.place + ' · strip 07 lit · wind ' + course.wind + 'kt', 198, 162, 19, TEAL, 800);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = PAPER;
  ctx.textAlign = 'left';
  wrapText(ctx, course.briefing, 198, 202, 880, 27, 3);

  const stats = [
    [course.rings + '', 'TARGET RINGS'],
    [course.letters + '', 'LETTERS ✉'],
    [course.currents.length + ' / 5', 'WIND CURRENTS'],
    [Math.floor(course.dusk / 60) + ':' + String(course.dusk % 60).padStart(2, '0'), 'TO LAST LIGHT'],
    [course.par.toLocaleString('en-US'), 'PAR SCORE'],
  ];
  stats.forEach(([value, name], i) => {
    const x = 198 + i * 178;
    ctx.fillStyle = 'rgba(255,248,231,0.07)';
    roundRect(ctx, x, 292, 162, 92, 12); ctx.fill();
    text(ctx, value, x + 81, 342, 36, i % 2 ? TEAL : AMBER, 900, 'center');
    text(ctx, name, x + 81, 368, 13.5, '#bcd0e8', 800, 'center');
  });

  text(ctx, 'CURRENTS ON THIS COURSE', 198, 430, 17, TEAL, 900);
  course.currents.forEach((id, i) => {
    const cur = CURRENTS.find((c) => c.id === id);
    const x = 198 + (i % 3) * 300, y = 458 + Math.floor(i / 3) * 34;
    ctx.fillStyle = cur.colour;
    ctx.beginPath(); ctx.arc(x + 8, y - 6, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, cur.name, x + 26, y, 15.5, cur.colour, 900);
  });
  const forecast = 'FORECAST · wind ' + course.wind + 'kt · gust front every ~' + course.gustEvery
    + 's · ' + (course.rainCells ? course.rainCells + ' rain' : 'no rain')
    + ' · 2 refold pads · rival Kirana · strip 07 lit';
  text(ctx, forecast, 198, 532, 15.5, ROSE, 800);
  text(ctx, '“' + course.radio[0][1] + '”', 198, 556, 17, PAPER, 600);
  text(ctx, '— ' + course.radio[0][0], 198, 580, 14.5, TEAL, 800);
  buttons.push({ ...button(ctx, 198, 592, 340, 48, '▶  LAUNCH · ENTER', true), action: 'launch' });
  buttons.push({ ...button(ctx, 562, 592, 260, 48, 'BACK · ESC'), action: 'title' });
  text(ctx, '1 DART fast · 2 GLIDER lift · 3 LOOP turns', 1082, 578, 15.5, '#bcd0e8', 700, 'right');
  return buttons;
}

function reportStats(ctx, x, y, withPar = false) {
  const rows = [
    ['Score', G.score.toLocaleString('en-US')],
    ['Rings threaded', G.ringsHit + ' / ' + G.course.rings],
    ['Letters delivered', G.lettersDone + ' / ' + G.course.letters + ' ✉'],
    ['Best combo', 'x' + Math.max(1, G.bestCombo)],
    ['Currents ridden', G.currentsRidden.size + ' / 5'],
    ['Folds used', G.foldsUsed.size + ' / 3'],
    ['Paper left', Math.round(G.integrity) + '%'],
    ['Sun patches', String(G.stats.patches)],
    ['Stamps', G.stampsWon.size + ' / 9'],
  ];
  if (withPar) {
    const diff = G.score - G.course.par;
    rows.push(['Course par', G.course.par.toLocaleString('en-US')
      + (diff >= 0 ? '  (+' + diff.toLocaleString('en-US') + ')' : '  (' + diff.toLocaleString('en-US') + ')')]);
  }
  rows.forEach(([name, value], i) => {
    const ry = y + i * 31;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,248,231,0.06)';
      roundRect(ctx, x, ry - 24, 430, 32, 7); ctx.fill();
    }
    text(ctx, name, x + 14, ry, 17, '#bcd0e8', 700);
    text(ctx, value, x + 416, ry, 19, PAPER, 900, 'right');
  });
}

function goalsAndStamps(ctx, x, y) {
  text(ctx, 'POST GOALS', x, y, 18, AMBER, 900);
  goalsDone().forEach((goal, i) => {
    const gy = y + 28 + i * 23;
    text(ctx, goal.done ? '☑' : '☐', x, gy, 19, goal.done ? '#8be28b' : '#8fa3bf', 900);
    text(ctx, goal.label, x + 32, gy, 16.5, goal.done ? '#c9f2c9' : PAPER, 700);
  });
  text(ctx, 'STAMPS', x, y + 208, 18, '#c3a6ff', 900);
  STAMPS.forEach((stamp, i) => {
    const sx = x + (i % 3) * 146, sy = y + 222 + Math.floor(i / 3) * 40;
    const won = G.stampsWon.has(stamp.id);
    ctx.fillStyle = won ? 'rgba(195,166,255,0.24)' : 'rgba(255,248,231,0.05)';
    roundRect(ctx, sx, sy, 136, 36, 8); ctx.fill();
    ctx.strokeStyle = won ? '#c3a6ff' : 'rgba(255,248,231,0.16)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, sx, sy, 136, 36, 8); ctx.stroke();
    text(ctx, (won ? '★ ' : '☆ ') + stamp.name, sx + 68, sy + 23, 12.5, won ? PAPER : '#8fa3bf', 900, 'center');
  });
}

export function drawLanded(ctx) {
  const buttons = [];
  panel(ctx, 110, 52, 1060, 616, 'rgba(11,18,38,0.90)');
  text(ctx, '✉  DELIVERY REPORT', 156, 118, 44, AMBER, 900);
  text(ctx, G.course.name + ' · landed on strip 07 with ' + Math.max(0, Math.round(G.duskLeft)) + 's of light left', 158, 152, 19, TEAL, 800);
  // Landing grade seal.
  ctx.beginPath();
  ctx.arc(1046, 138, 62, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,183,3,0.16)'; ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, G.landingGrade, 1046, 162, 72, AMBER, 900, 'center');
  text(ctx, 'LANDING', 1046, 188, 13, PAPER, 900, 'center');
  reportStats(ctx, 156, 212, true);
  goalsAndStamps(ctx, 646, 196);
  // Route progress across the three courses.
  for (let i = 0; i < 3; i++) {
    const nx = 238 + i * 128;
    ctx.strokeStyle = i < G.courseIndex ? TEAL : 'rgba(255,248,231,0.3)';
    ctx.lineWidth = 3;
    if (i < 2) { ctx.beginPath(); ctx.moveTo(nx + 16, 548); ctx.lineTo(nx + 112, 548); ctx.stroke(); }
    ctx.fillStyle = i <= G.courseIndex ? TEAL : 'rgba(255,248,231,0.25)';
    ctx.beginPath(); ctx.arc(nx, 548, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, i < G.courseIndex ? '✓' : String(i + 1), nx, 554, 14, '#101830', 900, 'center');
    text(ctx, ['TERRACE DAWN', 'COASTAL POST', 'LAST LIGHT'][i], nx, 576, 11, PAPER, 700, 'center');
  }
  text(ctx, '1 2 3 choose course', 902, 560, 14.5, '#bcd0e8', 700, 'center');
  const last = G.courseIndex >= COURSES.length - 1;
  buttons.push({
    ...button(ctx, 156, 586, 380, 50, last ? '▶  FLY IT AGAIN · ENTER' : '▶  NEXT COURSE · ENTER', true),
    action: 'next',
  });
  buttons.push({ ...button(ctx, 560, 586, 260, 50, 'REFLY · R'), action: 'refly' });
  buttons.push({ ...button(ctx, 844, 586, 260, 50, 'TITLE · ESC'), action: 'title' });
  return buttons;
}

export function drawCrashed(ctx) {
  const buttons = [];
  panel(ctx, 110, 52, 1060, 616, 'rgba(24,14,34,0.92)');
  text(ctx, '✕  PAPER DOWN', 156, 118, 46, '#ff8a8a', 900);
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillStyle = PAPER;
  ctx.textAlign = 'left';
  wrapText(ctx, G.crashReason, 158, 160, 900, 29, 2);
  text(ctx, G.course.name + ' · ' + G.lettersDone + '/' + G.course.letters + ' letters home', 158, 226, 18, TEAL, 800);
  reportStats(ctx, 156, 268);
  goalsAndStamps(ctx, 646, 242);
  text(ctx, 'LOOP in gusts · GLIDER in thermals · DART with height.', 156, 566, 15.5, ROSE, 800);
  buttons.push({ ...button(ctx, 156, 592, 380, 50, '↻  REFOLD + RETRY · R', true), action: 'refly' });
  buttons.push({ ...button(ctx, 560, 592, 260, 50, 'TITLE · ESC'), action: 'title' });
  return buttons;
}

export function drawHelp(ctx) {
  panel(ctx, 290, 84, 700, 552, 'rgba(11,18,38,0.94)');
  text(ctx, 'HOW TO FLY THE POST', 640, 140, 34, AMBER, 900, 'center');
  const rows = [
    ['← → / A D', 'bank and turn (mouse steer also works)'],
    ['↑ ↓ / W S', 'climb / descend — pitch trades speed for height'],
    ['1 · 2 · 3', 'fold DART (fast) · GLIDER (lift) · LOOP (nimble) · F cycles'],
    ['SPACE', 'flap — spends stamina and lift reserve'],
    ['SHIFT', 'tuck and dive for speed gates'],
    ['Q / E', 'rudder nudge sideways'],
    ['C', 'chase camera / nose camera'],
    ['P · M · H', 'pause · mute · this help'],
    ['ENTER · R · ESC', 'launch / next · refly · title'],
  ];
  rows.forEach(([keys, what], i) => {
    const y = 192 + i * 42;
    ctx.fillStyle = 'rgba(255,183,3,0.14)';
    roundRect(ctx, 340, y - 26, 168, 34, 8); ctx.fill();
    text(ctx, keys, 424, y - 3, 17, AMBER, 900, 'center');
    text(ctx, what, 530, y - 3, 17.5, PAPER, 600);
  });
  text(ctx, 'Ride coloured currents for lift and combo. Gold rings take letters.', 640, 574, 17, TEAL, 800, 'center');
  text(ctx, 'Skim green refold pads low and slow to repair torn paper.', 640, 600, 16, '#8be28b', 700, 'center');
  text(ctx, 'Land on strip 07 under 90kt, centred, before last light.  H to close.', 640, 626, 16, PAPER, 700, 'center');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 440, 272, 400, 176, 'rgba(11,18,38,0.94)');
  text(ctx, 'PAUSED', 640, 340, 44, AMBER, 900, 'center');
  text(ctx, 'P to resume · R to refly · ESC for title', 640, 386, 17, PAPER, 700, 'center');
}
