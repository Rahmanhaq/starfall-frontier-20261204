// Starfall Frontier — game loop and wiring: fixed-step simulation, keyboard/mouse
// actions, pause/victory/game-over screens, and the ?shot=… deterministic scenes
// used for screenshots. Exposes window.__sf for play-testing (state + actions).
import { FIELD, STEP } from './config.js';
import { createWorld, doEmergencyRefine, doMine, doRecoverArtifact, doRefuel, doScan, doSell, planetInRange, worldTick } from './world.js';
import { PLANETS } from './world.js';
import { stepShip } from './physics.js';
import { bindInput, consumeKey, createInput, thrustVector } from './input.js';
import { buttonAt, render } from './render.js';
import { setMuted, sfx, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;

let state = createWorld(seed);
const input = createInput();
bindInput(input, canvas);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = FIELD.width * dpr;
  canvas.height = FIELD.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
window.addEventListener('resize', resize);

// Deterministic screenshot mode: stage the scene once, draw one frame, stop.
const shotName = params.get('shot');
if (shotName) {
  const staged = stageShot(shotName, state);
  state.screen = staged.screen;
  render(ctx, state);
  window.__sf = { state, shot: shotName };
} else {
  startLoop();
}

function startLoop() {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      tick(STEP);
      acc -= STEP;
    }
    render(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function doAction(id) {
  unlockAudio();
  if (state.screen !== 'play') return;
  const ok =
    id === 'scan' ? doScan(state)
    : id === 'mine' ? doMine(state)
    : id === 'artifact' ? doRecoverArtifact(state)
    : id === 'refuel' ? doRefuel(state)
    : id === 'sell' ? doSell(state)
    : id === 'refine' ? doEmergencyRefine(state)
    : false;
  if (ok) {
    if (id === 'scan') sfx.scan();
    else if (id === 'mine') sfx.mine();
    else sfx.coin();
    if (state.screen === 'victory') sfx.win();
  }
}

function tick(dt) {
  // Global keys work on every screen.
  if (consumeKey(input, 'Enter') || consumeKey(input, 'enter')) {
    unlockAudio();
    if (state.screen === 'title') { state.screen = 'play'; sfx.click(); }
    else if (state.screen === 'victory' || state.screen === 'over') {
      state = createWorld(seed);
      window.__sf.state = state; // keep the test hook on the fresh world
    }
  }
  if (consumeKey(input, 'm') || consumeKey(input, 'M')) {
    setMuted(!state.muted);
    state.muted = !state.muted;
  }
  if (state.screen === 'play' && consumeKey(input, 'p')) state.screen = 'pause';
  else if (state.screen === 'pause' && consumeKey(input, 'p')) state.screen = 'play';

  if (state.screen !== 'play') return;

  // Mouse: click a HUD button, else click a planet to target it.
  if (input.mouse.clicked) {
    input.mouse.clicked = false;
    const btn = buttonAt(input.mouse.clickX, input.mouse.clickY);
    if (btn) { doAction(btn); return; }
    const cam = { x: Math.max(0, Math.min(3400 - FIELD.width, state.ship.x - FIELD.width / 2)), y: Math.max(0, Math.min(2100 - FIELD.height, state.ship.y - FIELD.height / 2)) };
    const wx = input.mouse.clickX + cam.x, wy = input.mouse.clickY + cam.y;
    let best = null, bestD = Infinity;
    for (const p of PLANETS) {
      const d = Math.hypot(wx - p.x, wy - p.y);
      if (d < p.radius + 30 && d < bestD) { best = p; bestD = d; }
    }
    if (best) { state.targetId = best.id; sfx.click(); }
  }

  // Action keys.
  if (consumeKey(input, 'e')) doAction('scan');
  if (consumeKey(input, 'q')) doAction('mine');
  if (consumeKey(input, 'r')) doAction('artifact');
  if (consumeKey(input, 'f')) doAction('refuel');
  if (consumeKey(input, 'g')) doAction('sell');
  if (consumeKey(input, 'h')) doAction('refine');

  const tv = thrustVector(input);
  stepShip(state, tv, dt);
  worldTick(state, dt);
  if (state.screen === 'over') sfx.lose();
  if (state.screen === 'victory') sfx.win();
}

// Test hooks: the play-test drives the same state the player sees.
window.__sf = window.__sf || {};
window.__sf.state = state;
window.__sf.doAction = doAction;
window.__sf.tick = tick;
window.__sf.planetInRange = () => planetInRange(state);
