// Starfall Frontier — flight physics: thrust, inertia drift, braking, and the
// little exhaust particles that make thrust visible. Fuel burns only while thrusting.
import { SHIP, WORLD } from './config.js';

export function createParticles() {
  return [];
}

/** Apply one fixed step of thrust input to the ship. `input` is {x, y, brake}. */
export function stepShip(state, input, dt) {
  const ship = state.ship;
  const thrusting = (input.x !== 0 || input.y !== 0) && state.fuel > 0;
  if (thrusting) {
    const len = Math.hypot(input.x, input.y) || 1;
    const ax = (input.x / len) * SHIP.thrust;
    const ay = (input.y / len) * SHIP.thrust;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.thrustFuelPerSec * dt);
    ship.angle = Math.atan2(ay, ax);
    spawnExhaust(state, -ax, -ay);
  }
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const f = Math.max(0, speed - SHIP.brake * dt) / speed;
      ship.vx *= f; ship.vy *= f;
    }
  }
  // Gentle drag: drift stays visible, the ship never slides forever.
  const dragF = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragF; ship.vy *= dragF;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // World edges bounce softly instead of ending the run.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }
  ship.thrusting = thrusting;
  updateParticles(state, dt);
}

function spawnExhaust(state, ax, ay) {
  const ship = state.ship;
  const len = Math.hypot(ax, ay) || 1;
  for (let i = 0; i < 2; i += 1) {
    state.particles.push({
      x: ship.x - Math.cos(ship.angle) * 16 + (Math.random() - 0.5) * 6,
      y: ship.y - Math.sin(ship.angle) * 16 + (Math.random() - 0.5) * 6,
      vx: (-Math.cos(ship.angle)) * 90 + (Math.random() - 0.5) * 40,
      vy: (-Math.sin(ship.angle)) * 90 + (Math.random() - 0.5) * 40,
      life: 0.5,
      max: 0.5,
    });
  }
  if (state.particles.length > 240) state.particles.splice(0, state.particles.length - 240);
}

function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}
