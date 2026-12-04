// Starfall Frontier — every tuning number, colour and piece of fiction in one place.
// The playfield is a fixed 1280x720 logical canvas; the world itself is a much larger
// star map (WORLD_W x WORLD_H) that the camera pans across as the ship flies.
export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 3400, height: 2100 };

// Fixed simulation step, in seconds: 60 updates a second whatever the display rate.
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 300, // px/s^2 while a thruster key is held
  maxSpeed: 330,
  drag: 0.35, // per second, gentle space drag so drift stays visible but controllable
  brake: 240, // px/s^2 while Space is held
  thrustFuelPerSec: 1.4, // fuel burned per second of thrust
  scanFuel: 2,
  mineFuel: 1,
  startFuel: 100,
  maxFuel: 100,
};

export const ECONOMY = {
  startCredits: 60,
  oreSellPrice: 2, // credits per ore
  crystalSellPrice: 6, // credits per crystal
  refuelPrice: 1, // credits per 2 fuel
  refuelRate: 2,
  orePerMineMin: 8,
  orePerMineMax: 14,
  crystalPerMineMin: 3,
  crystalPerMineMax: 5,
  mineSolCost: 0.4, // Sols an action takes
  scanSolCost: 0.2,
  solPerSecond: 1 / 90, // one Sol every 90 seconds of flight
  emergencyOreCost: 10, // ore refined into fuel when stranded
  emergencyFuel: 25,
};

export const MISSIONS = [
  { id: 'scan3', text: 'Pindai 3 planet berbeda' },
  { id: 'ore40', text: 'Tambang 40 Ore' },
  { id: 'crystal12', text: 'Kumpulkan 12 Crystal (Nyx)' },
  { id: 'artifact', text: 'Pulihkan Artefak (Zharik)' },
  { id: 'credits150', text: 'Kumpulkan 150 Credits' },
  { id: 'home', text: 'Kembali ke Stasiun Veyra' },
];

export const PALETTE = {
  backdrop: '#070b1a',
  nebulaA: '#1b2a52',
  nebulaB: '#3a1b4d',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#2c3d66',
  text: '#e8eefc',
  muted: '#93a1c4',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  ore: '#e07840',
  crystal: '#7fe7d4',
  danger: '#e5534b',
  good: '#7ee787',
  ship: '#ffd166',
  shipEdge: '#ff9f1c',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_MONO = '"Cascadia Mono", "SF Mono", Consolas, monospace';

/** Seeded RNG (mulberry32) so the starfield and mine yields are identical every run. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
