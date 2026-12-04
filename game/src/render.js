// Starfall Frontier — the renderer: one canvas, parallax starfield, planets that read
// as places, a ship you recognise, and a HUD that always shows fuel, resources,
// the active mission and the discovery log. Buttons report their rects for clicks.
import { FIELD, PALETTE, FONT, FONT_MONO, WORLD } from './config.js';
import { PLANETS, SCAN_RANGE } from './world.js';
import { recentLog, solStamp } from './log.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_OVER = 'over';

// Rects of the clickable action buttons, refreshed every frame (logical coords).
export const buttons = [];

function rect(x, y, w, h) { return { x, y, w, h }; }
function inRect(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
export function buttonAt(x, y) {
  for (const b of buttons) if (inRect(b.rect, x, y)) return b.id;
  return null;
}

function cameraFor(state) {
  const cx = Math.max(FIELD.width / 2, Math.min(WORLD.width - FIELD.width / 2, state.ship.x));
  const cy = Math.max(FIELD.height / 2, Math.min(WORLD.height - FIELD.height / 2, state.ship.y));
  return { x: cx - FIELD.width / 2, y: cy - FIELD.height / 2 };
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill(); ctx.stroke();
}

/** Shorten `text` with an ellipsis so it fits `maxWidth` at the current font. */
function truncate(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 4 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut}…`;
}

function drawStars(ctx, state, cam) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Two soft nebula blobs, fixed in world space.
  for (const [nx, ny, nr, col] of [[700, 500, 520, PALETTE.nebulaA], [2600, 1500, 620, PALETTE.nebulaB], [1900, 300, 380, '#241a4d']]) {
    const g = ctx.createRadialGradient(nx - cam.x, ny - cam.y, 0, nx - cam.x, ny - cam.y, nr);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(7,11,26,0)');
    ctx.fillStyle = g;
    ctx.fillRect(nx - cam.x - nr, ny - cam.y - nr, nr * 2, nr * 2);
  }
  for (const s of state.stars) {
    const par = s.layer === 0 ? 0.35 : 0.7; // far layer drifts slower = parallax
    const sx = ((s.x * par - cam.x * par) % FIELD.width + FIELD.width) % FIELD.width;
    const sy = ((s.y * par - cam.y * par) % FIELD.height + FIELD.height) % FIELD.height;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 1.5 + s.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.layer === 0 ? '#8b93a3' : '#e8eefc';
    ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, p, cam, state) {
  const x = p.x - cam.x, y = p.y - cam.y;
  if (x < -160 || x > FIELD.width + 160 || y < -160 || y > FIELD.height + 160) return;
  // Orbit ring.
  ctx.strokeStyle = p.ring; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, p.radius + 14, 0, 6.2832); ctx.stroke();
  ctx.globalAlpha = 1;
  // Body with a light-side gradient and a couple of surface marks.
  const g = ctx.createRadialGradient(x - p.radius * 0.4, y - p.radius * 0.4, p.radius * 0.1, x, y, p.radius);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, p.color); g.addColorStop(1, '#0a0e1e');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, p.radius, 0, 6.2832); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.arc(x + p.radius * 0.3, y + p.radius * 0.25, p.radius * 0.32, 0, 6.2832); ctx.fill();
  ctx.beginPath(); ctx.arc(x - p.radius * 0.35, y + p.radius * 0.4, p.radius * 0.2, 0, 6.2832); ctx.fill();
  if (p.kind === 'station') {
    ctx.strokeStyle = '#e8eefc'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, p.radius + 6, 0.6, 2.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, p.radius + 6, 3.8, 5.6); ctx.stroke();
  }
  if (p.kind === 'ruin') {
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, p.radius * 0.55, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = PALETTE.gold; ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center'; ctx.fillText('✦', x, y + 5);
  }
  // Label + scanned tick.
  ctx.font = `bold 14px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillStyle = state.scanned.has(p.id) ? PALETTE.good : PALETTE.text;
  ctx.fillText(`${p.name}${state.scanned.has(p.id) ? ' ✓' : ''}`, x, y - p.radius - 22);
  ctx.font = `12px ${FONT}`; ctx.fillStyle = PALETTE.muted;
  const tag = p.special === 'ore' ? 'Ore' : p.special === 'crystal' ? 'Crystal' : p.special === 'mixed' ? 'Ore + Crystal' : p.special === 'artifact' ? 'Artefak?' : p.special === 'home' ? 'Stasiun' : 'Anomali';
  ctx.fillText(tag, x, y + p.radius + 20);
  // Target marker.
  if (state.targetId === p.id) {
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(x, y, p.radius + 26, 0, 6.2832); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawShip(ctx, state, cam) {
  const s = state.ship;
  const x = s.x - cam.x, y = s.y - cam.y;
  // Exhaust particles.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, 3, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle + Math.PI / 2);
  if (s.thrusting) {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(0, 26 + Math.random() * 8); ctx.lineTo(6, 12); ctx.closePath(); ctx.fill();
  }
  // Distinctive dart hull: gold body, dark canopy, twin fins.
  ctx.fillStyle = PALETTE.shipEdge;
  ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(12, 12); ctx.lineTo(5, 8); ctx.lineTo(-5, 8); ctx.lineTo(-12, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(8, 10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0a1a2e';
  ctx.beginPath(); ctx.arc(0, -4, 4, 0, 6.2832); ctx.fill();
  ctx.restore();
  // Scan ring answering the nearest planet.
  if (state.scanFlash > 0 && state.scanTarget) {
    const t = state.scanTarget;
    const r = (1 - state.scanFlash) * SCAN_RANGE + 30;
    ctx.strokeStyle = `rgba(127, 231, 212, ${state.scanFlash})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(t.x - cam.x, t.y - cam.y, r, 0, 6.2832); ctx.stroke();
  }
  // Dock-range hint.
  ctx.strokeStyle = 'rgba(232, 238, 252, 0.25)'; ctx.lineWidth = 1; ctx.setLineDash([4, 6]);
  ctx.beginPath(); ctx.arc(x, y, 60, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
}

function drawHud(ctx, state) {
  buttons.length = 0;
  // Top bar: title + resources, always visible.
  ctx.fillStyle = 'rgba(7, 11, 26, 0.85)';
  ctx.fillRect(0, 0, FIELD.width, 46);
  ctx.fillStyle = PALETTE.gold; ctx.font = `bold 17px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText('★ STARFALL FRONTIER', 14, 29);
  ctx.font = `14px ${FONT_MONO}`; ctx.fillStyle = PALETTE.text;
  const res = `Fuel ${Math.floor(state.fuel)}/100   Ore ${state.ore}   Crystal ${state.crystal}   Credits ${state.credits}   ${solStamp(state.sol)}${state.artifact ? '   ✦ Artefak' : ''}`;
  ctx.fillText(res, 250, 29);
  // Fuel bar.
  ctx.fillStyle = '#1a2338'; ctx.fillRect(1020, 16, 180, 14);
  ctx.fillStyle = state.fuel < 25 ? PALETTE.danger : PALETTE.fuel;
  ctx.fillRect(1020, 16, 180 * Math.max(0, state.fuel / 100), 14);
  ctx.strokeStyle = PALETTE.panelEdge; ctx.strokeRect(1020, 16, 180, 14);
  ctx.fillStyle = PALETTE.muted; ctx.font = `11px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillText('FUEL', 1012, 28); ctx.textAlign = 'left';

  // Left: mission list.
  panel(ctx, 12, 58, 300, 24 + state.missions.length * 24);
  ctx.fillStyle = PALETTE.gold; ctx.font = `bold 13px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText('MISI — selesaikan semua untuk menang', 22, 78);
  state.missions.forEach((m, i) => {
    const y = 100 + i * 24;
    ctx.fillStyle = m.done ? PALETTE.good : PALETTE.text;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`${m.done ? '☑' : '☐'} ${m.text}`, 22, y);
  });

  // Right: discovery log (lines truncated to the panel so nothing clips).
  const entries = recentLog(state.log, 9);
  panel(ctx, 980, 58, 288, 40 + entries.length * 19);
  ctx.fillStyle = PALETTE.gold; ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('LOG PENEMUAN', 992, 78);
  ctx.font = `12px ${FONT_MONO}`;
  entries.forEach((e, i) => {
    ctx.fillStyle = e.kind === 'good' ? PALETTE.good : e.kind === 'bad' ? PALETTE.danger : PALETTE.text;
    ctx.fillText(truncate(ctx, `[${solStamp(e.sol)}] ${e.text}`, 268), 992, 98 + i * 19);
  });

  // Bottom: contextual action buttons.
  const labels = [
    { id: 'scan', label: 'SCAN (E)' },
    { id: 'mine', label: 'TAMBANG (Q)' },
    { id: 'artifact', label: 'ARTEFAK (R)' },
    { id: 'refuel', label: 'ISI FUEL (F)' },
    { id: 'sell', label: 'JUAL (G)' },
    { id: 'refine', label: 'REFINE DARURAT (H)' },
  ];
  let bx = 12;
  ctx.font = `bold 13px ${FONT}`;
  for (const b of labels) {
    const w = ctx.measureText(b.label).width + 22;
    const r = rect(bx, FIELD.height - 44, w, 32);
    buttons.push({ id: b.id, rect: r });
    ctx.fillStyle = PALETTE.panel; ctx.strokeStyle = PALETTE.panelEdge;
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PALETTE.text; ctx.textAlign = 'center';
    ctx.fillText(b.label, r.x + r.w / 2, r.y + 21);
    bx += w + 8;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted; ctx.font = `12px ${FONT}`;
  ctx.fillText('WASD/Panah: thrust · Spasi: rem · Klik planet: target · P: jeda · M: suara', 12, FIELD.height - 52);
  if (state.message && state.time < state.messageUntil) {
    ctx.fillStyle = PALETTE.gold; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(state.message, FIELD.width / 2, 70);
    ctx.textAlign = 'left';
  }
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  panel(ctx, 340, 150, 600, 380);
  ctx.fillStyle = accent; ctx.font = `bold 34px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText(title, FIELD.width / 2, 215);
  ctx.fillStyle = PALETTE.text; ctx.font = `16px ${FONT}`;
  lines.forEach((l, i) => ctx.fillText(l, FIELD.width / 2, 260 + i * 30));
  ctx.textAlign = 'left';
}

export function render(ctx, state) {
  const cam = cameraFor(state);
  if (state.screen === 'title') {
    // Title shows the map too: ship parked near Veyra, planets labelled.
    drawStars(ctx, state, cam);
    for (const p of PLANETS) drawPlanet(ctx, p, cam, state);
    drawShip(ctx, state, cam);
    overlay(ctx, '★ STARFALL FRONTIER', [
      'Jelajahi 7 dunia. Pindai, tambang, dan pulihkan Artefak Starfall.',
      'Fuel membuat setiap rute jadi keputusan — isi ulang di Stasiun Veyra.',
      '',
      'Tekan ENTER atau klik untuk mulai · WASD terbang · E scan · Q tambang',
      `Fuel ${Math.floor(state.fuel)} · Ore ${state.ore} · Crystal ${state.crystal} · Credits ${state.credits} · ${solStamp(state.sol)}`,
    ], PALETTE.gold);
    drawHud(ctx, state);
    return;
  }
  drawStars(ctx, state, cam);
  for (const p of PLANETS) drawPlanet(ctx, p, cam, state);
  drawShip(ctx, state, cam);
  drawHud(ctx, state);
  if (state.screen === 'pause') {
    overlay(ctx, 'JEDA', ['Permainan dijeda.', 'Tekan P untuk lanjut.', `Fuel ${Math.floor(state.fuel)} · Credits ${state.credits} · ${solStamp(state.sol)}`], PALETTE.text);
  } else if (state.screen === 'victory') {
    overlay(ctx, '★ VICTORY ★', [
      'Artefak Starfall kembali ke Stasiun Veyra. Frontier terbuka!',
      `Skor akhir: ${state.credits} Credits · ${state.minedOreTotal} Ore · ${state.minedCrystalTotal} Crystal`,
      `Waktu: ${solStamp(state.sol)} · Semua 6 misi selesai.`,
      'Tekan ENTER untuk bermain lagi.',
    ], PALETTE.good);
  } else if (state.screen === 'over') {
    overlay(ctx, 'GAME OVER', [
      'Fuel habis dan kapal melayang tanpa daya di kehampaan.',
      `Kamu mencapai ${state.missions.filter((m) => m.done).length}/6 misi · ${state.minedOreTotal} Ore ditambang.`,
      'Tekan ENTER untuk mencoba lagi.',
    ], PALETTE.danger);
  }
}
