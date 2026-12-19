// Lit flight instruments and mission panels: altitude, speed and heading
// tapes, artificial horizon, vario, fold selector lamps, paper integrity,
// lift reserve, goals checklist, course chart, radio line, warning lamps,
// score, combo and the decision prompt. Every screen zone carries a system.

import { CURRENTS, FOLDS } from './config-courses.js';
import { G, approachInfo, fold, goalsDone, inRain, nextRing, terrainHeight } from './state-flight.js';
import { clamp } from './rng.js';
import { H, W, project, roundRect } from './world-projection.js';

const INK = 'rgba(11,18,38,0.82)';
const INK_SOFT = 'rgba(11,18,38,0.66)';
const PAPER = '#fff8e7';
const AMBER = '#ffb703';
const TEAL = '#2ee6c8';
const ROSE = '#ff8fab';
const VIOLET = '#c3a6ff';

export function panel(ctx, x, y, w, h, fill = INK) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.38)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
}

function label(ctx, text, x, y, colour = '#bcd0e8', size = 13, align = 'left') {
  ctx.fillStyle = colour;
  ctx.font = '800 ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function bigNum(ctx, text, x, y, colour = PAPER, size = 38, align = 'left') {
  ctx.fillStyle = colour;
  ctx.font = '900 ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, w, h, frac, colour, warnAt = 0.25) {
  ctx.fillStyle = 'rgba(255,248,231,0.16)';
  roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  const f = clamp(frac, 0, 1);
  ctx.fillStyle = f <= warnAt ? '#ff5d5d' : colour;
  if (f > 0.01) { roundRect(ctx, x, y, Math.max(h, w * f), h, h / 2); ctx.fill(); }
}

export function compassHeading() {
  return Math.round(((70 + G.heading) % 360 + 360) % 360);
}

function drawCompass(ctx) {
  const x = 438, y = 60, w = 404, h = 40;
  panel(ctx, x, y, w, h, INK_SOFT);
  const hdg = compassHeading();
  ctx.save();
  roundRect(ctx, x + 4, y + 4, w - 104, h - 8, 9);
  ctx.clip();
  for (let d = -70; d <= 70; d += 10) {
    const val = ((hdg + d) % 360 + 360) % 360;
    const px = x + (w - 100) / 2 + d * 2.55;
    const major = val % 30 === 0;
    ctx.strokeStyle = major ? AMBER : 'rgba(255,248,231,0.55)';
    ctx.lineWidth = major ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(px, y + h - 8);
    ctx.lineTo(px, y + h - (major ? 20 : 14));
    ctx.stroke();
    if (major) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      label(ctx, names[val] || String(val).padStart(3, '0'), px, y + 19,
        names[val] ? AMBER : PAPER, 15, 'center');
    }
  }
  // Diamond bug: bearing to the next ring (or the strip).
  const target = nextRing() || { x: 0, z: G.course.length };
  const bearing = Math.atan2(target.x - G.x, Math.max(40, target.z - G.z)) * 180 / Math.PI;
  const bugX = clamp(x + (w - 100) / 2 + bearing * 2.55, x + 18, x + w - 118);
  ctx.fillStyle = '#2ee6c8';
  ctx.beginPath();
  ctx.moveTo(bugX, y + 12); ctx.lineTo(bugX + 7, y + 21); ctx.lineTo(bugX, y + 30); ctx.lineTo(bugX - 7, y + 21);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Heading bug and readout.
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(x + (w - 100) / 2 - 8, y + 2);
  ctx.lineTo(x + (w - 100) / 2 + 8, y + 2);
  ctx.lineTo(x + (w - 100) / 2, y + 13);
  ctx.closePath(); ctx.fill();
  bigNum(ctx, String(hdg).padStart(3, '0') + '°', x + w - 14, y + 31, AMBER, 27, 'right');
  label(ctx, 'HDG', x + 14, y + 28, '#bcd0e8', 14);
}

function drawSpeedTape(ctx) {
  const x = 14, y = 122, w = 158, h = 308;
  panel(ctx, x, y, w, h);
  label(ctx, 'SPEED', x + 14, y + 24, TEAL, 15);
  bigNum(ctx, String(Math.round(G.speed)), x + 14, y + 66, PAPER, 46);
  label(ctx, 'kt', x + 102, y + 66, '#bcd0e8', 19);
  // Tape ticks around current speed.
  const tapeY = y + 86, tapeH = 118;
  ctx.save();
  roundRect(ctx, x + 12, tapeY, w - 24, tapeH, 8); ctx.clip();
  ctx.fillStyle = 'rgba(46,230,200,0.08)';
  ctx.fillRect(x + 12, tapeY, w - 24, tapeH);
  for (let v = Math.floor((G.speed - 60) / 10) * 10; v < G.speed + 70; v += 10) {
    const py = tapeY + tapeH / 2 - (v - G.speed) * 1.15;
    if (py < tapeY || py > tapeY + tapeH) continue;
    ctx.strokeStyle = v < fold().stall ? '#ff5d5d' : 'rgba(255,248,231,0.6)';
    ctx.lineWidth = v % 20 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 18, py); ctx.lineTo(x + (v % 20 === 0 ? 58 : 42), py);
    ctx.stroke();
    if (v % 20 === 0) label(ctx, String(v), x + 66, py + 5, v < fold().stall ? '#ff8a8a' : PAPER, 15);
  }
  // Landing speed bug at 84kt while on final approach.
  if (approachInfo().onFinal) {
    const by = tapeY + tapeH / 2 - (84 - G.speed) * 1.15;
    if (by > tapeY && by < tapeY + tapeH) {
      ctx.fillStyle = '#8be28b';
      ctx.beginPath();
      ctx.moveTo(x + w - 30, by - 7); ctx.lineTo(x + w - 30, by + 7); ctx.lineTo(x + w - 44, by);
      ctx.closePath(); ctx.fill();
      label(ctx, '84', x + w - 50, by + 5, '#8be28b', 13, 'right');
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(x + w - 14, tapeY + tapeH / 2 - 8);
  ctx.lineTo(x + w - 14, tapeY + tapeH / 2 + 8);
  ctx.lineTo(x + w - 28, tapeY + tapeH / 2);
  ctx.closePath(); ctx.fill();
  label(ctx, 'STALL ' + fold().stall + 'kt · TOP ' + fold().topSpeed, x + 14, tapeY + tapeH + 22, '#bcd0e8', 12.5);
  // Lift reserve and flap stamina.
  label(ctx, 'LIFT RESERVE', x + 14, y + h - 58, ROSE, 13);
  bar(ctx, x + 14, y + h - 50, w - 28, 13, G.lift / 100, ROSE);
  bigNum(ctx, Math.round(G.lift) + '%', x + w - 14, y + h - 58, ROSE, 17, 'right');
  label(ctx, 'FLAP', x + 14, y + h - 20, TEAL, 13);
  bar(ctx, x + 62, y + h - 29, w - 76, 11, G.stamina / 100, TEAL, 0.12);
}

function drawFoldSelector(ctx) {
  const x = 14, y = 452, w = 158, h = 140;
  panel(ctx, x, y, w, h);
  label(ctx, 'WING FOLD · 1 2 3', x + 12, y + 22, AMBER, 13.5);
  FOLDS.forEach((f, i) => {
    const fy = y + 34 + i * 38;
    const active = i === G.foldIndex;
    ctx.fillStyle = active ? f.colour : 'rgba(255,248,231,0.10)';
    roundRect(ctx, x + 10, fy, w - 20, 32, 8); ctx.fill();
    // Mini wing glyph in the fold's own span.
    const cx = x + 38, cy = fy + 17, span = 24 * f.span;
    ctx.strokeStyle = active ? '#14213d' : f.colour;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - span, cy + f.sweep * 7);
    ctx.lineTo(cx, cy - 8);
    ctx.lineTo(cx + span, cy + f.sweep * 7);
    ctx.stroke();
    label(ctx, f.key + ' ' + f.name, x + 72, fy + 21, active ? '#14213d' : PAPER, 16);
  });
}

function drawAltitudeTape(ctx) {
  const x = W - 172, y = 122, w = 158, h = 308;
  panel(ctx, x, y, w, h);
  label(ctx, 'ALTITUDE', x + 14, y + 24, AMBER, 15);
  bigNum(ctx, String(Math.round(G.y)), x + 14, y + 66, PAPER, 46);
  label(ctx, 'm', x + 108, y + 66, '#bcd0e8', 19);
  label(ctx, Math.round(G.y * 3.281) + ' ft', x + w - 14, y + 24, '#bcd0e8', 14, 'right');
  const tapeY = y + 86, tapeH = 118;
  ctx.save();
  roundRect(ctx, x + 12, tapeY, w - 24, tapeH, 8); ctx.clip();
  ctx.fillStyle = 'rgba(255,183,3,0.08)';
  ctx.fillRect(x + 12, tapeY, w - 24, tapeH);
  for (let v = Math.floor((G.y - 90) / 20) * 20; v < G.y + 100; v += 20) {
    const py = tapeY + tapeH / 2 - (v - G.y) * 0.62;
    if (py < tapeY || py > tapeY + tapeH || v < 0) continue;
    ctx.strokeStyle = v < 30 ? '#ff5d5d' : 'rgba(255,248,231,0.6)';
    ctx.lineWidth = v % 40 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + w - 18, py); ctx.lineTo(x + w - (v % 40 === 0 ? 58 : 42), py);
    ctx.stroke();
    if (v % 40 === 0) label(ctx, String(v), x + 36, py + 5, PAPER, 15);
  }
  // Ground bug: terrain height under the plane on the same tape.
  const groundY = terrainHeight(G.x, G.z);
  const gy = tapeY + tapeH / 2 - (groundY - G.y) * 0.62;
  if (gy > tapeY && gy < tapeY + tapeH) {
    ctx.fillStyle = '#8be28b';
    ctx.fillRect(x + 12, gy, w - 24, 3);
    label(ctx, 'GND', x + 36, gy - 5, '#8be28b', 11);
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(x + 14, tapeY + tapeH / 2 - 8);
  ctx.lineTo(x + 14, tapeY + tapeH / 2 + 8);
  ctx.lineTo(x + 28, tapeY + tapeH / 2);
  ctx.closePath(); ctx.fill();
  // Vario and artificial horizon.
  const vs = G.vspeed;
  label(ctx, 'VARIO', x + 14, tapeY + tapeH + 24, TEAL, 13);
  bigNum(ctx, (vs >= 0 ? '+' : '') + vs.toFixed(1), x + w - 14, tapeY + tapeH + 26,
    vs >= 0 ? TEAL : '#ff8a8a', 22, 'right');
  label(ctx, 'm/s', x + w - 62, tapeY + tapeH + 26, '#bcd0e8', 12, 'right');
  const hx = x + w / 2, hy = y + h - 42, hr = 31;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-G.bank * Math.PI / 180);
  ctx.fillStyle = '#3a6ea5';
  ctx.fillRect(-hr, -hr + G.pitch * 1.1, hr * 2, hr);
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(-hr, G.pitch * 1.1, hr * 2, hr);
  ctx.strokeStyle = PAPER; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-hr, G.pitch * 1.1); ctx.lineTo(hr, G.pitch * 1.1); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,209,102,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 22, hy); ctx.lineTo(hx - 7, hy); ctx.lineTo(hx, hy + 6);
  ctx.lineTo(hx + 7, hy); ctx.lineTo(hx + 22, hy);
  ctx.stroke();
}

function drawPaperAndWind(ctx) {
  const x = W - 172, y = 452, w = 158, h = 140;
  panel(ctx, x, y, w, h);
  label(ctx, 'PAPER', x + 12, y + 22, PAPER, 14);
  bigNum(ctx, Math.round(G.integrity) + '%', x + w - 12, y + 25,
    G.integrity > 50 ? '#8be28b' : G.integrity > 28 ? AMBER : '#ff5d5d', 24, 'right');
  bar(ctx, x + 12, y + 32, w - 24, 13, G.integrity / 100, '#8be28b', 0.28);
  label(ctx, 'CREASE L', x + 12, y + 66, '#bcd0e8', 12);
  bar(ctx, x + 12, y + 71, 62, 9, G.creaseL / 100, '#ff8a8a', 2);
  label(ctx, 'R', x + 88, y + 66, '#bcd0e8', 12);
  bar(ctx, x + 102, y + 71, 44, 9, G.creaseR / 100, '#ff8a8a', 2);
  const wind = G.course.wind + Math.abs(G.gust) * 14;
  label(ctx, 'WIND ' + String(Math.round((250 + G.gust * 40 + 360) % 360)).padStart(3, '0') + '°', x + 12, y + 92, TEAL, 13.5);
  bigNum(ctx, String(Math.round(wind)), x + w - 34, y + 94, TEAL, 24, 'right');
  label(ctx, 'kt', x + w - 12, y + 94, '#bcd0e8', 13, 'right');
  // Gust countdown: a thin bar draining to the next front.
  label(ctx, 'GUST IN', x + 12, y + 104, '#bcd0e8', 11);
  bar(ctx, x + 62, y + 96, 44, 8, clamp(G.gustTimer / G.course.gustEvery, 0, 1), AMBER, 0.18);
  // Current riding readout.
  if (G.inCurrent) {
    ctx.fillStyle = G.inCurrent.colour;
    roundRect(ctx, x + 10, y + 108, w - 20, 25, 8); ctx.fill();
    label(ctx, 'ON ' + G.inCurrent.id.toUpperCase() + ' CURRENT', x + w / 2, y + 130, '#14213d', 12.5, 'center');
  } else {
    ctx.fillStyle = 'rgba(255,248,231,0.10)';
    roundRect(ctx, x + 10, y + 108, w - 20, 25, 8); ctx.fill();
    label(ctx, 'FIND A RIBBON', x + w / 2, y + 125, '#bcd0e8', 12.5, 'center');
  }
}

function drawTopBar(ctx) {
  panel(ctx, 0, -14, W, 66, 'rgba(11,18,38,0.88)');
  label(ctx, 'FOLDLINE POST', 18, 24, AMBER, 21);
  label(ctx, G.course.name + ' · ' + G.course.place, 18, 45, PAPER, 14.5);
  // Dusk countdown, the sortie clock.
  const mm = Math.floor(Math.max(0, G.duskLeft) / 60);
  const ss = Math.floor(Math.max(0, G.duskLeft) % 60);
  label(ctx, 'LAST LIGHT IN', 520, 20, ROSE, 12.5, 'center');
  bigNum(ctx, mm + ':' + String(ss).padStart(2, '0'), 520, 47,
    G.duskLeft < 45 ? '#ff5d5d' : PAPER, 30, 'center');
  label(ctx, 'SCORE', 742, 20, '#bcd0e8', 12.5, 'center');
  bigNum(ctx, G.score.toLocaleString('en-US'), 742, 47, PAPER, 30, 'center');
  // Combo flame meter.
  label(ctx, 'COMBO', 918, 20, AMBER, 12.5, 'center');
  for (let i = 0; i < 5; i++) {
    const cx = 862 + i * 28, cy = 38;
    ctx.fillStyle = i < G.combo ? (i >= 3 ? '#ff7b54' : AMBER) : 'rgba(255,248,231,0.16)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 13);
    ctx.quadraticCurveTo(cx + 9, cy - 2, cx + 6, cy + 8);
    ctx.quadraticCurveTo(cx, cy + 13, cx - 6, cy + 8);
    ctx.quadraticCurveTo(cx - 9, cy - 2, cx, cy - 13);
    ctx.fill();
  }
  bigNum(ctx, 'x' + Math.max(1, G.combo), 1024, 47, AMBER, 30);
  // Combo timer draining under the flames.
  if (G.combo > 0) bar(ctx, 856, 50, 132, 5, clamp(G.comboTimer / 14, 0, 1), AMBER, 0.25);
  label(ctx, 'STAMPS ' + G.stampsWon.size + '/9', 1168, 24, VIOLET, 16, 'center');
  label(ctx, 'BEST ' + Math.max(G.best, G.totalScore + G.score).toLocaleString('en-US'), 1168, 45, '#bcd0e8', 13.5, 'center');
}

function drawWarningLamps(ctx) {
  const ring = nextRing();
  const lamps = [
    ['FOLD ' + fold().name, true, fold().colour],
    ['CURRENT', !!G.inCurrent, TEAL],
    ['STALL', G.speed < fold().stall, '#ff5d5d'],
    ['RAIN', inRain(), '#7cc7ff'],
    ['GUST', G.gustWarn > 0 || Math.abs(G.gust) > 0.25, AMBER],
    ['FRAGILE', !!(ring && ring.fragile), ROSE],
    ['LAND LIT', approachInfo().onFinal, '#8be28b'],
  ];
  const totalW = lamps.length * 104;
  let x = (W - totalW) / 2;
  const y = 606;
  for (const [text, on, colour] of lamps) {
    ctx.fillStyle = on ? colour : 'rgba(11,18,38,0.62)';
    roundRect(ctx, x, y, 96, 25, 7); ctx.fill();
    ctx.strokeStyle = on ? 'rgba(255,248,231,0.8)' : 'rgba(255,248,231,0.18)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, x, y, 96, 25, 7); ctx.stroke();
    label(ctx, text, x + 48, y + 17, on ? '#14213d' : 'rgba(188,208,232,0.55)', 12.5, 'center');
    x += 104;
  }
}

function drawGoals(ctx) {
  const x = 186, y = 452, w = 238, h = 140;
  panel(ctx, x, y, w, h, INK_SOFT);
  const goals = goalsDone();
  const done = goals.filter((g) => g.done).length;
  label(ctx, 'POST GOALS ' + done + '/7', x + 12, y + 22, AMBER, 15);
  goals.forEach((goal, i) => {
    const gy = y + 44 + i * 15.2;
    ctx.strokeStyle = goal.done ? '#8be28b' : 'rgba(255,248,231,0.4)';
    ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.arc(x + 18, gy - 4, 7, 0, Math.PI * 2); ctx.stroke();
    if (goal.done) {
      ctx.fillStyle = '#8be28b';
      ctx.beginPath(); ctx.arc(x + 18, gy - 4, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#14213d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x + 14.5, gy - 4);
      ctx.lineTo(x + 17.5, gy - 1);
      ctx.lineTo(x + 22, gy - 8);
      ctx.stroke();
    }
    label(ctx, goal.label, x + 33, gy, goal.done ? '#c9f2c9' : PAPER, 13.5);
  });
}

function drawChart(ctx) {
  const x = 856, y = 452, w = 238, h = 140;
  panel(ctx, x, y, w, h, INK_SOFT);
  label(ctx, 'COURSE CHART', x + 12, y + 22, TEAL, 15);
  label(ctx, 'STRIP 07 ↑', x + w - 12, y + 22, AMBER, 13, 'right');
  const mx = x + 16, my = y + 34, mw = w - 32, mh = h - 48;
  ctx.fillStyle = 'rgba(46,230,200,0.10)';
  roundRect(ctx, mx, my, mw, mh, 8); ctx.fill();
  // Sea side of the chart.
  ctx.fillStyle = 'rgba(42,157,143,0.5)';
  ctx.fillRect(mx + mw * 0.72, my, mw * 0.28, mh);
  const toMap = (wx, wz) => ({
    x: mx + ((wx + 300) / 620) * mw,
    y: my + mh - clamp(wz / G.course.length, 0, 1) * mh,
  });
  // Current lanes.
  for (const id of G.course.currents) {
    const cur = CURRENTS.find((c) => c.id === id);
    ctx.strokeStyle = cur.colour;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const z = (i / 24) * G.course.length;
      const p = toMap(cur.lane + Math.sin(z / (cur.period * 3.4) * Math.PI * 2) * cur.wave * 0.7, z);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Rings as dots, letters gold, gates their own colours.
  for (const ring of G.rings) {
    const p = toMap(ring.x, ring.z);
    ctx.fillStyle = ring.state === 'hit' ? '#8be28b'
      : ring.state === 'open' ? (ring.kind === 'letter' ? AMBER : TEAL)
      : 'rgba(160,160,170,0.7)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2); ctx.fill();
  }
  // Rain cells and the strip.
  for (const cell of G.rain) {
    const a = toMap(cell.x - cell.width / 2, cell.z0);
    const b = toMap(cell.x + cell.width / 2, cell.z1);
    ctx.fillStyle = 'rgba(124,199,255,0.30)';
    ctx.fillRect(a.x, b.y, b.x - a.x, a.y - b.y);
  }
  for (const pad of G.pads) {
    const p = toMap(pad.x, pad.z);
    ctx.fillStyle = pad.used ? 'rgba(160,170,160,0.7)' : '#8be28b';
    ctx.fillRect(p.x - 3.4, p.y - 3.4, 6.8, 6.8);
  }
  const strip = toMap(0, G.course.length);
  ctx.fillStyle = PAPER;
  ctx.fillRect(strip.x - 3, my + 2, 6, 16);
  // Rival marker.
  const rival = toMap(-64, G.rivalZ);
  ctx.fillStyle = VIOLET;
  ctx.beginPath(); ctx.arc(rival.x, rival.y, 5, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'K', rival.x, rival.y + 4, '#14213d', 9, 'center');
  // Plane marker.
  const me = toMap(G.x, G.z);
  ctx.fillStyle = '#fff8e7';
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(me.x, me.y - 8);
  ctx.lineTo(me.x + 7, me.y + 6);
  ctx.lineTo(me.x, me.y + 2);
  ctx.lineTo(me.x - 7, me.y + 6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

function drawRadio(ctx) {
  if (!G.radioLine || G.time > G.radioUntil) return;
  const x = 14, y = 60, w = 404, h = 54;
  panel(ctx, x, y, w, h, 'rgba(11,18,38,0.78)');
  label(ctx, '◉ ' + (G.radioWho || 'RADIO'), x + 12, y + 20, TEAL, 13);
  ctx.fillStyle = PAPER;
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  wrapText(ctx, '“' + G.radioLine + '”', x + 12, y + 39, w - 24, 16, 1);
}

export function wrapText(ctx, text, x, y, maxW, lineH, maxLines = 4) {
  const words = text.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + lines * lineH);
      lines++;
      if (lines >= maxLines) return lines;
      line = word;
    } else line = test;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineH);
  return lines + 1;
}

function drawCounters(ctx) {
  const y = 640, h = 66;
  panel(ctx, 186, y, 908, h, 'rgba(11,18,38,0.88)');
  const ring = nextRing();
  const items = [
    ['RINGS', G.ringsHit + '/' + G.course.rings, AMBER],
    ['LETTERS ✉', G.lettersDone + '/' + G.course.letters, '#ffd166'],
    ['NEXT RING', ring ? Math.max(0, Math.round(ring.z - G.z)) + 'm' : 'STRIP', TEAL],
    ['TO STRIP 07', Math.max(0, Math.round((G.course.length - G.z) / 100) / 10) + 'km', PAPER],
    ['FOLD', fold().name, fold().colour],
    ['RIVAL ' + G.rivalName, G.rivalRings + '/' + G.course.rings, VIOLET],
  ];
  items.forEach(([name, value, colour], i) => {
    const cx = 186 + 76 + i * 151;
    label(ctx, name, cx, y + 22, '#bcd0e8', 12.5, 'center');
    bigNum(ctx, value, cx, y + 54, colour, 27, 'center');
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,248,231,0.16)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 76, y + 12); ctx.lineTo(cx - 76, y + h - 12);
      ctx.stroke();
    }
  });
}

function drawToastAndDecision(ctx) {
  if (G.toast && G.time < G.toastUntil) {
    ctx.textAlign = 'center';
    ctx.font = '900 34px system-ui, sans-serif';
    const w = Math.max(ctx.measureText(G.toast).width, 320) + 52;
    panel(ctx, W / 2 - w / 2, 138, w, G.toastSub ? 68 : 52, 'rgba(11,18,38,0.78)');
    ctx.fillStyle = AMBER;
    ctx.fillText(G.toast, W / 2, 176);
    if (G.toastSub) {
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.fillStyle = PAPER;
      ctx.fillText(G.toastSub, W / 2, 200);
    }
  }
  if (G.decision && G.time < G.decisionUntil) {
    ctx.font = '900 24px system-ui, sans-serif';
    const w = ctx.measureText(G.decision).width + 44;
    ctx.fillStyle = '#ff5d5d';
    roundRect(ctx, W / 2 - w / 2, 214, w, 37, 10); ctx.fill();
    ctx.fillStyle = '#fff8e7';
    ctx.textAlign = 'center';
    ctx.fillText(G.decision, W / 2, 240);
  }
}

function drawLetterQueue(ctx) {
    panel(ctx, 14, 606, 248, 25, 'rgba(11,18,38,0.78)');
  label(ctx, 'MAIL ' + G.lettersDone + '/' + G.course.letters, 24, 623, AMBER, 12.5);
  const nextLetter = G.rings.find((r) => r.kind === 'letter' && r.state === 'open');
  for (let i = 0; i < G.course.letters; i++) {
    const x = 98 + i * 12.6;
    const delivered = i < G.lettersDone;
    const isNext = i === G.lettersDone + G.lettersMissed && nextLetter;
    ctx.fillStyle = delivered ? '#8be28b'
      : isNext && nextLetter.letterKind === 'fragile' ? '#ff8fab'
      : isNext && nextLetter.letterKind === 'urgent' ? '#ffb703'
      : isNext && nextLetter.letterKind === 'heavy' ? '#b388ff'
      : 'rgba(255,248,231,0.85)';
    ctx.fillRect(x, 613, 12, 9);
    ctx.strokeStyle = delivered ? '#2d6a4f' : '#b5523c';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, 613); ctx.lineTo(x + 6, 618); ctx.lineTo(x + 12, 613);
    ctx.stroke();
  }
}

function drawGlideSlope(ctx) {
  const info = approachInfo();
  if (!info.onFinal || G.phase !== 'flying') return;
  const idealY = clamp((info.dist - 170) / 10, 6, 110);
  const error = clamp((G.y - idealY) / 46, -1, 1);
  const x = 1064, y = 300;
  panel(ctx, x - 34, y - 108, 68, 216, 'rgba(11,18,38,0.78)');
  label(ctx, 'GLIDE', x, y - 84, TEAL, 13, 'center');
  for (let i = -2; i <= 2; i++) {
    ctx.strokeStyle = i === 0 ? '#8be28b' : 'rgba(255,248,231,0.5)';
    ctx.lineWidth = i === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.arc(x, y + i * 34, i === 0 ? 7 : 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = Math.abs(error) < 0.22 ? '#8be28b' : AMBER;
  ctx.beginPath();
  ctx.moveTo(x - 15, y - error * 68);
  ctx.lineTo(x + 15, y - error * 68);
  ctx.lineTo(x, y - error * 68 + 13);
  ctx.closePath(); ctx.fill();
  label(ctx, Math.abs(error) < 0.22 ? 'ON SLOPE' : error > 0 ? 'TOO HIGH' : 'TOO LOW',
    x, y + 96, Math.abs(error) < 0.22 ? '#8be28b' : AMBER, 12.5, 'center');
  // Localizer under the glide plate: lateral offset from centreline.
  const lat = clamp(G.x / 70, -1, 1);
  panel(ctx, x - 34, y + 112, 68, 34, 'rgba(11,18,38,0.78)');
  label(ctx, 'LOC 07', x, y + 126, TEAL, 11, 'center');
  ctx.strokeStyle = 'rgba(255,248,231,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 24, y + 137); ctx.lineTo(x + 24, y + 137); ctx.stroke();
  ctx.fillStyle = Math.abs(lat) < 0.35 ? '#8be28b' : AMBER;
  ctx.beginPath(); ctx.arc(x + lat * 20, y + 137, 5, 0, Math.PI * 2); ctx.fill();
}

function drawObjective(ctx) {
  const ring = nextRing();
  const text = ring && G.lettersDone < G.course.letters
    ? 'OBJECTIVE · deliver ' + G.lettersDone + '/' + G.course.letters + ' letters'
      + (ring ? ' · next ring ' + Math.max(0, Math.round(ring.z - G.z)) + 'm' : '')
    : 'OBJECTIVE · ' + G.lettersDone + '/' + G.course.letters + ' letters home — land on strip 07';
  ctx.font = '800 14.5px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 30;
  panel(ctx, W / 2 - w / 2, 104, w, 27, 'rgba(11,18,38,0.66)');
  label(ctx, text, W / 2, 122, '#ffe9a8', 14.5, 'center');
}

function drawRingArrow(ctx, cam) {
  if (!cam) return;
  const ring = nextRing();
  if (!ring) return;
  const p = project(cam, ring.x, ring.y, ring.z);
  if (!p) return;
  if (p.x > 210 && p.x < 1070 && p.y > 130 && p.y < 560) return;
  const ax = clamp(p.x, 196, 1084);
  const ay = clamp(p.y, 150, 560);
  const angle = Math.atan2(p.y - 360, p.x - 640);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-12, -13); ctx.lineTo(-6, 0); ctx.lineTo(-12, 13);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, Math.max(0, Math.round(ring.z - G.z)) + 'm', ax, ay + 34, '#ffd166', 14, 'center');
}

export function drawHud(ctx, cam) {
  drawTopBar(ctx);
  drawObjective(ctx);
  drawCompass(ctx);
  drawRadio(ctx);
  drawSpeedTape(ctx);
  drawAltitudeTape(ctx);
  drawFoldSelector(ctx);
  drawPaperAndWind(ctx);
  drawGoals(ctx);
  drawChart(ctx);
  drawWarningLamps(ctx);
  drawRingArrow(ctx, cam);
  drawLetterQueue(ctx);
  drawGlideSlope(ctx);
  drawCounters(ctx);
  drawToastAndDecision(ctx);
  if (G.flash > 0) {
    ctx.fillStyle = 'rgba(255,70,60,' + (G.flash * 0.16) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}
