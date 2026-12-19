// Sky, sun, clouds, distant volcano, patchwork rice terraces, coast and
// sea, river, villages, windmills, lighthouse and the landing strip.
// Everything is drawn from the simulation state with a fixed hash, so a
// screenshot and a played course show the same recognisable terrain.

import { G, terrainHeight } from './state-flight.js';
import { clamp, hash2, lerp } from './rng.js';
import { H, W, poly, project } from './world-projection.js';

const FIELD_SETS = [
  ['#79a75f', '#8fb573', '#b5c48a', '#678f57', '#87ab68', '#c2bd8d', '#719a5c', '#a9b47e'],
  ['#6f9e6a', '#84b07a', '#a8bf8d', '#5d8a63', '#7ba873', '#bfc493', '#67936b', '#9db183'],
  ['#5f7f5e', '#718f66', '#93a87c', '#4f7057', '#68855f', '#a8a87e', '#5b7d5c', '#87997a'],
];
const TERRACE = ['#386641', '#6a994e', '#a7c957', '#dde5b6', '#7fb069', '#588157', '#95b46a'];

export function drawSky(ctx, cam) {
  const sky = G.course.sky;
  const grad = ctx.createLinearGradient(0, 0, 0, cam.horizon + 190);
  grad.addColorStop(0, sky[0]);
  grad.addColorStop(0.42, sky[1]);
  grad.addColorStop(0.72, sky[2]);
  grad.addColorStop(1, sky[3]);
  ctx.fillStyle = grad;
  ctx.fillRect(-80, -80, W + 160, H + 160);

  // Sun disc with a warm halo, sinking as dusk runs down.
  const duskT = 1 - clamp(G.duskLeft / G.course.dusk, 0, 1);
  const sunX = W * G.course.sun[0];
  const sunY = H * G.course.sun[1] + duskT * 120;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,236,190,0.95)');
  halo.addColorStop(0.18, 'rgba(255,183,3,0.55)');
  halo.addColorStop(1, 'rgba(255,140,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fillStyle = '#ffb703';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sunX, sunY, 23, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9a8';
  ctx.fill();

  // Early stars pricking through the dusk up high.
  if (G.courseIndex >= 1) {
    for (let i = 0; i < 46; i++) {
      const sx = hash2(i, 515) * W;
      const sy = hash2(i, 616) * cam.horizon * 0.52;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(G.time * 1.7 + i * 2.3));
      ctx.fillStyle = 'rgba(255,248,231,' + (0.5 * tw).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(sx, sy, hash2(i, 717) > 0.85 ? 2.1 : 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawVolcano(ctx, cam);
  drawClouds(ctx, cam);
  drawBirds(ctx);
}

function drawVolcano(ctx, cam) {
  const base = cam.horizon + 26;
  const drift = -G.x * 0.12 - G.heading * 1.4;
  // Far ridge silhouette, paler and higher, for aerial depth.
  poly(ctx, [
    { x: -80, y: base }, { x: 180 + drift * 0.5, y: base - 168 },
    { x: 430 + drift * 0.5, y: base - 96 }, { x: 700 + drift * 0.5, y: base - 150 },
    { x: 980 + drift * 0.5, y: base - 82 }, { x: 1360, y: base - 120 },
    { x: 1360, y: base },
  ], 'rgba(96,102,150,0.42)');
  // Far ridge left, volcano centre-left, headland right over the sea.
  poly(ctx, [
    { x: -80, y: base }, { x: 120 + drift, y: base - 118 },
    { x: 330 + drift, y: base - 62 }, { x: 520 + drift, y: base },
  ], 'rgba(58,72,110,0.72)');
  poly(ctx, [
    { x: 300 + drift, y: base }, { x: 486 + drift, y: base - 132 },
    { x: 540 + drift, y: base - 142 }, { x: 742 + drift, y: base },
  ], 'rgba(44,54,92,0.88)');
  poly(ctx, [
    { x: 486 + drift, y: base - 132 }, { x: 540 + drift, y: base - 142 },
    { x: 566 + drift, y: base - 168 }, { x: 512 + drift, y: base - 158 },
  ], 'rgba(255,214,165,0.9)');
  // Smoke plume curling from the crater.
  ctx.strokeStyle = 'rgba(244,241,222,0.55)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const px = 514 + drift + t * 150 + Math.sin(t * 9 + G.time * 0.4) * 10;
    const py = base - 140 - t * 58;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  poly(ctx, [
    { x: 880 + drift, y: base }, { x: 1080 + drift, y: base - 74 },
    { x: 1360, y: base - 30 }, { x: 1360, y: base },
  ], 'rgba(52,74,96,0.66)');
}

function drawClouds(ctx, cam) {
  for (let i = 0; i < 17; i++) {
    const seed = hash2(i * 17, G.courseIndex * 31 + 7);
    const layer = i % 3;
    const speed = 3 + layer * 5;
    let cx = ((seed * 1800 - G.time * speed - G.x * (0.1 + layer * 0.12)) % 1600 + 1600) % 1600 - 160;
    const cy = 36 + hash2(i, 99) * (cam.horizon - 120) * (0.35 + layer * 0.3);
    const w = 64 + seed * 128 + layer * 42;
    const storm = G.course.storm > 0.6 && i % 4 === 0;
    const base = storm ? 'rgba(38,42,72,0.88)' : 'rgba(255,226,200,0.50)';
    const shade = storm ? 'rgba(24,28,54,0.9)' : 'rgba(196,110,140,0.45)';
    const lit = storm ? 'rgba(120,130,180,0.5)' : 'rgba(255,244,220,0.58)';
    // Cumulus puffs: shaded belly, body, then a sunlit crown offset up.
    const puff = (dy, colour, shrink) => {
      ctx.fillStyle = colour;
      for (let p = 0; p < 6; p++) {
        const px = cx + (p - 2.5) * w * 0.19;
        const py = cy + dy + Math.sin(p * 2.1 + i) * 5 - Math.abs(p - 2.5) * -3;
        ctx.beginPath();
        ctx.ellipse(px, py, w * (0.20 - Math.abs(p - 2.5) * 0.028) * shrink,
          w * 0.105 * shrink, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    puff(11, shade, 1);
    puff(0, base, 0.96);
    puff(-9, lit, 0.78);
  }
}

function drawBirds(ctx) {
  ctx.strokeStyle = 'rgba(24,28,48,0.75)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const bx = ((i * 173 + G.time * (14 + i * 2)) % 1500) - 110;
    const by = 92 + hash2(i, 41) * 130 + Math.sin(G.time * 2 + i) * 5;
    const flap = Math.sin(G.time * 9 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by - flap);
    ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
    ctx.stroke();
  }
}

function fieldColour(x, z) {
  const cellX = Math.floor((x + 600) / 148);
  const cellZ = Math.floor(z / 270);
  if (x > 205) return null; // sea handled separately
  if (x > 174) return '#e9d8a6'; // beach
  if (x < -92) {
    const step = Math.abs(Math.floor(terrainHeight(x, z) / 7)) % TERRACE.length;
    return TERRACE[(step + cellZ) % TERRACE.length];
  }
  const set = FIELD_SETS[G.courseIndex] || FIELD_SETS[0];
  return set[Math.floor(hash2(cellX, cellZ) * set.length) % set.length];
}

export function drawTerrain(ctx, cam) {
  const rows = [];
  let dz = 26;
  while (dz < 3400) { rows.push(dz); dz *= 1.16; }
  // Sea first, as one graded sheet on the right.
  const seaTop = project(cam, 205, 0, cam.z + 3400);
  const seaBotR = project(cam, 900, 0, cam.z + 30);
  const seaBotL = project(cam, 205, 0, cam.z + 30);
  if (seaTop && seaBotR && seaBotL) {
    const g = ctx.createLinearGradient(0, seaTop.y, 0, H);
    g.addColorStop(0, '#c97e63');
    g.addColorStop(0.10, '#2a9d8f');
    g.addColorStop(1, '#14586b');
    poly(ctx, [
      { x: seaTop.x, y: seaTop.y }, { x: W + 120, y: seaTop.y },
      { x: seaBotR.x, y: H + 80 }, { x: seaBotL.x, y: H + 80 },
    ], g);
    // Sun glitter path on the water.
    ctx.strokeStyle = 'rgba(255,224,150,0.65)';
    for (let i = 0; i < 34; i++) {
      const gz = cam.z + 90 + hash2(i, Math.floor(G.z / 90)) * 1500;
      const gx = 250 + hash2(i * 3, 8) * 260;
      const p = project(cam, gx, 0.5, gz);
      if (!p) continue;
      const w = clamp(p.s * 26, 3, 64);
      ctx.lineWidth = clamp(p.s * 1.6, 1, 4);
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, p.y);
      ctx.lineTo(p.x + w / 2, p.y);
      ctx.stroke();
    }
    // Wave crests rolling toward the beach, phase-locked to the clock.
    ctx.strokeStyle = 'rgba(220,245,240,0.5)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const wz = cam.z + 140 + ((i * 173 + G.time * 26) % 1900);
      const wx = 235 + hash2(i, 31) * 330;
      const p = project(cam, wx, 0.6, wz);
      if (!p) continue;
      const w = clamp(p.s * 30, 4, 78);
      ctx.lineWidth = clamp(p.s * 1.5, 1, 3.6);
      ctx.beginPath();
      ctx.arc(p.x, p.y + w * 0.16, w * 0.5, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  }

  // Shoreline foam where fields meet the bay.
  ctx.strokeStyle = 'rgba(255,248,231,0.75)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const fz = cam.z + 60 + i * 150;
    const a = project(cam, 203, 1, fz);
    const b = project(cam, 211, 1, fz + 90);
    if (!a || !b) continue;
    ctx.lineWidth = clamp(a.s * 2.2, 1, 6);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Patchwork fields and terrace steps, far rows first.
  for (let r = rows.length - 2; r >= 0; r--) {
    const z0 = cam.z + rows[r];
    const z1 = cam.z + rows[r + 1];
    for (let x = -460; x < 250; x += 58) {
      const colour = fieldColour(x + 29, z0);
      if (!colour) continue;
      const a = project(cam, x, terrainHeight(x, z0), z0);
      const b = project(cam, x + 58, terrainHeight(x + 58, z0), z0);
      const c = project(cam, x + 58, terrainHeight(x + 58, z1), z1);
      const d = project(cam, x, terrainHeight(x, z1), z1);
      if (!a || !b || !c || !d) continue;
      poly(ctx, [a, b, c, d], colour);
      // Crop rows and hedgerows on the near fields, so the patchwork
      // reads as farmed land and not a chequerboard.
      if (rows[r] < 1050 && x >= -92 && x < 158) {
        ctx.strokeStyle = 'rgba(38,74,44,0.30)';
        ctx.lineWidth = clamp(a.s * 1.1, 0.7, 2.6);
        ctx.beginPath();
        for (const f of [0.25, 0.5, 0.75]) {
          ctx.moveTo(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
          ctx.lineTo(d.x + (c.x - d.x) * f, d.y + (c.y - d.y) * f);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(30,64,40,0.42)';
        ctx.lineWidth = clamp(a.s * 1.6, 0.8, 3.4);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      // Flooded terrace water catching the sky on alternating steps.
      if (x < -92 && rows[r] < 1500 && Math.floor(z0 / 270) % 2 === 0) {
        ctx.fillStyle = 'rgba(168,216,234,0.38)';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
        ctx.closePath(); ctx.fill();
      }
      // Terrace riser shadow on the stepped left hillside.
      if (x < -92 && rows[r] < 1300) {
        ctx.strokeStyle = 'rgba(24,52,36,0.22)';
        ctx.lineWidth = clamp(a.s * 1.4, 0.6, 3.4);
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(c.x, c.y); ctx.stroke();
      }
    }
    drawRiverSlice(ctx, cam, z0, z1);
    drawRoadSlice(ctx, cam, z0, z1);
  }
  // Cloud shadows drifting over the fields.
  for (let i = 0; i < 8; i++) {
    const sz = cam.z + 300 + ((i * 719 + G.time * 22) % 2400);
    const sx = -260 + hash2(i, Math.floor(cam.z / 2400)) * 420;
    const p = project(cam, sx, terrainHeight(sx, sz) + 1, sz);
    if (!p) continue;
    const w = clamp(90 * p.s, 8, 260);
    ctx.fillStyle = 'rgba(24,36,54,0.20)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w, w * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Aerial haze: distant fields melt into the dusk sky colour.
  const haze = ctx.createLinearGradient(0, cam.horizon - 30, 0, cam.horizon + 210);
  haze.addColorStop(0, 'rgba(255,190,150,0.42)');
  haze.addColorStop(1, 'rgba(255,190,150,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(-80, cam.horizon - 30, W + 160, 240);
  drawSettlements(ctx, cam);
  // Refold pads: green circles with a white cross and edge lamps.
  for (const pad of G.pads) {
    if (pad.z < cam.z + 30 || pad.z > cam.z + 2600) continue;
    const ground = terrainHeight(pad.x, pad.z);
    const p = project(cam, pad.x, ground + 1, pad.z);
    if (!p) continue;
    const rx = clamp(46 * p.s, 4, 190);
    ctx.fillStyle = pad.used ? 'rgba(90,110,90,0.75)' : 'rgba(45,106,79,0.92)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rx * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pad.used ? 'rgba(255,248,231,0.4)' : '#8be28b';
    ctx.lineWidth = clamp(p.s * 1.8, 1, 5);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rx * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
    if (rx > 22) {
      ctx.fillStyle = '#fff8e7';
      ctx.font = '900 ' + Math.round(clamp(rx * 0.42, 13, 46)) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✚', p.x, p.y + rx * 0.14);
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillStyle = '#c9f2c9';
      ctx.fillText(pad.used ? 'REFOLD USED' : 'REFOLD PAD · LOW + SLOW', p.x, p.y - rx * 0.42);
    }
  }
  drawStormWall(ctx, cam);
  drawLandingStrip(ctx, cam);
}

function riverCentre(z) { return 118 + Math.sin(z / 520) * 62; }
function roadCentre(z) { return -34 + Math.sin(z / 700 + 2) * 54; }

function drawRiverSlice(ctx, cam, z0, z1) {
  const w0 = 17, w1 = 17;
  const a = project(cam, riverCentre(z0) - w0, 1.2, z0);
  const b = project(cam, riverCentre(z0) + w0, 1.2, z0);
  const c = project(cam, riverCentre(z1) + w1, 1.2, z1);
  const d = project(cam, riverCentre(z1) - w1, 1.2, z1);
  if (a && b && c && d) poly(ctx, [a, b, c, d], 'rgba(94,196,204,0.92)');
}

function drawRoadSlice(ctx, cam, z0, z1) {
  const a = project(cam, roadCentre(z0) - 7, terrainHeight(roadCentre(z0), z0) + 0.6, z0);
  const b = project(cam, roadCentre(z0) + 7, terrainHeight(roadCentre(z0), z0) + 0.6, z0);
  const c = project(cam, roadCentre(z1) + 7, terrainHeight(roadCentre(z1), z1) + 0.6, z1);
  const d = project(cam, roadCentre(z1) - 7, terrainHeight(roadCentre(z1), z1) + 0.6, z1);
  if (a && b && c && d) poly(ctx, [a, b, c, d], 'rgba(120,96,72,0.9)');
}

function drawHouse(ctx, cam, x, z, scale) {
  const ground = terrainHeight(x, z);
  const p = project(cam, x, ground, z);
  if (!p || p.dz > 1900) return;
  const w = clamp(15 * p.s * scale, 2, 90);
  const h = w * 0.62;
  ctx.fillStyle = 'rgba(24,40,34,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x + w * 0.34, p.y + 2, w * 0.62, w * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f1e3c6';
  ctx.fillRect(p.x - w / 2, p.y - h, w, h);
  poly(ctx, [
    { x: p.x - w * 0.62, y: p.y - h },
    { x: p.x, y: p.y - h - w * 0.42 },
    { x: p.x + w * 0.62, y: p.y - h },
  ], '#b5523c');
  if (w > 16) {
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(p.x - w * 0.28, p.y - h * 0.68, w * 0.2, h * 0.34);
    ctx.fillRect(p.x + w * 0.1, p.y - h * 0.68, w * 0.2, h * 0.34);
  }
}

function drawTree(ctx, cam, x, z) {
  const p = project(cam, x, terrainHeight(x, z), z);
  if (!p || p.dz > 1500) return;
  const h = clamp(17 * p.s, 2, 74);
  ctx.fillStyle = 'rgba(24,40,34,0.32)';
  ctx.beginPath();
  ctx.ellipse(p.x + h * 0.3, p.y + 1, h * 0.42, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5b4632';
  ctx.lineWidth = clamp(p.s * 1.6, 0.7, 5);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h * 0.45); ctx.stroke();
  ctx.fillStyle = hash2(Math.floor(x), Math.floor(z)) > 0.5 ? '#2d6a4f' : '#40916c';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - h * 0.72, h * 0.34, h * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,214,140,0.5)';
  ctx.beginPath();
  ctx.ellipse(p.x - h * 0.12, p.y - h * 0.86, h * 0.16, h * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWindmill(ctx, cam, x, z) {
  const p = project(cam, x, terrainHeight(x, z), z);
  if (!p || p.dz > 2100) return;
  const h = clamp(38 * p.s, 4, 150);
  ctx.strokeStyle = '#e8e3d3';
  ctx.lineWidth = clamp(p.s * 2.2, 1, 6);
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h); ctx.stroke();
  const hubY = p.y - h;
  ctx.strokeStyle = '#f4f1de';
  ctx.lineWidth = clamp(p.s * 1.7, 0.8, 5);
  for (let i = 0; i < 3; i++) {
    const a = G.time * 1.7 + i * (Math.PI * 2 / 3) + z;
    ctx.beginPath();
    ctx.moveTo(p.x, hubY);
    ctx.lineTo(p.x + Math.cos(a) * h * 0.42, hubY + Math.sin(a) * h * 0.42);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.arc(p.x, hubY, clamp(p.s * 2.4, 1.4, 7), 0, Math.PI * 2); ctx.fill();
}

function drawLighthouse(ctx, cam) {
  const z = G.course.length * 0.44;
  const x = 166;
  const p = project(cam, x, 0, z);
  if (!p || p.dz > 3200 || p.dz < 20) return;
  const h = clamp(86 * p.s, 8, 330);
  const w = h * 0.2;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e63946' : '#f4f1de';
    const y0 = p.y - h * (i / 5);
    const ww = w * (1 - i * 0.07);
    ctx.fillRect(p.x - ww / 2, y0 - h / 5, ww, h / 5 + 1);
  }
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(p.x - w * 0.34, p.y - h - h * 0.09, w * 0.68, h * 0.09);
  // Rotating lamp beam.
  const a = G.time * 0.55;
  const beam = ctx.createLinearGradient(p.x, p.y - h, p.x + Math.cos(a) * h * 2.6, p.y - h + Math.sin(a) * h * 0.5);
  beam.addColorStop(0, 'rgba(255,236,170,0.75)');
  beam.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = beam;
  poly(ctx, [
    { x: p.x, y: p.y - h },
    { x: p.x + Math.cos(a) * h * 2.6, y: p.y - h + Math.sin(a) * h * 0.5 - h * 0.16 },
    { x: p.x + Math.cos(a) * h * 2.6, y: p.y - h + Math.sin(a) * h * 0.5 + h * 0.16 },
  ], beam);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(p.x, p.y - h - h * 0.02, clamp(w * 0.2, 2, 12), 0, Math.PI * 2); ctx.fill();
}

function drawMosque(ctx, cam, x, z) {
  const p = project(cam, x, terrainHeight(x, z), z);
  if (!p || p.dz < 40 || p.dz > 2300) return;
  const w = clamp(30 * p.s, 4, 110);
  const h = w * 0.62;
  ctx.fillStyle = '#f6ead2';
  ctx.fillRect(p.x - w / 2, p.y - h, w, h);
  // Teal dome with a finial.
  ctx.fillStyle = '#2a9d8f';
  ctx.beginPath();
  ctx.arc(p.x, p.y - h, w * 0.34, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = clamp(p.s * 1.6, 1, 4);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - h - w * 0.34);
  ctx.lineTo(p.x, p.y - h - w * 0.52);
  ctx.stroke();
  // Minaret beside the prayer hall, lamp lit at dusk.
  const mx = p.x + w * 0.62;
  ctx.fillStyle = '#efe3c8';
  ctx.fillRect(mx - w * 0.07, p.y - h * 1.9, w * 0.14, h * 1.9);
  poly(ctx, [
    { x: mx - w * 0.12, y: p.y - h * 1.9 },
    { x: mx, y: p.y - h * 2.25 },
    { x: mx + w * 0.12, y: p.y - h * 1.9 },
  ], '#2a9d8f');
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(p.x - w * 0.3, p.y - h * 0.62, w * 0.16, h * 0.4);
  ctx.fillRect(p.x + w * 0.14, p.y - h * 0.62, w * 0.16, h * 0.4);
}

function drawSettlements(ctx, cam) {
  const startSeg = Math.floor(cam.z / 150);
  for (let seg = startSeg + 16; seg >= startSeg; seg--) {
    const z = seg * 150;
    for (let j = 0; j < 6; j++) {
      const hx = -260 + hash2(seg * 7 + j, 13) * 430;
      if (hx > 148) continue;
      if (hash2(seg, j * 29) > 0.42) drawHouse(ctx, cam, hx, z + hash2(j, seg) * 90, 0.8 + hash2(j, seg * 3) * 0.7);
      else drawTree(ctx, cam, hx, z + hash2(seg, j) * 110);
    }
    if (seg % 9 === 4) drawWindmill(ctx, cam, -168 + hash2(seg, 5) * 60, z + 60);
    if (seg % 13 === 6) drawMosque(ctx, cam, -96 + hash2(seg, 21) * 120, z + 80);
    if (seg % 7 === 2) drawTree(ctx, cam, 150 + hash2(seg, 9) * 40, z + 30);
  }
  // Tiny road vehicles with headlights, crawling the coast road.
  for (let i = 0; i < 7; i++) {
    const vz = cam.z + 240 + ((i * 613 + G.time * 34) % 2100);
    const vx = roadCentre(vz) + (i % 2 ? 3.4 : -3.4);
    const p = project(cam, vx, terrainHeight(vx, vz) + 2, vz);
    if (!p) continue;
    const w = clamp(9 * p.s, 2, 36);
    ctx.fillStyle = ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f'][i % 4];
    ctx.fillRect(p.x - w / 2, p.y - w * 0.32, w, w * 0.32);
    ctx.fillStyle = 'rgba(255,236,170,0.95)';
    ctx.beginPath(); ctx.arc(p.x + w * 0.42, p.y - w * 0.14, clamp(w * 0.09, 0.8, 3), 0, Math.PI * 2); ctx.fill();
  }
  // Power poles marching beside the coast road, wires sagging between.
  ctx.strokeStyle = 'rgba(38,44,66,0.85)';
  let prevPole = null;
  for (let i = 12; i >= 0; i--) {
    const pz = cam.z + 120 + i * 170;
    const px = roadCentre(pz) + 13;
    const p = project(cam, px, terrainHeight(px, pz), pz);
    if (!p) { prevPole = null; continue; }
    const h = clamp(26 * p.s, 3, 84);
    ctx.lineWidth = clamp(p.s * 1.7, 1, 4.4);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h);
    ctx.moveTo(p.x - h * 0.22, p.y - h * 0.92); ctx.lineTo(p.x + h * 0.22, p.y - h * 0.92);
    ctx.stroke();
    if (prevPole) {
      ctx.lineWidth = clamp(p.s * 0.9, 0.7, 2.2);
      ctx.beginPath();
      ctx.moveTo(prevPole.x, prevPole.y);
      ctx.quadraticCurveTo((prevPole.x + p.x) / 2, Math.max(prevPole.y, p.y - h * 0.92) + h * 0.16, p.x, p.y - h * 0.92);
      ctx.stroke();
    }
    prevPole = { x: p.x, y: p.y - h * 0.92 };
  }
  drawLighthouse(ctx, cam);
  // Harbour cranes over the bay.
  for (let i = 0; i < 3; i++) {
    const cz = G.course.length * (0.34 + i * 0.16);
    const p = project(cam, 178, 0, cz);
    if (!p || p.dz > 2400 || p.dz < 30) continue;
    const h = clamp(58 * p.s, 5, 190);
    ctx.strokeStyle = '#e76f51';
    ctx.lineWidth = clamp(p.s * 2.4, 1.2, 6);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h);
    ctx.lineTo(p.x + h * 0.72, p.y - h);
    ctx.moveTo(p.x, p.y - h * 0.72); ctx.lineTo(p.x + h * 0.72, p.y - h);
    ctx.moveTo(p.x + h * 0.58, p.y - h); ctx.lineTo(p.x + h * 0.58, p.y - h * 0.55);
    ctx.stroke();
    ctx.fillStyle = '#f4a261';
    ctx.fillRect(p.x + h * 0.5, p.y - h * 0.55, h * 0.16, h * 0.13);
  }
  // Stacked harbour containers by the cranes.
  for (let i = 0; i < 12; i++) {
    const cz = G.course.length * 0.36 + (i % 4) * 130;
    const cx = 158 + Math.floor(i / 4) * 16;
    const p = project(cam, cx, 0, cz);
    if (!p || p.dz > 2200 || p.dz < 30) continue;
    const w = clamp(17 * p.s, 2, 58);
    ctx.fillStyle = ['#e63946', '#2a9d8f', '#e9c46a', '#457b9d'][i % 4];
    ctx.fillRect(p.x - w / 2, p.y - w * 0.34, w, w * 0.34);
    ctx.strokeStyle = 'rgba(20,26,48,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x - w / 2, p.y - w * 0.34, w, w * 0.34);
  }
  // Island with a palm silhouette far out in the bay, scaled by range.
  const island = project(cam, 980, 0, cam.z + 2300);
  if (island) {
    const k = clamp(island.s * 2.0, 0.3, 1.3);
    ctx.fillStyle = 'rgba(38,70,83,0.85)';
    ctx.beginPath();
    ctx.ellipse(island.x, island.y, 150 * k, 17 * k, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(24,48,44,0.9)';
    ctx.lineWidth = 3.4 * k;
    ctx.beginPath();
    ctx.moveTo(island.x - 30 * k, island.y - 8 * k);
    ctx.quadraticCurveTo(island.x - 24 * k, island.y - 44 * k, island.x - 12 * k, island.y - 52 * k);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = -0.4 - i * 0.5;
      ctx.beginPath();
      ctx.moveTo(island.x - 12 * k, island.y - 52 * k);
      ctx.quadraticCurveTo(
        island.x - 12 * k + Math.cos(a) * 24 * k, island.y - 52 * k + Math.sin(a) * 16 * k - 8 * k,
        island.x - 12 * k + Math.cos(a) * 38 * k, island.y - 52 * k + Math.sin(a) * 22 * k + 8 * k,
      );
      ctx.stroke();
    }
  }
  // Boats on the bay with lit sails.
  for (let i = 0; i < 5; i++) {
    const bz = cam.z + 500 + i * 520 + Math.sin(G.time * 0.3 + i) * 30;
    const bx = 330 + hash2(i, Math.floor(cam.z / 2000)) * 180;
    const p = project(cam, bx, 0, bz);
    if (!p) continue;
    const w = clamp(27 * p.s, 3, 88);
    poly(ctx, [
      { x: p.x - w / 2, y: p.y }, { x: p.x + w / 2, y: p.y },
      { x: p.x + w * 0.3, y: p.y + w * 0.18 }, { x: p.x - w * 0.3, y: p.y + w * 0.18 },
    ], '#7f4f24');
    poly(ctx, [
      { x: p.x, y: p.y - w * 0.95 }, { x: p.x, y: p.y }, { x: p.x + w * 0.42, y: p.y },
    ], '#fff8e7');
  }
}

function drawLandingStrip(ctx, cam) {
  const z0 = G.course.length - 300;
  const z1 = G.course.length + 240;
  if (z1 < cam.z + 30) return;
  const a = project(cam, -48, 4, Math.max(z0, cam.z + 30));
  const b = project(cam, 48, 4, Math.max(z0, cam.z + 30));
  const c = project(cam, 48, 4, z1);
  const d = project(cam, -48, 4, z1);
  if (!a || !b || !c || !d) return;
  poly(ctx, [a, b, c, d], '#3d405b');
  // Centreline dashes and threshold bars.
  ctx.fillStyle = '#f4f1de';
  for (let i = 0; i < 9; i++) {
    const zz = z0 + 30 + i * 56;
    const p = project(cam, 0, 4.4, zz);
    const q = project(cam, 0, 4.4, zz + 26);
    if (!p || !q) continue;
    const w = clamp(p.s * 3.2, 1, 14);
    poly(ctx, [
      { x: p.x - w / 2, y: p.y }, { x: p.x + w / 2, y: p.y },
      { x: q.x + w / 3, y: q.y }, { x: q.x - w / 3, y: q.y },
    ], '#f4f1de');
  }
  // Edge lamps, lit amber, guiding the final approach.
  for (let i = 0; i < 10; i++) {
    const zz = z0 + i * 58;
    for (const sx of [-54, 54]) {
      const p = project(cam, sx, 6, zz);
      if (!p) continue;
      const chase = ((i - Math.floor(G.time * 7)) % 10 + 10) % 10 === 0 ? 1.7 : 1;
      const r = clamp(p.s * 2.6 * chase, 1.2, 13);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
      glow.addColorStop(0, 'rgba(255,214,120,0.95)');
      glow.addColorStop(1, 'rgba(255,183,3,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Green threshold bar lights across the strip entrance.
  for (let i = 0; i < 7; i++) {
    const tx = -42 + i * 14;
    const p = project(cam, tx, 5, z0 + 8);
    if (!p) continue;
    const r = clamp(p.s * 2.4, 1.2, 8);
    ctx.fillStyle = '#51e07a';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Post office at the far end with a lit sign.
  const office = project(cam, 92, 0, G.course.length + 90);
  if (office && office.dz < 2600) {
    const w = clamp(64 * office.s, 6, 240);
    const h = w * 0.52;
    ctx.fillStyle = '#f6ead2';
    ctx.fillRect(office.x - w / 2, office.y - h, w, h);
    poly(ctx, [
      { x: office.x - w * 0.58, y: office.y - h },
      { x: office.x, y: office.y - h - w * 0.3 },
      { x: office.x + w * 0.58, y: office.y - h },
    ], '#9d3b2e');
    ctx.fillStyle = '#1d3557';
    ctx.fillRect(office.x - w * 0.4, office.y - h * 0.82, w * 0.8, h * 0.24);
    if (w > 70) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '700 ' + Math.round(w * 0.13) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('POST', office.x, office.y - h * 0.82 + h * 0.19);
    }
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(office.x - w * 0.36 + i * w * 0.2, office.y - h * 0.44, w * 0.12, h * 0.26);
    }
    // Bunting flags over the post office door.
    for (let i = 0; i < 7; i++) {
      const fx = office.x - w * 0.42 + i * w * 0.14;
      const fy = office.y - h * 0.58 + Math.sin(i * 1.2 + G.time * 3) * 2;
      ctx.fillStyle = ['#e63946', '#ffb703', '#2ee6c8', '#ff8fab'][i % 4];
      poly(ctx, [
        { x: fx, y: fy }, { x: fx + w * 0.11, y: fy },
        { x: fx + w * 0.055, y: fy + h * 0.16 },
      ], ctx.fillStyle);
    }
  }
  // PAPI glide-path lights beside the threshold: white over red on slope.
  const idealY = clamp((G.course.length - G.z - 170) / 10, 6, 110);
  const whites = G.y > idealY + 16 ? 4 : G.y > idealY + 4 ? 3 : G.y > idealY - 8 ? 2 : G.y > idealY - 22 ? 1 : 0;
  for (let i = 0; i < 4; i++) {
    const p = project(cam, -68 - i * 9, 6, G.course.length - 210);
    if (!p) continue;
    const r = clamp(p.s * 3, 1.4, 10);
    ctx.fillStyle = i < whites ? '#fff8e7' : '#ff5d5d';
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3);
    glow.addColorStop(0, i < whites ? 'rgba(255,248,231,0.9)' : 'rgba(255,93,93,0.9)');
    glow.addColorStop(1, 'rgba(255,93,93,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < whites ? '#fff8e7' : '#ff5d5d';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Windsock by the post office, streaming with the course wind.
  const sock = project(cam, 68, 0, G.course.length - 60);
  if (sock && sock.dz < 2200) {
    const h = clamp(34 * sock.s, 4, 120);
    ctx.strokeStyle = '#e8e3d3';
    ctx.lineWidth = clamp(sock.s * 1.8, 1, 5);
    ctx.beginPath(); ctx.moveTo(sock.x, sock.y); ctx.lineTo(sock.x, sock.y - h); ctx.stroke();
    const flutter = Math.sin(G.time * 6) * h * 0.05;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#f4f1de' : '#e76f51';
      const sx = sock.x + i * h * 0.16;
      const sy = sock.y - h + flutter * i * 0.4 + i * h * 0.012 * G.course.wind;
      ctx.fillRect(sx, sy - h * (0.09 - i * 0.014), h * 0.16, h * (0.18 - i * 0.028));
    }
  }
  // Big runway number painted at the threshold.
  const num = project(cam, 0, 4.6, z0 + 90);
  if (num && num.dz < 1500) {
    ctx.fillStyle = 'rgba(244,241,222,0.92)';
    ctx.font = '800 ' + Math.round(clamp(num.s * 30, 8, 92)) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('07', num.x, num.y);
  }
}

function drawStormWall(ctx, cam) {
  if (G.course.storm < 0.6) return;
  const wallZ = G.course.length * 0.7;
  if (wallZ < cam.z + 200 || wallZ > cam.z + 3600) return;
  const base = project(cam, -40, 0, wallZ);
  if (!base) return;
  const scale = clamp(base.s, 0.12, 1.1);
  // A walking wall of dark cloud over the ridge, rain veil beneath it.
  for (let i = 0; i < 9; i++) {
    const cx = base.x + (i - 4) * 118 * scale * 2.2;
    const cy = cam.horizon - (150 + hash2(i, 77) * 90) * scale;
    const w = (150 + hash2(i, 78) * 120) * scale * 1.6;
    ctx.fillStyle = i % 2 ? 'rgba(30,34,64,0.88)' : 'rgba(44,46,84,0.9)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, w, w * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,130,180,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.2, cy - w * 0.14, w * 0.55, w * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const veil = ctx.createLinearGradient(0, cam.horizon - 190 * scale, 0, cam.horizon + 30);
  veil.addColorStop(0, 'rgba(140,170,220,0)');
  veil.addColorStop(1, 'rgba(140,170,220,0.34)');
  ctx.fillStyle = veil;
  ctx.fillRect(base.x - 620 * scale, cam.horizon - 190 * scale, 1240 * scale, 220 * scale + 30);
  // Lightning flicker inside the wall, deterministic on the clock.
  const flicker = hash2(Math.floor(G.time * 2.2), 991);
  if (flicker > 0.82) {
    const lx = base.x + (flicker - 0.82) * 2600 * scale - 220 * scale;
    ctx.strokeStyle = 'rgba(255,246,200,0.95)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    let px = lx, py = cam.horizon - 210 * scale;
    ctx.moveTo(px, py);
    for (let i = 0; i < 5; i++) {
      px += (hash2(i, Math.floor(G.time * 2.2)) - 0.5) * 46 * scale;
      py += 42 * scale;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  if (scale > 0.3) {
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const labelText = 'STORM FRONT';
    const w = ctx.measureText(labelText).width + 20;
    ctx.fillStyle = 'rgba(13,20,40,0.75)';
    ctx.beginPath();
    ctx.roundRect(base.x - w / 2, cam.horizon - 268 * scale, w, 25, 8);
    ctx.fill();
    ctx.fillStyle = '#c3a6ff';
    ctx.fillText(labelText, base.x, cam.horizon - 268 * scale + 17);
  }
}

export function drawRainAndWeather(ctx) {
  // Rain cells ahead: grey veils hanging over the course.
  for (const cell of G.rain) {
    if (cell.z1 < G.z || cell.z0 > G.z + 2600) continue;
  }
  if (G.rain.some((r) => G.z > r.z0 - 500 && G.z < r.z1)) {
    ctx.strokeStyle = 'rgba(210,230,255,0.36)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 92; i++) {
      const rx = hash2(i, Math.floor(G.time * 14)) * W;
      const ry = hash2(i * 7, Math.floor(G.time * 14)) * H;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 24);
    }
    ctx.stroke();
  }
  // Speed streaks at the frame edges when fast or riding a current.
  const fast = clamp((G.speed - 104) / 60, 0, 1) + (G.inCurrent ? 0.35 : 0);
  if (fast > 0.05 && G.phase === 'flying') {
    ctx.strokeStyle = 'rgba(255,248,231,' + (0.16 + fast * 0.3) + ')';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 17; i++) {
      const side = i % 2 ? 1 : -1;
      const ey = hash2(i, Math.floor(G.time * 9)) * H;
      const ex = side < 0 ? hash2(i * 3, 2) * 150 : W - hash2(i * 3, 2) * 150;
      const len = 34 + fast * 90;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + side * len, ey + (ey - H / 2) * 0.08);
      ctx.stroke();
    }
  }
}

export { lerp };
