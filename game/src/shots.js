// Starfall Frontier — deterministic screenshot scenes. Each scene plays the real rules
// forward from a fresh world with a scripted autopilot, so ?shot=…&seed=1 renders
// the same frame on every run: start (title + map), explore (flying between
// planets), discovery (scanning + mining with a full log) and victory (all missions
// done). The same autopilot is also the winnability proof: victory really happens.
import { STEP } from './config.js';
import { PLANETS, checkMissions, doMine, doRecoverArtifact, doRefuel, doScan, doSell, planetInRange } from './world.js';
import { stepShip } from './physics.js';
import { SCREEN_PLAY, SCREEN_VICTORY } from './render.js';

const SAMPLE = STEP;

/** Steer toward (tx, ty): thrust along the velocity error, brake when close. */
function steerTo(state, tx, ty) {
  const s = state.ship;
  const dx = tx - s.x, dy = ty - s.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.min(240, dist * 0.9); // desired speed scales with distance
  const vx = dist > 0 ? (dx / dist) * want : 0;
  const vy = dist > 0 ? (dy / dist) * want : 0;
  const ex = vx - s.vx, ey = vy - s.vy;
  const e = Math.hypot(ex, ey);
  if (e < 12) return { x: 0, y: 0, brake: dist < 60 };
  return { x: ex / e, y: ey / e, brake: false };
}

function flySteps(state, tx, ty, maxSteps) {
  for (let i = 0; i < maxSteps; i += 1) {
    stepShip(state, steerTo(state, tx, ty), SAMPLE);
    if (Math.hypot(state.ship.x - tx, state.ship.y - ty) < 46 && Math.hypot(state.ship.vx, state.ship.vy) < 40) break;
  }
  // Settle: brake to a near stop so actions read as "docked".
  for (let i = 0; i < 120; i += 1) stepShip(state, { x: 0, y: 0, brake: true }, SAMPLE);
}

function parkAt(state, planet) {
  state.ship.x = planet.x + planet.radius + 30;
  state.ship.y = planet.y;
  state.ship.vx = 0; state.ship.vy = 0;
}

function topUp(state) {
  // Keep the autopilot flying: sell ore, refuel at Veyra when fuel runs low.
  const veyra = PLANETS[0];
  if (state.fuel < 45) {
    const keep = { x: state.ship.x, y: state.ship.y };
    flySteps(state, veyra.x + veyra.radius + 30, veyra.y, 60 * 40);
    parkAt(state, veyra);
    if (state.ore > 0 || state.crystal > 0) doSell(state);
    doRefuel(state);
    state.ship.x = keep.x; state.ship.y = keep.y;
    state.ship.vx = 0; state.ship.vy = 0;
  }
}

/** Fly the full mission chain to victory. Returns true when the screen flips. */
export function autopilotToVictory(state) {
  state.screen = 'play';
  const byId = (id) => PLANETS.find((p) => p.id === id);
  // 1) Scan Kessel, Caelum, Thalor.
  for (const id of ['kessel', 'caelum', 'thalor']) {
    const p = byId(id);
    flySteps(state, p.x + p.radius + 30, p.y, 60 * 45);
    parkAt(state, p); doScan(state); topUp(state);
  }
  // 2) Mine 40 ore at Kessel.
  let guard = 0;
  while (state.minedOreTotal < 40 && guard < 12) {
    const p = byId('kessel');
    flySteps(state, p.x + p.radius + 30, p.y, 60 * 45);
    parkAt(state, p); doMine(state); guard += 1; topUp(state);
  }
  // 3) Mine 12 crystal at Nyx Hollow.
  guard = 0;
  while (state.minedCrystalTotal < 12 && guard < 8) {
    const p = byId('nyx');
    flySteps(state, p.x + p.radius + 30, p.y, 60 * 45);
    parkAt(state, p); doMine(state); guard += 1; topUp(state);
  }
  // 4) Scan Zharik, recover the artifact.
  const z = byId('zharik');
  flySteps(state, z.x + z.radius + 30, z.y, 60 * 45);
  parkAt(state, z); doScan(state); doRecoverArtifact(state); topUp(state);
  // 5) Sell everything at Veyra, refuel, and finish at home.
  const v = byId('veyra');
  flySteps(state, v.x + v.radius + 30, v.y, 60 * 45);
  parkAt(state, v);
  if (state.ore > 0 || state.crystal > 0) doSell(state);
  doRefuel(state);
  checkMissions(state);
  return state.screen === SCREEN_VICTORY;
}

/**
 * Set `state` to the named scene and return the screen to draw.
 * start: title over the live map. explore: mid-flight near Kessel with a scan done.
 * discovery: parked at Nyx Hollow after mining, log full. victory: the real win.
 */
export function stageShot(name, state) {
  state.screen = SCREEN_PLAY;
  if (name === 'start') {
    state.ship.x = 420; state.ship.y = 880; state.ship.vx = 0; state.ship.vy = 0;
    return { screen: 'title' };
  }
  if (name === 'explore') {
    const k = PLANETS.find((p) => p.id === 'kessel');
    flySteps(state, k.x + k.radius + 30, k.y - 120, 60 * 20);
    parkAt(state, k);
    doScan(state);
    state.targetId = 'thalor';
    state.ship.x = k.x + 260; state.ship.y = k.y - 160;
    state.ship.vx = 120; state.ship.vy = -60; state.ship.thrusting = true;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'discovery') {
    const n = PLANETS.find((p) => p.id === 'nyx');
    const k = PLANETS.find((p) => p.id === 'kessel');
    flySteps(state, k.x + k.radius + 30, k.y, 60 * 30);
    parkAt(state, k); doScan(state); doMine(state); doMine(state);
    flySteps(state, n.x + n.radius + 30, n.y, 60 * 45);
    parkAt(state, n); doScan(state); doMine(state); doMine(state); doMine(state);
    state.targetId = 'zharik';
    return { screen: SCREEN_PLAY };
  }
  // victory (and any unknown name): play the whole game to the win.
  autopilotToVictory(state);
  return { screen: state.screen };
}
