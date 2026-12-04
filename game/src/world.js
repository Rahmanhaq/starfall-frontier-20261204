// Starfall Frontier — the world: seven named places, the mission chain, and every
// action the pilot can take at a planet (scan, mine, recover, refuel, sell, refine).
// All fiction here is original: no real planet, no commercial game's names.
import { ECONOMY, MISSIONS, SHIP, WORLD, makeRng } from './config.js';
import { addLog } from './log.js';

export const PLANETS = [
  { id: 'veyra', name: 'Stasiun Veyra', kind: 'station', x: 420, y: 1050, radius: 58, color: '#4fc3f7', ring: '#2c7fb8',
    ore: 0, crystal: 0, blurb: 'Stasiun asal. Isi fuel, jual hasil tambang.', special: 'home' },
  { id: 'kessel', name: 'Kessel Reach', kind: 'planet', x: 950, y: 520, radius: 62, color: '#e07840', ring: '#8a4a22',
    ore: 1, crystal: 0, blurb: 'Dataran basal kaya Ore. Tambang pertama yang aman.', special: 'ore' },
  { id: 'caelum', name: 'Caelum Drift', kind: 'anomaly', x: 1850, y: 320, radius: 46, color: '#b78cff', ring: '#6a3fb5',
    ore: 0, crystal: 1, blurb: 'Anomali gravitasi; debu Crystal melayang di orbitnya.', special: 'crystal' },
  { id: 'thalor', name: 'Thalor Prime', kind: 'planet', x: 1500, y: 1450, radius: 72, color: '#7ee787', ring: '#3d7a44',
    ore: 1, crystal: 0, blurb: 'Hutan spora raksasa. Ore melimpah di kawahnya.', special: 'ore' },
  { id: 'nyx', name: 'Nyx Hollow', kind: 'planet', x: 2250, y: 620, radius: 52, color: '#7fe7d4', ring: '#2f8f7d',
    ore: 0, crystal: 1, blurb: 'Gua kristal bercahaya — sumber Crystal terbaik.', special: 'crystal' },
  { id: 'ostran', name: 'Ostran Reef', kind: 'planet', x: 2650, y: 1560, radius: 66, color: '#f2a65a', ring: '#9a6a2a',
    ore: 1, crystal: 1, blurb: 'Terumbu asteroid; Ore dan sedikit Crystal.', special: 'mixed' },
  { id: 'zharik', name: 'Zharik Vault', kind: 'ruin', x: 3000, y: 1010, radius: 56, color: '#f2c94c', ring: '#8a7420',
    ore: 0, crystal: 0, blurb: 'Reruntuhan kuno. Artefak Starfall terkubur di sini.', special: 'artifact' },
];

export const DOCK_RANGE = 46; // extra px beyond a planet's radius where actions work
export const SCAN_RANGE = 260; // scan answers from this far out

export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({ x: rng() * WORLD.width, y: rng() * WORLD.height, r: 0.6 + rng() * 1.7, tw: rng() * 6.28, layer: rng() < 0.5 ? 0 : 1 });
  }
  const state = {
    seed,
    rng,
    stars,
    screen: 'title', // title | play | pause | victory | over
    ship: { x: 420, y: 880, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    particles: [],
    fuel: SHIP.startFuel,
    ore: 0,
    crystal: 0,
    credits: ECONOMY.startCredits,
    sol: 1.0,
    scanned: new Set(),
    minedOreTotal: 0,
    minedCrystalTotal: 0,
    artifact: false,
    targetId: null,
    dockedId: null,
    scanFlash: 0, // 0..1, scan ring animation
    scanTarget: null,
    message: '',
    messageUntil: 0,
    time: 0,
    missions: MISSIONS.map((m) => ({ ...m, done: false })),
    log: { entries: [] },
    muted: false,
    best: 0,
  };
  addLog(state.log, state.sol, 'Kapal SF-7 "Komet Kecil" lepas dari Stasiun Veyra.', 'info');
  addLog(state.log, state.sol, 'Misi: pindai 3 planet, tambang, dan temukan Artefak Starfall.', 'info');
  return state;
}

/** The planet the ship can act on right now (inside dock range), else null. */
export function planetInRange(state) {
  for (const p of PLANETS) {
    const dx = state.ship.x - p.x, dy = state.ship.y - p.y;
    if (Math.hypot(dx, dy) <= p.radius + DOCK_RANGE) return p;
  }
  return null;
}

/** Nearest unscanned planet within scan range, else nearest planet in range. */
export function scanAnswer(state) {
  let best = null, bestD = Infinity;
  for (const p of PLANETS) {
    const d = Math.hypot(state.ship.x - p.x, state.ship.y - p.y);
    if (d <= SCAN_RANGE && d < bestD) { best = p; bestD = d; }
  }
  return best;
}

function flashMessage(state, text) {
  state.message = text;
  state.messageUntil = state.time + 3.5;
}

function markMission(state, id) {
  const m = state.missions.find((x) => x.id === id);
  if (m && !m.done) {
    m.done = true;
    addLog(state.log, state.sol, `Misi selesai: ${m.text}`, 'good');
  }
}

export function checkMissions(state) {
  if (state.scanned.size >= 3) markMission(state, 'scan3');
  if (state.minedOreTotal >= 40) markMission(state, 'ore40');
  if (state.minedCrystalTotal >= 12) markMission(state, 'crystal12');
  if (state.artifact) markMission(state, 'artifact');
  if (state.credits >= 150) markMission(state, 'credits150');
  const nearHome = PLANETS[0];
  const home = Math.hypot(state.ship.x - nearHome.x, state.ship.y - nearHome.y) <= nearHome.radius + DOCK_RANGE;
  if (state.artifact && state.credits >= 150 && home) markMission(state, 'home');
  if (state.missions.every((m) => m.done) && state.screen === 'play') {
    state.screen = 'victory';
    addLog(state.log, state.sol, 'SEMUA MISI SELESAI — Artefak Starfall kembali ke Veyra!', 'good');
  }
}

export function doScan(state) {
  if (state.screen !== 'play') return false;
  const p = scanAnswer(state);
  if (!p) { flashMessage(state, 'Scan: tidak ada planet dalam jangkauan.'); return false; }
  if (state.fuel < SHIP.scanFuel) { flashMessage(state, 'Fuel kurang untuk scan.'); return false; }
  state.fuel -= SHIP.scanFuel;
  state.sol += ECONOMY.scanSolCost;
  state.scanFlash = 1;
  state.scanTarget = p;
  const first = !state.scanned.has(p.id);
  state.scanned.add(p.id);
  addLog(state.log, state.sol, `Memindai ${p.name}: ${p.blurb}`, first ? 'good' : 'info');
  if (p.special === 'artifact' && first) {
    addLog(state.log, state.sol, 'Sinyal artefak terdeteksi di Zharik Vault! Pulihkan dengan tombol Artefak.', 'good');
  }
  checkMissions(state);
  return true;
}

export function doMine(state) {
  if (state.screen !== 'play') return false;
  const p = planetInRange(state);
  if (!p) { flashMessage(state, 'Tambang: merapat dulu ke sebuah planet.'); return false; }
  if (p.ore === 0 && p.crystal === 0) { flashMessage(state, `${p.name} tidak punya bahan tambang.`); return false; }
  if (state.fuel < SHIP.mineFuel) { flashMessage(state, 'Fuel kurang untuk menambang.'); return false; }
  state.fuel -= SHIP.mineFuel;
  state.sol += ECONOMY.mineSolCost;
  const r = state.rng;
  if (p.ore) {
    const n = ECONOMY.orePerMineMin + Math.floor(r() * (ECONOMY.orePerMineMax - ECONOMY.orePerMineMin + 1));
    state.ore += n; state.minedOreTotal += n;
    addLog(state.log, state.sol, `Menambang di ${p.name}: Ore +${n} (total ${state.minedOreTotal})`, 'info');
  }
  if (p.crystal) {
    const n = ECONOMY.crystalPerMineMin + Math.floor(r() * (ECONOMY.crystalPerMineMax - ECONOMY.crystalPerMineMin + 1));
    state.crystal += n; state.minedCrystalTotal += n;
    addLog(state.log, state.sol, `Menambang di ${p.name}: Crystal +${n} (total ${state.minedCrystalTotal})`, 'good');
  }
  checkMissions(state);
  return true;
}

export function doRecoverArtifact(state) {
  if (state.screen !== 'play') return false;
  const p = planetInRange(state);
  if (!p || p.id !== 'zharik') { flashMessage(state, 'Artefak hanya ada di Zharik Vault.'); return false; }
  if (!state.scanned.has('zharik')) { flashMessage(state, 'Pindai Zharik Vault dulu untuk menemukan artefaknya.'); return false; }
  if (state.artifact) { flashMessage(state, 'Artefak sudah di kapal.'); return false; }
  state.artifact = true;
  state.sol += ECONOMY.mineSolCost;
  addLog(state.log, state.sol, 'Artefak Starfall dipulihkan! Bawa pulang ke Stasiun Veyra.', 'good');
  checkMissions(state);
  return true;
}

export function doRefuel(state) {
  if (state.screen !== 'play') return false;
  const p = planetInRange(state);
  if (!p || p.id !== 'veyra') { flashMessage(state, 'Isi fuel hanya di Stasiun Veyra.'); return false; }
  if (state.fuel >= SHIP.maxFuel) { flashMessage(state, 'Tangki fuel sudah penuh.'); return false; }
  const want = SHIP.maxFuel - state.fuel;
  const affordable = Math.floor(state.credits / ECONOMY.refuelPrice) * ECONOMY.refuelRate;
  const got = Math.min(want, affordable);
  if (got <= 0) { flashMessage(state, 'Credits kurang untuk isi fuel. Jual Ore dulu.'); return false; }
  state.fuel += got;
  state.credits -= Math.ceil(got / ECONOMY.refuelRate) * ECONOMY.refuelPrice;
  addLog(state.log, state.sol, `Isi fuel di Veyra: +${got} Fuel (${state.credits} Credits tersisa)`, 'info');
  return true;
}

export function doSell(state) {
  if (state.screen !== 'play') return false;
  const p = planetInRange(state);
  if (!p || p.id !== 'veyra') { flashMessage(state, 'Jual hasil tambang hanya di Stasiun Veyra.'); return false; }
  if (state.ore === 0 && state.crystal === 0) { flashMessage(state, 'Tidak ada Ore/Crystal untuk dijual.'); return false; }
  const gain = state.ore * ECONOMY.oreSellPrice + state.crystal * ECONOMY.crystalSellPrice;
  addLog(state.log, state.sol, `Menjual ${state.ore} Ore + ${state.crystal} Crystal: +${gain} Credits`, 'good');
  state.ore = 0; state.crystal = 0; state.credits += gain;
  checkMissions(state);
  return true;
}

export function doEmergencyRefine(state) {
  if (state.screen !== 'play') return false;
  if (state.ore < ECONOMY.emergencyOreCost) { flashMessage(state, 'Butuh 10 Ore untuk refine darurat.'); return false; }
  if (state.fuel > 10) { flashMessage(state, 'Refine darurat hanya saat fuel hampir habis.'); return false; }
  state.ore -= ECONOMY.emergencyOreCost;
  state.fuel = Math.min(SHIP.maxFuel, state.fuel + ECONOMY.emergencyFuel);
  addLog(state.log, state.sol, `Refine darurat: 10 Ore → +${ECONOMY.emergencyFuel} Fuel`, 'info');
  return true;
}

/** One fixed simulation step: time, scan flash decay, game-over check. */
export function worldTick(state, dt) {
  state.time += dt;
  state.sol += ECONOMY.solPerSecond * dt;
  if (state.scanFlash > 0) state.scanFlash = Math.max(0, state.scanFlash - dt * 1.4);
  if (state.fuel <= 0 && state.screen === 'play') {
    const speed = Math.hypot(state.ship.vx, state.ship.vy);
    if (speed < 12 && state.ore < ECONOMY.emergencyOreCost) {
      state.screen = 'over';
      addLog(state.log, state.sol, 'Fuel habis dan kapal melayang tanpa daya. Misi gagal.', 'bad');
    }
  }
}
