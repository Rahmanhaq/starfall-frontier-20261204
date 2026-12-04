// Starfall Frontier — sound: tiny WebAudio oscillator blips, no audio files.
// Created lazily on the first user gesture; M toggles mute.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audioCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function unlockAudio() {
  const c = audioCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

/** One short tone. `freq` Hz, `dur` seconds, `type` oscillator shape, `gain` 0..1. */
export function blip(freq, dur = 0.08, type = 'sine', gain = 0.05) {
  if (muted) return;
  const c = audioCtx();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(g).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  } catch { /* audio is garnish, never fatal */ }
}

export const sfx = {
  scan() { blip(880, 0.12, 'sine', 0.06); setTimeout(() => blip(1320, 0.1, 'sine', 0.04), 90); },
  mine() { blip(220, 0.07, 'square', 0.04); setTimeout(() => blip(180, 0.07, 'square', 0.04), 70); },
  coin() { blip(660, 0.09, 'triangle', 0.06); setTimeout(() => blip(990, 0.12, 'triangle', 0.05), 80); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'triangle', 0.06), i * 140)); },
  lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'sawtooth', 0.04), i * 160)); },
  click() { blip(1200, 0.04, 'sine', 0.03); },
};
