// Chase-camera projection shared by every render module. The camera rides
// behind and above the paper plane; the whole world rolls a little against
// the bank so a turn reads in the horizon, not just in the aircraft.

import { G } from './state-flight.js';

export const W = 1280;
export const H = 720;

export function camera() {
  const nose = G.camera === 'nose';
  // Round-1 rebuild: camera closer and lower, horizon raised, so the
  // terrain fills the lower frame and the plane flies large in it
  // instead of shrinking inside a wall of instrument panels.
  return {
    x: G.x * (nose ? 1 : 0.92),
    y: G.y + (nose ? 2 : 12),
    z: G.z - (nose ? 4 : 48),
    horizon: 288 - G.pitch * 3.1 + (nose ? 26 : 0),
    roll: -G.bank * 0.0038,
    focal: 660 + Math.max(0, G.speed - 80) * 0.85,
  };
}

export function project(cam, x, y, z) {
  const dz = z - cam.z;
  if (dz < 6) return null;
  const s = cam.focal / dz;
  return {
    x: W / 2 + (x - cam.x) * s,
    y: cam.horizon - (y - cam.y) * s,
    s, dz,
  };
}

export function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
