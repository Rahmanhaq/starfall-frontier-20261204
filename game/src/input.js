// Starfall Frontier — input: keyboard thrust + action keys, mouse click to target
// a planet or press a HUD button. Coordinates are converted into logical 1280x720 space.
import { FIELD } from './config.js';

export function createInput() {
  return {
    keys: new Set(),
    // Edge-triggered presses: a quick tap survives until the next tick consumes it,
    // even if keyup already fired before the frame ran.
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    // One-shot action requests consumed by main.js each frame.
    actions: [],
  };
}

export function bindInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!e.repeat) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * FIELD.width;
    input.mouse.y = ((e.clientY - r.top) / r.height) * FIELD.height;
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.clickX = ((e.clientX - r.left) / r.width) * FIELD.width;
    input.mouse.clickY = ((e.clientY - r.top) / r.height) * FIELD.height;
    input.mouse.clicked = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** Thrust vector from held keys: WASD or arrows. */
export function thrustVector(input) {
  const k = input.keys;
  let x = 0, y = 0;
  if (k.has('a') || k.has('ArrowLeft')) x -= 1;
  if (k.has('d') || k.has('ArrowRight')) x += 1;
  if (k.has('w') || k.has('ArrowUp')) y -= 1;
  if (k.has('s') || k.has('ArrowDown')) y += 1;
  return { x, y, brake: k.has(' ') };
}

/** True once when the key was pressed since the last call (edge-triggered). */
export function consumeKey(input, key) {
  const k = key.length === 1 ? key.toLowerCase() : key;
  if (input.pressed.has(k)) {
    input.pressed.delete(k);
    return true;
  }
  return false;
}
