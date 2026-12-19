// The giant paper plane itself: faceted folded wings that morph between
// the DART, GLIDER and LOOP shapes, crease lines, a postage-stamp decal,
// the letter parcel slung underneath, wingtip streamers, a ground shadow,
// and two fellow post planes keeping station in the distance.

import { FOLDS } from './config-courses.js';
import { G, terrainHeight } from './state-flight.js';
import { clamp, lerp } from './rng.js';
import { poly, project } from './world-projection.js';

function foldShape() {
  const a = FOLDS[G.foldFrom], b = FOLDS[G.foldIndex];
  const t = G.foldAnim;
  const e = t * t * (3 - 2 * t);
  return {
    span: lerp(a.span, b.span, e),
    sweep: lerp(a.sweep, b.sweep, e),
    curl: b.id === 'loop' ? e : a.id === 'loop' ? 1 - e : 0,
    colour: b.colour, dark: b.dark, id: b.id,
  };
}

export function planeScreenPos(cam) {
  const p = project(cam, G.x, G.y, G.z);
  return p || { x: 640, y: 520, s: 12 };
}

export function drawPlaneShadow(ctx, cam) {
  const ground = terrainHeight(G.x, G.z + 40);
  const p = project(cam, G.x, ground + 1, G.z + 55);
  if (!p) return;
  const alt = clamp(G.y - ground, 0, 260);
  const w = clamp(190 - alt * 0.42, 46, 190);
  ctx.fillStyle = 'rgba(20,34,40,' + clamp(0.42 - alt * 0.0011, 0.10, 0.42) + ')';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wing-shaped shadow notch.
  poly(ctx, [
    { x: p.x, y: p.y - w * 0.1 }, { x: p.x - w, y: p.y + w * 0.08 },
    { x: p.x - w * 0.2, y: p.y + w * 0.14 }, { x: p.x, y: p.y + w * 0.05 },
    { x: p.x + w * 0.2, y: p.y + w * 0.14 }, { x: p.x + w, y: p.y + w * 0.08 },
  ], 'rgba(20,34,40,0.20)');
}

function drawOnePlane(ctx, cx, cy, scale, bankDeg, pitchDeg, shape, opts = {}) {
  const bank = bankDeg * Math.PI / 180;
  const bob = Math.sin(G.time * 2.2) * 3 * scale;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(bank * 0.72);
  ctx.scale(scale, scale * (1 - clamp(pitchDeg, -30, 30) * 0.004));
  const span = 196 * shape.span * (shape.id === 'dart' ? 1.38 : 1);
  const sweepY = -16 + shape.sweep * 20;
  const noseY = shape.id === 'dart' ? -66 : -80 - shape.sweep * 16;
  const curl = shape.curl * 34;
  const flapLift = opts.flap ? Math.sin(G.time * 18) * 9 : 0;
  const flex = clamp(Math.abs(bankDeg) / 9, 0, 7) + Math.abs(G.gust || 0) * 5;
  const tipL = { x: -span, y: sweepY - curl - flapLift - flex };
  const tipR = { x: span, y: sweepY - curl - flapLift - flex };
  const nose = { x: 0, y: noseY };
  const tail = { x: 0, y: 46 };
  const shoulderL = { x: -span * 0.3, y: 34 };
  const shoulderR = { x: span * 0.3, y: 34 };
  const keel = { x: 0, y: 30 };

  // Streamers from both wingtips, coloured by fold.
  if (!opts.small) {
    for (const tip of [tipL, tipR]) {
      ctx.strokeStyle = shape.colour;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      for (let i = 1; i <= 5; i++) {
        ctx.lineTo(
          tip.x * (1 + i * 0.035) + Math.sin(G.time * 7 + i * 1.4 + tip.x) * 8,
          tip.y + i * 10,
        );
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Wing facets: sunlit top panels against deep shaded undersides, so
  // the folded aircraft reads at a glance even shrunk to cover size.
  poly(ctx, [nose, tipL, shoulderL], '#f7e8c3');
  poly(ctx, [nose, shoulderR, tipR], '#fffdf2');
  poly(ctx, [shoulderL, tipL, tail], '#a98a5c');
  poly(ctx, [shoulderR, tail, tipR], '#c3a878');
  poly(ctx, [nose, shoulderL, keel], '#e8d5ab');
  poly(ctx, [nose, keel, shoulderR], '#f2e2ba');
  // Keel fin hanging below the spine, tipped in the fold colour.
  poly(ctx, [{ x: -11, y: 26 }, { x: 11, y: 26 }, { x: 0, y: 84 }], '#cbb489');
  poly(ctx, [{ x: 0, y: 26 }, { x: 11, y: 26 }, { x: 0, y: 84 }], '#b39868');
  poly(ctx, [{ x: -6, y: 62 }, { x: 6, y: 62 }, { x: 0, y: 84 }], shape.colour);
  // Stitched seams along both wing panels, dashed like sailcloth.
  if (!opts.small) {
    ctx.strokeStyle = 'rgba(140,105,64,0.55)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(-span * 0.82, sweepY * 0.72);
    ctx.lineTo(-span * 0.16, 26);
    ctx.moveTo(span * 0.82, sweepY * 0.72);
    ctx.lineTo(span * 0.16, 26);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Raised spine ridge from nose to tail, catching the last light.
  poly(ctx, [{ x: -7, y: noseY + 16 }, { x: 7, y: noseY + 16 }, { x: 4, y: 52 }, { x: -4, y: 52 }], '#fff3d6');
  ctx.strokeStyle = 'rgba(110,82,48,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tipL.x, tipL.y); ctx.lineTo(nose.x, nose.y); ctx.lineTo(tipR.x, tipR.y);
  ctx.lineTo(shoulderR.x, shoulderR.y); ctx.lineTo(tail.x, tail.y);
  ctx.lineTo(shoulderL.x, shoulderL.y); ctx.closePath();
  ctx.stroke();
  // Nose tip painted in the fold colour.
  poly(ctx, [{ x: -8, y: noseY + 20 }, { x: 8, y: noseY + 20 }, nose], shape.colour);

  // Fold crease lines, the visible signature of the morph.
  ctx.strokeStyle = 'rgba(120,96,64,0.65)';
  ctx.lineWidth = 2.2;
  const creases = [
    [nose, shoulderL], [nose, shoulderR], [shoulderL, tail], [shoulderR, tail],
    [nose, keel], [keel, tail],
    [{ x: -span * 0.66, y: sweepY * 0.42 }, shoulderL],
    [{ x: span * 0.66, y: sweepY * 0.42 }, shoulderR],
  ];
  ctx.beginPath();
  for (const [a, b] of creases) { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
  ctx.stroke();
  // Coloured fold stripe along each leading edge.
  ctx.strokeStyle = shape.colour;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tipL.x, tipL.y); ctx.lineTo(nose.x, nose.y); ctx.lineTo(tipR.x, tipR.y);
  ctx.stroke();
  ctx.strokeStyle = shape.dark;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tipL.x, tipL.y + 5); ctx.lineTo(nose.x, nose.y + 5); ctx.lineTo(tipR.x, tipR.y + 5);
  ctx.stroke();

  // Curled tips on the LOOP fold.
  if (shape.curl > 0.25) {
    for (const tip of [tipL, tipR]) {
      ctx.strokeStyle = '#fff8e7';
      ctx.lineWidth = 7 * shape.curl;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y - 9 * shape.curl, 11 * shape.curl,
        tip.x < 0 ? Math.PI * 0.4 : Math.PI * 1.1,
        tip.x < 0 ? Math.PI * 1.7 : Math.PI * 0.35, tip.x > 0);
      ctx.stroke();
    }
  }

  // Postage stamp decal on the right wing and a round postmark.
  if (!opts.small) {
    ctx.save();
    ctx.translate(span * 0.48, 16);
    ctx.rotate(0.32);
    ctx.fillStyle = '#fffdf4';
    ctx.fillRect(-25, -31, 50, 62);
    ctx.fillStyle = shape.dark;
    ctx.fillRect(-20, -26, 40, 40);
    ctx.fillStyle = '#fff8e7';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✉', 0, 3);
    ctx.fillStyle = '#8a6d3b';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText('POST 07', 0, 25);
    ctx.restore();
    ctx.strokeStyle = 'rgba(46,64,110,0.92)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-span * 0.44, 14, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(46,64,110,0.95)';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FOLDLINE', -span * 0.44, 12);
    ctx.fillText('AIR POST', -span * 0.44, 25);
  }

  // Damage creases: jagged dark lines growing with wing crease.
  const drawCrease = (side, amount) => {
    if (amount < 8) return;
    ctx.strokeStyle = 'rgba(90,64,40,' + clamp(amount / 110, 0.2, 0.9) + ')';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    let px = side * span * 0.24, py = 6;
    ctx.moveTo(px, py);
    for (let i = 1; i <= 5; i++) {
      px += side * span * 0.11;
      py += 9 + (i % 2 ? 7 : -5);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  };
  if (!opts.small) {
    drawCrease(-1, G.creaseL);
    drawCrease(1, G.creaseR);
  }

  // Synergy glow on the wingtips while riding a matched current.
  if (G.inCurrent && G.synergy) {
    for (const tip of [tipL, tipR]) {
      const glow = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 30);
      glow.addColorStop(0, 'rgba(255,233,168,0.95)');
      glow.addColorStop(1, 'rgba(255,233,168,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(tip.x, tip.y, 30, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Letter parcel slung under the keel on two strings.
  if (!opts.small && G.phase === 'flying') {
    ctx.strokeStyle = 'rgba(70,50,28,0.95)';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-13, 62); ctx.lineTo(-20, 96);
    ctx.moveTo(13, 62); ctx.lineTo(20, 96);
    ctx.stroke();
    ctx.fillStyle = '#f3e2b8';
    ctx.fillRect(-33, 96, 66, 42);
    ctx.strokeStyle = '#b5523c';
    ctx.lineWidth = 3;
    ctx.strokeRect(-33, 96, 66, 42);
    poly(ctx, [{ x: -33, y: 96 }, { x: 0, y: 120 }, { x: 33, y: 96 }], '#e8cf9e');
    ctx.fillStyle = '#9d3b2e';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✉ ' + Math.max(0, G.course.letters - G.lettersDone), 0, 134);
  }
  ctx.restore();
}

export function drawPaperPlane(ctx, cam, input = {}) {
  const shape = foldShape();
  if (G.camera === 'nose') {
    // Nose view: wingtips and spine tip frame the bottom of the screen.
    drawOnePlane(ctx, 640, 706, 1.34, G.bank * 0.4, G.pitch, shape, { small: true });
    return;
  }
  const pos = planeScreenPos(cam);
  const shakeX = G.shake ? Math.sin(G.time * 47) * G.shake * 7 : 0;
  const shakeY = G.shake ? Math.cos(G.time * 53) * G.shake * 5 : 0;
  drawOnePlane(
    ctx, pos.x + shakeX, pos.y - 16 + shakeY, 1.08,
    G.bank, G.pitch, shape, { flap: !!input.flap },
  );
}

export function drawFellowPostPlanes(ctx, cam) {
  const mates = [
    { dx: -150, dy: 34, dz: 560, fold: 0, phase: 0 },
    { dx: 160, dy: 52, dz: 820, fold: 2, phase: 2.4 },
    { dx: -90, dy: 76, dz: 1180, fold: 1, phase: 4.1 },
  ];
  // Rival post plane Kirana on the same route, rose-trimmed.
  const rivalDz = G.rivalZ - G.z;
  if (rivalDz > 50 && rivalDz < 1300 && G.phase === 'flying') {
    const rx = Math.sin(G.rivalZ / 640) * 62;
    const ry = 112 + Math.sin(G.rivalZ / 480) * 26;
    const rp = project(cam, rx, ry, G.rivalZ);
    if (rp) {
      drawOnePlane(ctx, rp.x, rp.y, clamp(rp.s * 0.13, 0.07, 0.42),
        Math.sin(G.time * 0.8) * 16, 0,
        { span: 0.82, sweep: 0.35, curl: 0.4, colour: '#ff8fab', dark: '#c2436b' },
        { small: true });
      if (rivalDz < 700 && rp.y < 320) {
        ctx.font = '800 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const labelText = 'KIRANA · ' + G.rivalRings + ' rings';
        const labelW = ctx.measureText(labelText).width + 16;
        const labelY = rp.y - 34 * clamp(rp.s, 0.4, 1.4);
        ctx.fillStyle = 'rgba(60,16,36,0.78)';
        ctx.beginPath();
        ctx.roundRect(rp.x - labelW / 2, labelY - 15, labelW, 21, 8);
        ctx.fill();
        ctx.fillStyle = '#ffb3c6';
        ctx.fillText(labelText, rp.x, labelY);
      }
    }
  }
  for (const mate of mates) {
    const z = G.z + mate.dz + Math.sin(G.time * 0.4 + mate.phase) * 26;
    const x = G.x + mate.dx + Math.sin(G.time * 0.6 + mate.phase) * 14;
    const y = G.y + mate.dy + Math.sin(G.time * 0.9 + mate.phase) * 6;
    const p = project(cam, x, y, z);
    if (!p) continue;
    const f = FOLDS[mate.fold];
    drawOnePlane(ctx, p.x, p.y, clamp(p.s * 0.11, 0.06, 0.34),
      Math.sin(G.time * 0.7 + mate.phase) * 18, 0,
      { span: f.span, sweep: f.sweep, curl: f.id === 'loop' ? 1 : 0, colour: f.colour, dark: f.dark },
      { small: true });
  }
}
