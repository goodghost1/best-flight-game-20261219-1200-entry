// Foldline Post main loop: fixed-step flight simulation, layered canvas
// rendering (sky, terrain, currents, rings, paper plane, instruments),
// screen flow, click zones and the ?shot= staging used for screenshots.

import { COURSES } from './config-courses.js';
import {
  G, newCourse, setFold, startFlying, stepFlight,
} from './state-flight.js';
import { camera, H, W } from './world-projection.js';
import { drawRainAndWeather, drawSky, drawTerrain } from './render-sky-terrain.js';
import { drawCurrents, drawGustFront, drawPatchesTrailParticles, drawRings } from './render-currents-rings.js';
import { drawFellowPostPlanes, drawPaperPlane, drawPlaneShadow } from './render-paper-plane.js';
import { drawHud } from './render-hud-instruments.js';
import {
  drawBriefing, drawCrashed, drawHelp, drawLanded, drawPaused, drawTitle,
} from './render-screens.js';
import { flightInput, installInput } from './input-controls.js';
import { ensureAudio, playEvent, updatePad, updateWind } from './audio-post.js';
import { runAutotest, stageShot } from './autopilot-shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let buttons = [];
let lastStatus = '';

try {
  G.best = Number(localStorage.getItem('foldline-post-best') || 0) || 0;
  G.stampsWon = new Set(JSON.parse(localStorage.getItem('foldline-post-stamps') || '[]'));
  G.muted = localStorage.getItem('foldline-post-muted') === '1';
} catch { G.best = 0; }

function saveBest() {
  try { localStorage.setItem('foldline-post-best', String(G.best)); localStorage.setItem('foldline-post-stamps', JSON.stringify([...G.stampsWon])); } catch { /* private mode */ }
}

function goTitle() {
  const courseIndex = G.courseIndex;
  newCourse(courseIndex);
  G.phase = 'title';
  G.z = 700; G.x = -24; G.y = 126; G.bank = -12; G.speed = 104; G.time = 30;
}

function launch() {
  ensureAudio();
  if (G.phase === 'title') {
    newCourse(G.courseIndex);
    G.phase = 'briefing';
  } else if (G.phase === 'briefing') {
    startFlying();
  } else if (G.phase === 'landed') {
    const next = Math.min(COURSES.length - 1, G.courseIndex + 1);
    if (G.courseIndex >= COURSES.length - 1) G.totalScore = 0;
    newCourse(next);
    G.phase = 'briefing';
  } else if (G.phase === 'crashed') {
    newCourse(G.courseIndex);
    G.phase = 'briefing';
  }
}

function handleAction(action, point) {
  ensureAudio();
  if (action === 'click' && point) {
    const hit = buttons.find((b) => point.x >= b.x && point.x <= b.x + b.w
      && point.y >= b.y && point.y <= b.y + b.h);
    if (!hit) return;
    if (hit.action === 'course') {
      newCourse(hit.index);
      G.phase = 'briefing';
      G.z = 700; G.x = -24; G.y = 126; G.time = 24;
    } else if (hit.action === 'fly') {
      G.totalScore = 0;
      newCourse(0);
      startFlying();
    } else if (hit.action === 'briefing' || hit.action === 'launch' || hit.action === 'next') launch();
    else if (hit.action === 'refly') { newCourse(G.courseIndex); G.phase = 'briefing'; }
    else if (hit.action === 'title') goTitle();
    return;
  }
  if (action === 'foldCycle') {
    if (G.phase === 'flying') setFold((G.foldIndex + 1) % 3);
    return;
  }
  if (action.startsWith('fold')) {
    const index = Number(action.slice(4));
    if (G.phase === 'title') {
      newCourse(Math.min(index, COURSES.length - 1));
      G.phase = 'briefing';
      G.z = 700; G.x = -24; G.y = 126; G.time = 24;
    } else if (G.phase === 'flying') setFold(index);
    return;
  }
  switch (action) {
    case 'confirm': launch(); break;
    case 'refly':
      if (G.phase === 'flying' || G.phase === 'landed' || G.phase === 'crashed') {
        newCourse(G.courseIndex);
        G.phase = 'briefing';
      }
      break;
    case 'escape':
      if (G.help) G.help = false;
      else if (G.phase !== 'title') goTitle();
      break;
    case 'camera':
      G.camera = G.camera === 'chase' ? 'nose' : 'chase';
      break;
    case 'pause':
      if (G.phase === 'flying') G.paused = !G.paused;
      break;
    case 'mute':
      G.muted = !G.muted;
      try { localStorage.setItem('foldline-post-muted', G.muted ? '1' : '0'); } catch { /* private mode */ }
      break;
    case 'help': G.help = !G.help; break;
  }
}

installInput(canvas, handleAction);

function render(input) {
  const cam = camera();
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(cam.roll);
  ctx.translate(-W / 2, -H / 2);
  drawSky(ctx, cam);
  drawTerrain(ctx, cam);
  drawCurrents(ctx, cam);
  drawPlaneShadow(ctx, cam);
  drawFellowPostPlanes(ctx, cam);
  drawRings(ctx, cam);
  drawGustFront(ctx, cam);
  drawPatchesTrailParticles(ctx, cam);
  drawPaperPlane(ctx, cam, input);
  // Speed lines streaming past the camera at dart pace.
  if (G.phase === 'flying' && G.speed > 118) {
    ctx.strokeStyle = 'rgba(255,248,231,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const sx = (i * 197 + Math.floor(G.time * 22) * 61) % 1280;
      const sy = (i * 149 + Math.floor(G.time * 30) * 83) % 720;
      const len = 26 + (G.speed - 118) * 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (sx < 640 ? -len : len), sy + len * 0.18);
      ctx.stroke();
    }
  }
  if (G.phase === 'flying' && G.stalled) {
    ctx.fillStyle = 'rgba(255,93,93,0.06)';
    ctx.fillRect(0, 0, 1280, 720);
  }
  ctx.restore();
  // Dusk deepens over the whole frame as last light runs out.
  if (G.phase === 'flying' && G.duskLeft < 60) {
    ctx.fillStyle = 'rgba(24,16,54,' + ((60 - G.duskLeft) / 60 * 0.22).toFixed(3) + ')';
    ctx.fillRect(0, 0, 1280, 720);
  }
  drawRainAndWeather(ctx);
  // Gentle vignette so the lit instruments sit on a finished frame.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(8,10,26,0)');
  vig.addColorStop(1, 'rgba(8,10,26,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  buttons = [];
  if (G.phase === 'flying' || G.phase === 'rollout' || G.phase === 'tumbling') {
    drawHud(ctx, cam);
    if (G.help) drawHelp(ctx);
    if (G.paused) drawPaused(ctx);
  } else if (G.phase === 'title') buttons = drawTitle(ctx);
  else if (G.phase === 'briefing') buttons = drawBriefing(ctx);
  else if (G.phase === 'landed') buttons = drawLanded(ctx);
  else if (G.phase === 'crashed') buttons = drawCrashed(ctx);

  const line = G.phase === 'flying'
    ? G.course.short + ': ' + Math.round(G.speed) + 'kt, ' + Math.round(G.y)
      + 'm, rings ' + G.ringsHit + '/' + G.course.rings
      + ', letters ' + G.lettersDone + '/' + G.course.letters
    : 'Foldline Post ' + G.phase;
  if (line !== lastStatus) { status.textContent = line; lastStatus = line; }
}

if (shot === 'perf') {
  stageShot('cover');
  const t0 = performance.now();
  for (let i = 0; i < 180; i++) render({});
  const ms = (performance.now() - t0) / 180;
  document.title = 'PERF ' + ms.toFixed(2) + 'ms/frame';
} else if (shot === 'autotest') {
  runAutotest();
  render({});
} else if (shot) {
  stageShot(shot);
  render({});
  // One still frame is the screenshot; keep redrawing the same staged
  // state so a late capture still shows it exactly.
  setInterval(() => render({}), 500);
} else {
  goTitle();
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const input = flightInput();
    if ((G.phase === 'flying' || G.phase === 'rollout' || G.phase === 'tumbling') && !G.paused && !G.help) {
      accumulator += dt;
      const step = 1 / 60;
      while (accumulator >= step) {
        stepFlight(step, input);
        accumulator -= step;
      }
      for (const event of G.events.splice(0)) {
        playEvent(event);
        if (event.type === 'landed' || event.type === 'stamp') saveBest();
      }
    } else if (G.phase === 'title' || G.phase === 'briefing') {
      G.time += dt; // clouds, windmills and ribbons stay alive in menus
      G.bank = Math.sin(G.time * 0.5) * 13;
      G.z += dt * 20; // slow postal drift behind the panels
      if (G.z > G.course.length - 1600) G.z = 700;
    }
    updateWind();
    updatePad();
    render(input);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
