// Synthesised sound: wind that rises with speed, paper flaps, fold rustle,
// ring chimes pitched by combo, gust warnings and a landing thump. No
// audio files, no network; the context starts on the first user gesture.

import { G, inRain } from './state-flight.js';

let ctx = null;
let windGain = null;
let windFilter = null;

export function ensureAudio() {
  if (ctx || typeof window === 'undefined') return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28;
    data[i] = last * 1.6;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 520;
  windFilter.Q.value = 0.7;
  windGain = ctx.createGain();
  windGain.gain.value = 0;
  source.connect(windFilter).connect(windGain).connect(ctx.destination);
  source.start();
}

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
  if (!ctx || G.muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, freq, gain = 0.12) {
  if (!ctx || G.muted) return;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain;
  source.connect(filter).connect(g).connect(ctx.destination);
  source.start();
}

export function playEvent(event) {
  if (!ctx || G.muted) return;
  switch (event.type) {
    case 'ring': {
      const base = 523 * Math.pow(1.122, Math.min(5, G.combo));
      tone(base, 0.34, 'sine', 0.18);
      tone(base * 1.5, 0.42, 'sine', 0.13, null, 0.07);
      tone(base * 2, 0.5, 'triangle', 0.09, null, 0.14);
      break;
    }
    case 'current': tone(event.synergy ? 988 : 740, 0.28, 'sine', 0.09, event.synergy ? 1319 : 880); break;
    case 'approach': tone(1175, 0.12, 'sine', 0.07); break;
    case 'miss': tone(220, 0.32, 'triangle', 0.13, 164); break;
    case 'fold': noiseBurst(0.22, 1800, 0.14); tone(392, 0.16, 'triangle', 0.07, 587); break;
    case 'flap': noiseBurst(0.13, 900, 0.07); break;
    case 'gustwarn': tone(880, 0.14, 'square', 0.05); tone(880, 0.14, 'square', 0.05, null, 0.2); break;
    case 'gust': noiseBurst(0.7, 420, 0.2); break;
    case 'damage': noiseBurst(0.3, 2400, 0.16); tone(147, 0.3, 'sawtooth', 0.06, 98); break;
    case 'patch': tone(659, 0.3, 'sine', 0.13); tone(988, 0.4, 'sine', 0.11, null, 0.1); break;
    case 'stamp': [784, 988, 1175].forEach((f, i) => tone(f, 0.34, 'triangle', 0.12, null, i * 0.09)); break;
    case 'landed':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.14, null, i * 0.13));
      noiseBurst(0.25, 300, 0.1);
      break;
    case 'crash': noiseBurst(0.8, 240, 0.24); tone(110, 0.8, 'sawtooth', 0.1, 55); break;
  }
}

// Gentle postal pad: slow chord roots under the wind, one bar per course
// mood. Scheduled from updateWind so mute and pause silence it too.
let padStep = -1;
const PAD_ROOTS = [196, 174.6, 164.8, 220];
export function updatePad() {
  if (!ctx || G.muted || G.paused) return;
  if (G.phase !== 'flying' && G.phase !== 'title' && G.phase !== 'briefing') return;
  const step = Math.floor(ctx.currentTime / 4.8);
  if (step === padStep) return;
  padStep = step;
  const root = PAD_ROOTS[step % PAD_ROOTS.length] * (G.courseIndex === 2 ? 0.89 : 1);
  for (const mult of [1, 1.5, 2]) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = root * mult;
    const t0 = ctx.currentTime;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.022 / mult, t0 + 1.4);
    g.gain.linearRampToValueAtTime(0, t0 + 4.9);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 5);
  }
}

export function updateWind() {
  if (!ctx || !windGain) return;
  const flying = G.phase === 'flying' && !G.paused && !G.muted;
  const raining = flying && inRain();
  const level = flying ? Math.min(0.24, 0.03 + G.speed / 900 + (G.inCurrent ? 0.035 : 0) + (raining ? 0.07 : 0)) : 0;
  windGain.gain.setTargetAtTime(level, ctx.currentTime, 0.25);
  windFilter.frequency.setTargetAtTime(340 + G.speed * 4.4 + (raining ? 620 : 0), ctx.currentTime, 0.3);
}
