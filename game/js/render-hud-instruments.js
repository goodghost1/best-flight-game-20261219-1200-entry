// Lit flight instruments, rebuilt screenshot-first after round 1: the
// flight view owns the frame and the instruments hug the edges — slim
// top bar with compass, narrow speed and altitude tapes, fold chips,
// paper/lift/wind strip, mini course chart, radio line, objective,
// active warning lamps and one counter strip along the bottom.

import { CURRENTS, FOLDS } from './config-courses.js';
import { G, approachInfo, fold, goalsDone, inRain, nextRing, terrainHeight } from './state-flight.js';
import { clamp } from './rng.js';
import { H, W, project, roundRect } from './world-projection.js';

const INK = 'rgba(10,16,34,0.78)';
const INK_SOFT = 'rgba(10,16,34,0.58)';
const PAPER = '#fff8e7';
const AMBER = '#ffb703';
const TEAL = '#2ee6c8';
const ROSE = '#ff8fab';
const VIOLET = '#c3a6ff';

export function panel(ctx, x, y, w, h, fill = INK) {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
}

function label(ctx, text, x, y, colour = '#bcd0e8', size = 13, align = 'left') {
  ctx.fillStyle = colour;
  ctx.font = '800 ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function bigNum(ctx, text, x, y, colour = PAPER, size = 34, align = 'left') {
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

// Slim top bar: course, compass tape with heading, dusk clock, score,
// combo flames, stamps. One line of instruments, lit amber on ink.
function drawTopBar(ctx) {
  ctx.fillStyle = 'rgba(10,16,34,0.88)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = 'rgba(255,183,3,0.55)';
  ctx.fillRect(0, 46, W, 2);
  label(ctx, 'FOLDLINE POST', 16, 21, AMBER, 19);
  label(ctx, G.course.name + ' · ' + G.course.place, 16, 39, PAPER, 13);
  // Compass tape centred, heading readout boxed at its heart.
  const cx = 640, hdg = compassHeading();
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - 210, 2, 420, 42); ctx.clip();
  for (let d = -80; d <= 80; d += 10) {
    const val = ((hdg + d) % 360 + 360) % 360;
    const px = cx + d * 2.6;
    const major = val % 30 === 0;
    ctx.strokeStyle = major ? AMBER : 'rgba(255,248,231,0.5)';
    ctx.lineWidth = major ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(px, 44); ctx.lineTo(px, major ? 30 : 36);
    ctx.stroke();
    if (major) {
      const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
      label(ctx, names[val] || String(val).padStart(3, '0'), px, 24,
        names[val] ? AMBER : PAPER, 15, 'center');
    }
  }
  const target = nextRing() || { x: 0, z: G.course.length };
  const bearing = Math.atan2(target.x - G.x, Math.max(40, target.z - G.z)) * 180 / Math.PI;
  const bugX = clamp(cx + bearing * 2.6, cx - 196, cx + 196);
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.moveTo(bugX, 30); ctx.lineTo(bugX + 6, 38); ctx.lineTo(bugX, 46); ctx.lineTo(bugX - 6, 38);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(10,16,34,0.92)';
  roundRect(ctx, cx - 46, 3, 92, 30, 7); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 1.6;
  roundRect(ctx, cx - 46, 3, 92, 30, 7); ctx.stroke();
  bigNum(ctx, String(hdg).padStart(3, '0') + '°', cx, 27, AMBER, 23, 'center');
  // Right cluster: dusk, score, combo, stamps.
  const mm = Math.floor(Math.max(0, G.duskLeft) / 60);
  const ss = Math.floor(Math.max(0, G.duskLeft) % 60);
  label(ctx, 'LAST LIGHT', 884, 17, ROSE, 11, 'center');
  bigNum(ctx, mm + ':' + String(ss).padStart(2, '0'), 884, 40,
    G.duskLeft < 45 ? '#ff5d5d' : PAPER, 25, 'center');
  label(ctx, 'SCORE', 992, 17, '#bcd0e8', 11, 'center');
  bigNum(ctx, G.score.toLocaleString('en-US'), 992, 40, PAPER, 25, 'center');
  label(ctx, 'COMBO', 1106, 17, AMBER, 11, 'center');
  for (let i = 0; i < 5; i++) {
    const fx = 1064 + i * 21, fy = 32;
    ctx.fillStyle = i < G.combo ? (i >= 3 ? '#ff7b54' : AMBER) : 'rgba(255,248,231,0.16)';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 10);
    ctx.quadraticCurveTo(fx + 7, fy - 1, fx + 5, fy + 6);
    ctx.quadraticCurveTo(fx, fy + 10, fx - 5, fy + 6);
    ctx.quadraticCurveTo(fx - 7, fy - 1, fx, fy - 10);
    ctx.fill();
  }
  bigNum(ctx, 'x' + Math.max(1, G.combo), 1186, 40, AMBER, 25);
  label(ctx, 'STAMPS ' + G.stampsWon.size + '/9', 1264, 17, VIOLET, 12.5, 'right');
}

function drawObjective(ctx) {
  const ring = nextRing();
  const text = ring
    ? 'OBJECTIVE · deliver ' + G.lettersDone + '/' + G.course.letters + ' letters · next ring '
      + Math.max(0, Math.round(ring.z - G.z)) + 'm'
    : 'OBJECTIVE · ' + G.lettersDone + '/' + G.course.letters + ' letters home — land on strip 07';
  ctx.font = '800 14px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 28;
  panel(ctx, W / 2 - w / 2, 54, w, 26, INK_SOFT);
  label(ctx, text, W / 2, 72, '#ffe9a8', 14, 'center');
}

function drawRadio(ctx) {
  if (!G.radioLine || G.time > G.radioUntil) return;
  panel(ctx, 14, 54, 336, 58, 'rgba(10,16,34,0.72)');
  label(ctx, '◉ ' + (G.radioWho || 'RADIO'), 26, 73, TEAL, 12.5);
  ctx.fillStyle = PAPER;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  wrapText(ctx, '“' + G.radioLine + '”', 26, 92, 312, 15, 2);
}

// Narrow speed tape on the left edge: big knots, ticks, stall line,
// lift reserve and flap stamina stacked under it.
function drawSpeedTape(ctx) {
  const x = 14, y = 176, w = 106, h = 258;
  panel(ctx, x, y, w, h, INK_SOFT);
  label(ctx, 'SPEED kt', x + w / 2, y + 22, TEAL, 13, 'center');
  bigNum(ctx, String(Math.round(G.speed)), x + w / 2, y + 60, PAPER, 42, 'center');
  const tapeY = y + 74, tapeH = 104;
  ctx.save();
  roundRect(ctx, x + 8, tapeY, w - 16, tapeH, 7); ctx.clip();
  ctx.fillStyle = 'rgba(46,230,200,0.10)';
  ctx.fillRect(x + 8, tapeY, w - 16, tapeH);
  for (let v = Math.floor((G.speed - 60) / 10) * 10; v < G.speed + 70; v += 10) {
    const py = tapeY + tapeH / 2 - (v - G.speed) * 1.05;
    if (py < tapeY || py > tapeY + tapeH) continue;
    ctx.strokeStyle = v < fold().stall ? '#ff5d5d' : 'rgba(255,248,231,0.6)';
    ctx.lineWidth = v % 20 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 12, py); ctx.lineTo(x + (v % 20 === 0 ? 40 : 28), py);
    ctx.stroke();
    if (v % 20 === 0 && py > tapeY + 9 && py < tapeY + tapeH - 4) label(ctx, String(v), x + 46, py + 5, v < fold().stall ? '#ff8a8a' : PAPER, 14);
  }
  if (approachInfo().onFinal) {
    const by = tapeY + tapeH / 2 - (84 - G.speed) * 1.05;
    if (by > tapeY && by < tapeY + tapeH) {
      ctx.fillStyle = '#8be28b';
      ctx.beginPath();
      ctx.moveTo(x + w - 12, by - 7); ctx.lineTo(x + w - 12, by + 7); ctx.lineTo(x + w - 25, by);
      ctx.closePath(); ctx.fill();
      label(ctx, '84', x + 16, by + 5, '#8be28b', 12);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(x + w - 4, tapeY + tapeH / 2 - 8);
  ctx.lineTo(x + w - 4, tapeY + tapeH / 2 + 8);
  ctx.lineTo(x + w - 17, tapeY + tapeH / 2);
  ctx.closePath(); ctx.fill();
  label(ctx, 'STALL ' + fold().stall + ' · TOP ' + fold().topSpeed, x + w / 2, tapeY + tapeH + 20, '#bcd0e8', 11.5, 'center');
  label(ctx, 'LIFT ' + Math.round(G.lift) + '%', x + 12, y + h - 40, ROSE, 12);
  bar(ctx, x + 12, y + h - 34, w - 24, 10, G.lift / 100, ROSE);
  label(ctx, 'FLAP', x + 12, y + h - 10, TEAL, 12);
  bar(ctx, x + 52, y + h - 18, w - 64, 9, G.stamina / 100, TEAL, 0.12);
}

// Narrow altitude tape on the right edge with vario and horizon ball.
function drawAltitudeTape(ctx) {
  const x = W - 120, y = 176, w = 106, h = 258;
  panel(ctx, x, y, w, h, INK_SOFT);
  label(ctx, 'ALTITUDE m', x + w / 2, y + 22, AMBER, 13, 'center');
  bigNum(ctx, String(Math.round(G.y)), x + w / 2, y + 60, PAPER, 42, 'center');
  label(ctx, Math.round(G.y * 3.281) + ' ft', x + w / 2, y + 76, '#bcd0e8', 12, 'center');
  const tapeY = y + 86, tapeH = 92;
  ctx.save();
  roundRect(ctx, x + 8, tapeY, w - 16, tapeH, 7); ctx.clip();
  ctx.fillStyle = 'rgba(255,183,3,0.10)';
  ctx.fillRect(x + 8, tapeY, w - 16, tapeH);
  for (let v = Math.floor((G.y - 90) / 20) * 20; v < G.y + 100; v += 20) {
    const py = tapeY + tapeH / 2 - (v - G.y) * 0.56;
    if (py < tapeY || py > tapeY + tapeH || v < 0) continue;
    ctx.strokeStyle = v < 30 ? '#ff5d5d' : 'rgba(255,248,231,0.6)';
    ctx.lineWidth = v % 40 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + w - 12, py); ctx.lineTo(x + w - (v % 40 === 0 ? 40 : 28), py);
    ctx.stroke();
    if (v % 40 === 0 && py > tapeY + 9 && py < tapeY + tapeH - 4) label(ctx, String(v), x + 16, py + 5, PAPER, 14);
  }
  const groundY = terrainHeight(G.x, G.z);
  const gy = tapeY + tapeH / 2 - (groundY - G.y) * 0.56;
  if (gy > tapeY && gy < tapeY + tapeH) {
    ctx.fillStyle = '#8be28b';
    ctx.fillRect(x + 8, gy, w - 16, 3);
    label(ctx, 'GND', x + w - 16, gy - 5, '#8be28b', 10.5, 'right');
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(x + 4, tapeY + tapeH / 2 - 8);
  ctx.lineTo(x + 4, tapeY + tapeH / 2 + 8);
  ctx.lineTo(x + 17, tapeY + tapeH / 2);
  ctx.closePath(); ctx.fill();
  const vs = G.vspeed;
  label(ctx, 'VARIO m/s', x + 12, tapeY + tapeH + 14, TEAL, 10.5);
  bigNum(ctx, (vs >= 0 ? '+' : '') + vs.toFixed(1), x + w - 12, tapeY + tapeH + 30,
    vs >= 0 ? TEAL : '#ff8a8a', 19, 'right');
  // Artificial horizon ball under the vario.
  const hx = x + w / 2, hy = y + h - 27, hr = 23;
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
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 19, hy); ctx.lineTo(hx - 6, hy); ctx.lineTo(hx, hy + 5);
  ctx.lineTo(hx + 6, hy); ctx.lineTo(hx + 19, hy);
  ctx.stroke();
}

// Mini course chart, top right: current lanes, ring dots, rain, strip,
// rival and plane — the whole sortie on one small lit map.
function drawChart(ctx) {
  const x = W - 196, y = 54, w = 182, h = 112;
  panel(ctx, x, y, w, h, 'rgba(10,16,34,0.66)');
  label(ctx, 'COURSE CHART', x + 10, y + 18, TEAL, 12);
  label(ctx, 'STRIP 07', x + w - 10, y + 18, AMBER, 11.5, 'right');
  const mx = x + 12, my = y + 26, mw = w - 24, mh = h - 36;
  ctx.fillStyle = 'rgba(46,230,200,0.10)';
  roundRect(ctx, mx, my, mw, mh, 6); ctx.fill();
  ctx.fillStyle = 'rgba(42,157,143,0.5)';
  ctx.fillRect(mx + mw * 0.72, my, mw * 0.28, mh);
  const toMap = (wx, wz) => ({
    x: mx + ((wx + 300) / 620) * mw,
    y: my + mh - clamp(wz / G.course.length, 0, 1) * mh,
  });
  for (const id of G.course.currents) {
    const cur = CURRENTS.find((c) => c.id === id);
    ctx.strokeStyle = cur.colour;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const z = (i / 24) * G.course.length;
      const p = toMap(cur.lane + Math.sin(z / (cur.period * 3.4) * Math.PI * 2) * cur.wave * 0.7, z);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const ring of G.rings) {
    const p = toMap(ring.x, ring.z);
    ctx.fillStyle = ring.state === 'hit' ? '#8be28b'
      : ring.state === 'open' ? (ring.kind === 'letter' ? AMBER : TEAL)
      : 'rgba(160,160,170,0.7)';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  for (const cell of G.rain) {
    const a = toMap(cell.x - cell.width / 2, cell.z0);
    const b = toMap(cell.x + cell.width / 2, cell.z1);
    ctx.fillStyle = 'rgba(124,199,255,0.30)';
    ctx.fillRect(a.x, b.y, b.x - a.x, a.y - b.y);
  }
  const strip = toMap(0, G.course.length);
  ctx.fillStyle = PAPER;
  ctx.fillRect(strip.x - 2.5, my + 2, 5, 13);
  const rival = toMap(-64, G.rivalZ);
  ctx.fillStyle = VIOLET;
  ctx.beginPath(); ctx.arc(rival.x, rival.y, 4.4, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'K', rival.x, rival.y + 3.4, '#14213d', 8.5, 'center');
  const me = toMap(G.x, G.z);
  ctx.fillStyle = '#fff8e7';
  ctx.strokeStyle = '#14213d';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(me.x, me.y - 7);
  ctx.lineTo(me.x + 6, me.y + 5);
  ctx.lineTo(me.x, me.y + 2);
  ctx.lineTo(me.x - 6, me.y + 5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

// Fold selector as three lit chips along the bottom left.
function drawFoldChips(ctx) {
  const y = 612;
  FOLDS.forEach((f, i) => {
    const x = 14 + i * 104;
    const active = i === G.foldIndex;
    ctx.fillStyle = active ? f.colour : 'rgba(10,16,34,0.72)';
    roundRect(ctx, x, y, 98, 40, 9); ctx.fill();
    ctx.strokeStyle = active ? 'rgba(255,248,231,0.9)' : 'rgba(255,248,231,0.25)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, x, y, 98, 40, 9); ctx.stroke();
    const cx = x + 20, cy = y + 21, span = 15 * f.span;
    ctx.strokeStyle = active ? '#14213d' : f.colour;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - span, cy + f.sweep * 6);
    ctx.lineTo(cx, cy - 7);
    ctx.lineTo(cx + span, cy + f.sweep * 6);
    ctx.stroke();
    label(ctx, f.key + ' ' + f.name, x + 40, y + 26, active ? '#14213d' : PAPER, 13.5);
  });
}

// Paper integrity, wind and current riding, bottom right.
function drawPaperWind(ctx) {
  const x = W - 330, y = 612, w = 316, h = 40;
  panel(ctx, x, y, w, h, 'rgba(10,16,34,0.72)');
  label(ctx, 'PAPER', x + 12, y + 17, PAPER, 11.5);
  bigNum(ctx, Math.round(G.integrity) + '%', x + 12, y + 36,
    G.integrity > 50 ? '#8be28b' : G.integrity > 28 ? AMBER : '#ff5d5d', 19);
  bar(ctx, x + 74, y + 24, 86, 10, G.integrity / 100, '#8be28b', 0.28);
  const wind = G.course.wind + Math.abs(G.gust) * 14;
  label(ctx, 'WIND ' + String(Math.round((250 + G.gust * 40 + 360) % 360)).padStart(3, '0') + '°·'
    + Math.round(wind) + 'kt', x + 70, y + 17, TEAL, 11.5);
  if (G.inCurrent) {
    ctx.fillStyle = G.inCurrent.colour;
    roundRect(ctx, x + 172, y + 7, 134, 26, 8); ctx.fill();
    label(ctx, 'ON ' + G.inCurrent.id.toUpperCase() + ' CURRENT', x + 239, y + 24, '#14213d', 11.5, 'center');
  } else {
    ctx.fillStyle = 'rgba(255,248,231,0.10)';
    roundRect(ctx, x + 172, y + 7, 134, 26, 8); ctx.fill();
    label(ctx, 'FIND A RIBBON', x + 239, y + 24, '#bcd0e8', 11.5, 'center');
  }
}

// Only the lamps that are lit, centred above the counter strip.
function drawActiveLamps(ctx) {
  const ring = nextRing();
  const lamps = [
    ['STALL', G.speed < fold().stall, '#ff5d5d'],
    ['RAIN', inRain(), '#7cc7ff'],
    ['GUST FRONT', G.gustWarn > 0 || Math.abs(G.gust) > 0.25, AMBER],
    ['FRAGILE ✉', !!(ring && ring.fragile), ROSE],
    ['LAND LIT', approachInfo().onFinal, '#8be28b'],
    ['SLOW TO 84kt', approachInfo().onFinal && G.speed > 92, '#ff8a8a'],
    ['SYNERGY', !!(G.inCurrent && G.synergy), TEAL],
  ].filter(([, on]) => on);
  if (!lamps.length) return;
  const w = lamps.length * 118 - 8;
  let x = (W - w) / 2;
  for (const [text, , colour] of lamps) {
    ctx.fillStyle = colour;
    roundRect(ctx, x, 618, 110, 28, 8); ctx.fill();
    label(ctx, text, x + 55, 637, '#14213d', 13, 'center');
    x += 118;
  }
}

// One counter strip along the very bottom: rings, letters with mail
// icons, next ring, strip distance, goals, rival.
function drawCounters(ctx) {
  const y = 660, h = 60;
  ctx.fillStyle = 'rgba(10,16,34,0.9)';
  ctx.fillRect(0, y, W, h);
  ctx.fillStyle = 'rgba(255,183,3,0.55)';
  ctx.fillRect(0, y, W, 2);
  const ring = nextRing();
  const goals = goalsDone();
  const done = goals.filter((g) => g.done).length;
  const items = [
    ['RINGS', G.ringsHit + '/' + G.course.rings, AMBER],
    ['LETTERS ✉', G.lettersDone + '/' + G.course.letters, '#ffd166'],
    ['NEXT RING', ring ? Math.max(0, Math.round(ring.z - G.z)) + 'm' : 'STRIP', TEAL],
    ['TO STRIP 07', Math.max(0, Math.round((G.course.length - G.z) / 100) / 10) + 'km', PAPER],
    ['POST GOALS', done + '/7 ' + goals.map((g) => (g.done ? '✓' : '○')).join(''), '#8be28b'],
    ['RIVAL ' + G.rivalName, G.rivalRings + '/' + G.course.rings, VIOLET],
  ];
  items.forEach(([name, value, colour], i) => {
    const cx = 118 + i * 208;
    label(ctx, name, cx, y + 20, '#bcd0e8', 11.5, 'center');
    bigNum(ctx, value, cx, y + 48, colour, 25, 'center');
    if (i === 0 || i === 5) {
      // Race bar: your rings against Kirana's, same scale both ends.
      const frac = (i === 0 ? G.ringsHit : G.rivalRings) / G.course.rings;
      ctx.fillStyle = 'rgba(255,248,231,0.18)';
      ctx.fillRect(cx - 52, y + 53, 104, 4);
      ctx.fillStyle = colour;
      ctx.fillRect(cx - 52, y + 53, 104 * clamp(frac, 0, 1), 4);
    }
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,248,231,0.16)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 104, y + 10); ctx.lineTo(cx - 104, y + h - 10);
      ctx.stroke();
    }
  });
}

// Toast under the objective, decision as its red second line — high in
// the frame so it never covers the ring the pilot is threading.
function drawToast(ctx) {
  const showToast = G.toast && G.time < G.toastUntil;
  const showDecision = G.decision && G.time < G.decisionUntil;
  if (!showToast && !showDecision) return;
  ctx.textAlign = 'center';
  const lines = [];
  if (showToast) lines.push([G.toast, AMBER, 30]);
  if (showToast && G.toastSub) lines.push([G.toastSub, PAPER, 16]);
  if (showDecision) lines.push([G.decision, '#ff8a8a', 20]);
  let w = 340;
  for (const [text, , size] of lines) {
    ctx.font = '900 ' + size + 'px system-ui, sans-serif';
    w = Math.max(w, ctx.measureText(text).width + 48);
  }
  const h = lines.reduce((n, [, , size]) => n + size + 9, 14);
  panel(ctx, W / 2 - w / 2, 88, w, h, 'rgba(10,16,34,0.76)');
  let ty = 88;
  for (const [text, colour, size] of lines) {
    ty += size + 7;
    ctx.font = '900 ' + size + 'px system-ui, sans-serif';
    ctx.fillStyle = colour;
    ctx.fillText(text, W / 2, ty);
    ty += 2;
  }
}

function drawGlideSlope(ctx) {
  const info = approachInfo();
  if (!info.onFinal || G.phase !== 'flying') return;
  const idealY = clamp((info.dist - 170) / 10, 6, 110);
  const error = clamp((G.y - idealY) / 46, -1, 1);
  const x = 1086, y = 330;
  panel(ctx, x - 36, y - 104, 72, 208, 'rgba(10,16,34,0.72)');
  label(ctx, 'GLIDE', x, y - 82, TEAL, 12.5, 'center');
  for (let i = -2; i <= 2; i++) {
    ctx.strokeStyle = i === 0 ? '#8be28b' : 'rgba(255,248,231,0.5)';
    ctx.lineWidth = i === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.arc(x, y + i * 32, i === 0 ? 7 : 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = Math.abs(error) < 0.22 ? '#8be28b' : AMBER;
  ctx.beginPath();
  ctx.moveTo(x - 15, y - error * 64);
  ctx.lineTo(x + 15, y - error * 64);
  ctx.lineTo(x, y - error * 64 + 13);
  ctx.closePath(); ctx.fill();
  label(ctx, Math.abs(error) < 0.22 ? 'ON SLOPE' : error > 0 ? 'TOO HIGH' : 'TOO LOW',
    x, y + 92, Math.abs(error) < 0.22 ? '#8be28b' : AMBER, 12, 'center');
  const lat = clamp(G.x / 70, -1, 1);
  panel(ctx, x - 36, y + 110, 72, 36, 'rgba(10,16,34,0.72)');
  label(ctx, 'LOC 07', x, y + 125, TEAL, 11, 'center');
  ctx.strokeStyle = 'rgba(255,248,231,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 24, y + 137); ctx.lineTo(x + 24, y + 137); ctx.stroke();
  ctx.fillStyle = Math.abs(lat) < 0.35 ? '#8be28b' : AMBER;
  ctx.beginPath(); ctx.arc(x + lat * 20, y + 137, 5, 0, Math.PI * 2); ctx.fill();
}

function drawRingArrow(ctx, cam) {
  if (!cam) return;
  const ring = nextRing();
  if (!ring) return;
  const p = project(cam, ring.x, ring.y, ring.z);
  if (!p) return;
  if (p.x > 150 && p.x < 1130 && p.y > 120 && p.y < 600) return;
  const ax = clamp(p.x, 150, 1130);
  const ay = clamp(p.y, 140, 590);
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
  drawRadio(ctx);
  drawChart(ctx);
  drawSpeedTape(ctx);
  drawAltitudeTape(ctx);
  drawFoldChips(ctx);
  drawPaperWind(ctx);
  drawActiveLamps(ctx);
  drawRingArrow(ctx, cam);
  drawGlideSlope(ctx);
  drawCounters(ctx);
  drawToast(ctx);
  if (G.flash > 0) {
    ctx.fillStyle = 'rgba(255,70,60,' + (G.flash * 0.16) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}
