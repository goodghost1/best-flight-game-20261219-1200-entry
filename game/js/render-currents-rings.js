// The five visible wind currents as flowing ribbons, the target rings
// (letter, speed, fold and thermal gates), sun patches, wingtip trail and
// burst particles. Riding a current is the heart of the game, so the
// ribbons converge ahead of the plane and stream past it.

import { RING_KINDS } from './config-courses.js';
import { G, currentById, currentCentre, fold, nextRing } from './state-flight.js';
import { clamp } from './rng.js';
import { poly, project } from './world-projection.js';

export function drawCurrents(ctx, cam) {
  let tagShown = false;
  for (const id of G.course.currents) {
    const cur = currentById(id);
    const riding = G.inCurrent && G.inCurrent.id === id;
    const pts = [];
    for (let dz = 170; dz <= 2600; dz *= 1.17) {
      const z = cam.z + dz;
      if (z > G.course.length - 650) break; // currents end before final approach
      const c = currentCentre(cur, z);
      const p = project(cam, c.x, c.y, z);
      if (p) pts.push({ ...p, z });
    }
    if (pts.length < 3) continue;
    // Three flowing strands per current: a bright core and two fainter
    // companions, widening as they stream past the plane.
    for (const strand of [-0.55, 0, 0.55]) {
      ctx.strokeStyle = cur.colour;
      ctx.globalAlpha = strand === 0 ? (riding ? 0.92 : 0.34) : 0.13;
      ctx.lineCap = 'round';
      for (let i = pts.length - 2; i >= 0; i--) {
        const a = pts[i], b = pts[i + 1];
        ctx.globalAlpha = (strand === 0 ? (riding ? 0.92 : 0.34) : 0.13)
          * clamp(1.25 - (a.z - cam.z) / 2400, 0.25, 1);
        const offA = strand * clamp(cur.radius * a.s, 2, 74);
        const offB = strand * clamp(cur.radius * b.s, 1, 74);
        ctx.lineWidth = clamp((strand === 0 ? 3.2 : 2) * a.s * 0.55, 1.1, strand === 0 ? 7 : 4);
        ctx.beginPath();
        ctx.moveTo(a.x + offA, a.y + Math.abs(offA) * 0.22);
        ctx.lineTo(b.x + offB, b.y + Math.abs(offB) * 0.22);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // Rose thermal: rising spiral rings so the column reads as lift.
    if (id === 'rose') {
      for (let i = 0; i < 7; i++) {
        const dz = 260 + i * 300;
        const z = cam.z + dz;
        const c = currentCentre(cur, z);
        const rise = ((G.time * 14 + i * 23) % 64) - 32;
        const p = project(cam, c.x, c.y + rise, z);
        if (!p) continue;
        const r = clamp(cur.radius * p.s * 0.72, 3, 92);
        ctx.strokeStyle = cur.colour;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = clamp(p.s * 1.7, 1, 4);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    // Chevrons flowing toward the plane along the core.
    for (let i = 0; i < 11; i++) {
      const dz = 180 + ((i * 211 + (G.time * 300) % 211) % 2100);
      const z = cam.z + dz;
      const c = currentCentre(cur, z);
      const p = project(cam, c.x, c.y, z);
      if (!p) continue;
      const s = clamp(p.s * 11, 2, 30);
      ctx.strokeStyle = cur.colour;
      ctx.globalAlpha = riding ? 0.9 : 0.32;
      ctx.lineWidth = clamp(p.s * 2, 1, 4.6);
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - s * 0.5);
      ctx.lineTo(p.x, p.y + s * 0.3);
      ctx.lineTo(p.x + s, p.y - s * 0.5);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // One name tag only: the current being ridden, or a synergy current
    // ahead. Five tags at once bury the ring the player is aiming at.
    const synergy = fold().id === cur.synergy;
    const nearRing = nextRing();
    if (!tagShown && riding && !(nearRing && nearRing.z - G.z < 460)) {
      tagShown = true;
      const tagZ = cam.z + 980;
      const tc = currentCentre(cur, tagZ);
      const tp = project(cam, tc.x, tc.y + cur.radius * 1.7, tagZ);
      if (tp && tp.x > 90 && tp.x < 1190 && tp.y > 120) {
        ctx.font = '800 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const label = cur.name + (synergy ? ' · SYNERGY' : '');
        const w = ctx.measureText(label).width + 18;
        ctx.fillStyle = 'rgba(13,20,40,0.72)';
        ctx.beginPath();
        ctx.roundRect(tp.x - w / 2, tp.y - 14, w, 23, 7);
        ctx.fill();
        ctx.fillStyle = cur.colour;
        ctx.fillText(label, tp.x, tp.y + 2);
      }
    }
  }
}

export function drawRings(ctx, cam) {
  const upcoming = nextRing();
  const sorted = [...G.rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) {
    if (ring.z < G.z + 18 || ring.z > cam.z + 3000) continue;
    if (ring.state !== 'open' && ring.z < G.z + 170) continue;
    const kind = RING_KINDS[ring.kind];
    ctx.globalAlpha = ring.z - G.z > 950 ? 0.35 : 1;
    const p = project(cam, ring.x, ring.y, ring.z);
    if (!p) continue;
    const r = clamp(ring.radius * p.s, 3, 185);
    const isNext = upcoming && ring.i === upcoming.i;
    const done = ring.state === 'hit';
    const missed = ring.state === 'missed' || ring.state === 'clipped';
    const colour = done ? '#8be28b' : missed ? 'rgba(160,160,170,0.6)' : kind.colour;
    // Halo, torus body with a shaded lower arc, inner glow.
    const halo = ctx.createRadialGradient(p.x, p.y, r * 0.4, p.x, p.y, r * 1.55);
    halo.addColorStop(0, 'rgba(255,255,255,0)');
    halo.addColorStop(0.72, done ? 'rgba(139,226,139,0.20)' : kind.colour + '33');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.55, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = clamp(r * 0.14, 2, 26);
    ctx.strokeStyle = colour;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = clamp(r * 0.055, 1, 10);
    ctx.strokeStyle = 'rgba(255,250,235,0.95)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.9, r * 0.845, 0, Math.PI * 1.05, Math.PI * 1.85);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,26,48,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.02, r * 0.96, 0, Math.PI * 0.08, Math.PI * 0.72);
    ctx.stroke();
    // Rotating marker beads around the rim.
    if (!done && !missed && r > 26) {
      for (let i = 0; i < 8; i++) {
        const a = G.time * 1.4 + i * Math.PI / 4;
        const bx = p.x + Math.cos(a) * r;
        const by = p.y + Math.sin(a) * r * 0.94;
        ctx.fillStyle = i % 2 ? '#fff8e7' : colour;
        ctx.beginPath();
        ctx.arc(bx, by, clamp(r * 0.055, 1.6, 8), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Icon and requirement inside the ring, near rings only so a
    // far label never peeks out from behind the wing.
    if (r > 30 && ring.z - G.z < 430) {
      ctx.textAlign = 'center';
      ctx.fillStyle = done ? '#c9f2c9' : '#fff8e7';
      ctx.font = '800 ' + Math.round(clamp(r * 0.62, 16, 92)) + 'px system-ui, sans-serif';
      ctx.fillText(done ? '✓' : missed ? '✕' : kind.icon, p.x, p.y + r * 0.22);
      if (!done && !missed) {
        const req = ring.kind === 'fold' ? 'FOLD ' + ring.needFold.toUpperCase()
          : ring.kind === 'speed' ? ring.needSpeed + 'kt+'
          : ring.kind === 'letter' ? (ring.letterKind === 'fragile' ? 'FRAGILE ✉' : ring.letterKind === 'urgent' ? 'URGENT ✉' : ring.letterKind === 'heavy' ? 'HEAVY ✉' : 'LETTER')
          : 'CLIMB ↑';
        ctx.font = '800 ' + Math.round(clamp(r * 0.2, 11, 30)) + 'px system-ui, sans-serif';
        const w = ctx.measureText(req).width + 16;
        ctx.fillStyle = 'rgba(13,20,40,0.78)';
        ctx.beginPath();
        ctx.roundRect(p.x + r * 0.54 - w / 2, p.y + r * 0.42, w, clamp(r * 0.34, 18, 42), 7);
        ctx.fill();
        ctx.fillStyle = colour;
        ctx.fillText(req, p.x + r * 0.54, p.y + r * 0.42 + clamp(r * 0.25, 14, 31));
      }
    }
    if (isNext && ring.z - G.z > 60) {
      const dist = Math.round(ring.z - G.z);
      ctx.font = '800 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const label = kind.label + ' ' + dist + 'm';
      const w = ctx.measureText(label).width + 20;
      ctx.fillStyle = 'rgba(13,20,40,0.82)';
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - r - 40, w, 27, 8);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillText(label, p.x, p.y - r - 21);
      // Guide dashes from the plane toward the next ring.
      ctx.strokeStyle = 'rgba(255,209,102,0.55)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([8, 9]);
      ctx.beginPath();
      ctx.moveTo(640, 452);
      ctx.quadraticCurveTo((640 + p.x) / 2, (452 + p.y) / 2 - 40, p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
  }
}

// A gust front you can see coming: a slanted curtain of wind streaks
// and torn leaves sweeping across the course ahead of the plane.
export function drawGustFront(ctx, cam) {
  if (G.phase !== 'flying' || !(G.gustWarn > 0 || Math.abs(G.gust) > 0.25)) return;
  const frontZ = G.z + 520 - (G.gustWarn > 0 ? G.gustWarn * 90 : 0);
  const dir = G.gustDir >= 0 ? 1 : -1;
  ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const fx = -260 + ((i * 67 + G.time * 130 * dir) % 560 + 560) % 560;
    const fy = 34 + ((i * 41) % 150);
    const p = project(cam, fx, fy, frontZ + (i % 5) * 36);
    if (!p) continue;
    const len = clamp(p.s * 34, 8, 74);
    ctx.strokeStyle = 'rgba(255,244,214,' + clamp(0.25 + p.s * 0.22, 0.3, 0.75) + ')';
    ctx.lineWidth = clamp(p.s * 1.7, 1, 3.6);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + dir * len * 0.55, p.y - len * 0.14, p.x + dir * len, p.y + len * 0.05);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = i % 6 === 0 ? '#a7c957' : '#e9c46a';
      ctx.save();
      ctx.translate(p.x + dir * len * 0.7, p.y - 3);
      ctx.rotate(G.time * 6 + i);
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
  }
  const tag = project(cam, dir * 250, 232, frontZ);
  if (tag && tag.y > 120) {
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const text = dir > 0 ? 'GUST FRONT →' : '← GUST FRONT';
    const w = ctx.measureText(text).width + 20;
    ctx.fillStyle = 'rgba(80,40,10,0.78)';
    ctx.beginPath();
    ctx.roundRect(tag.x - w / 2, tag.y - 15, w, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillText(text, tag.x, tag.y + 2);
  }
}

export function drawPatchesTrailParticles(ctx, cam) {
  for (const patch of G.patches) {
    if (patch.taken || patch.z < cam.z + 24 || patch.z > cam.z + 2200) continue;
    const p = project(cam, patch.x, patch.y, patch.z);
    if (!p) continue;
    const r = clamp(15 * p.s, 3, 70);
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
    glow.addColorStop(0, 'rgba(255,233,168,0.95)');
    glow.addColorStop(1, 'rgba(255,183,3,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.font = '800 ' + Math.round(clamp(r, 12, 44)) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✚', p.x, p.y + r * 0.36);
    if (r > 18) {
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText('SUN PATCH +16', p.x, p.y + r + 20);
    }
  }
  // Wingtip ribbons trailing the plane, coloured by the current fold.
  if (G.trail.length > 4 && G.camera === 'chase') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      let started = false;
      for (let i = G.trail.length - 1; i >= 0; i -= 3) {
        const t = G.trail[i];
        const p = project(cam, t.x + side * 13, t.y - 1, t.z);
        if (!p || p.dz < 78) continue;
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = G.inCurrent ? G.inCurrent.colour : 'rgba(255,248,231,0.75)';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // Score popups rising from threaded rings.
  for (const pop of G.popups) {
    const p = project(cam, pop.x, pop.y, pop.z);
    if (!p) continue;
    ctx.globalAlpha = clamp(pop.life / 1.2, 0, 1);
    ctx.font = '900 ' + Math.round(clamp(p.s * 22, 15, 44)) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = pop.colour;
    ctx.fillText(pop.text, p.x, p.y);
    ctx.globalAlpha = 1;
  }
  // Letter parcels descending under little paper parachutes.
  for (const drop of G.drops) {
    const p = project(cam, drop.x, drop.y, drop.z);
    if (!p) continue;
    const w = clamp(13 * p.s, 4, 52);
    ctx.strokeStyle = 'rgba(255,248,231,0.9)';
    ctx.lineWidth = clamp(p.s * 0.8, 0.8, 2.6);
    ctx.beginPath();
    ctx.arc(p.x, p.y - w * 0.7, w * 0.85, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.85, p.y - w * 0.7); ctx.lineTo(p.x, p.y);
    ctx.moveTo(p.x + w * 0.85, p.y - w * 0.7); ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = '#f3e2b8';
    ctx.fillRect(p.x - w / 2, p.y, w, w * 0.66);
    ctx.strokeStyle = '#b5523c';
    ctx.strokeRect(p.x - w / 2, p.y, w, w * 0.66);
  }
  for (const part of G.particles) {
    const p = project(cam, part.x, part.y, part.z);
    if (!p) continue;
    ctx.globalAlpha = clamp(part.life, 0, 1);
    ctx.fillStyle = part.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(part.size * p.s * 0.5, 1.4, 9), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
