// hud.js — instruments and screens: compass tape, altitude and speed tapes,
// lit cockpit gauges, course minimap, target arrow, title / win / loss cards.

import { WORLD, RINGS, headingDegrees, compassPoint, angleGap } from './world.js';
import { PHASE, LANDING, clamp, targetReadout } from './state.js';
import { VIEW, roundRect } from './render.js';

const INK = '#f7ecd4';
const AMBER = '#ffb454';
const PANEL = 'rgba(16,22,34,0.78)';
const PANEL_EDGE = 'rgba(255,180,84,0.45)';

export function drawHud(ctx, game, cam, projectFn) {
  if (game.phase === PHASE.TITLE) return;
  drawCompass(ctx, game);
  drawTape(ctx, game, 'alt');
  drawTape(ctx, game, 'spd');
  drawTargetArrow(ctx, game, cam, projectFn);
  drawMinimap(ctx, game);
  drawCockpit(ctx, game);
  drawScoreStrip(ctx, game);
  drawMessage(ctx, game);
  if (game.warning && game.phase === PHASE.FLYING) drawWarning(ctx, game);
}

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawCompass(ctx, game) {
  const p = game.plane;
  const cx = VIEW.width / 2;
  panel(ctx, cx - 230, 16, 460, 52, 14);
  const deg = headingDegrees(p.heading);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 218, 20, 436, 44);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const value = Math.round((deg + d) / 5) * 5;
    const x = cx + (value - deg) * 3.4;
    const wrapped = ((value % 360) + 360) % 360;
    const major = wrapped % 45 === 0;
    ctx.strokeStyle = major ? AMBER : 'rgba(247,236,212,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, 52);
    ctx.lineTo(x, major ? 38 : 45);
    ctx.stroke();
    if (major) {
      const label = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][wrapped / 45];
      ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = wrapped === 0 ? AMBER : INK;
      ctx.fillText(label, x, 36);
    } else if (wrapped % 15 === 0) {
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(247,236,212,0.75)';
      ctx.fillText(String(Math.round(wrapped / 10)).padStart(2, '0'), x, 34);
    }
  }
  ctx.restore();
  // Fixed lubber line and digital readout.
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx - 8, 16);
  ctx.lineTo(cx + 8, 16);
  ctx.lineTo(cx, 28);
  ctx.closePath();
  ctx.fill();
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  panel(ctx, cx - 52, 70, 104, 26, 8);
  ctx.fillStyle = INK;
  ctx.fillText(`${String(Math.round(deg)).padStart(3, '0')}° ${compassPoint(p.heading)}`, cx, 88);
}

function drawTape(ctx, game, kind) {
  const p = game.plane;
  const isAlt = kind === 'alt';
  const value = isAlt ? p.y * 3.2 : p.speed * 1.94; // feet-ish / knots-ish
  const x = isAlt ? 22 : VIEW.width - 118;
  const y = 150;
  const h = 330;
  panel(ctx, x, y, 96, h, 14);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, y + 30, 88, h - 40);
  ctx.clip();
  const step = isAlt ? 100 : 10;
  const pxPer = isAlt ? 0.42 : 3.1;
  const base = Math.round(value / step) * step;
  ctx.textAlign = 'center';
  for (let d = -6; d <= 6; d += 1) {
    const v = base + d * step;
    if (v < 0) continue;
    const ty = y + h / 2 - (v - value) * pxPer;
    // Keep tick labels clear of the current-value window in the middle and
    // the status chip at the foot, so no digits ever sit under either box.
    if (Math.abs(ty - (y + h / 2)) < 30 || ty > y + h - 48 || ty < y + 42) continue;
    ctx.strokeStyle = 'rgba(247,236,212,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 12, ty);
    ctx.lineTo(x + 30, ty);
    ctx.moveTo(x + 66, ty);
    ctx.lineTo(x + 84, ty);
    ctx.stroke();
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = INK;
    ctx.fillText(isAlt ? String(v) : String(v), x + 48, ty + 5);
  }
  ctx.restore();
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = AMBER;
  ctx.fillText(isAlt ? 'ALT ft' : 'SPD kt', x + 48, y + 22);
  // Current-value window.
  ctx.fillStyle = '#0d1320';
  roundRect(ctx, x + 8, y + h / 2 - 19, 80, 38, 9);
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText(String(Math.round(value)), x + 48, y + h / 2 + 8);
  ctx.fillStyle = 'rgba(13,19,32,0.92)';
  roundRect(ctx, x + 10, y + h - 32, 76, 24, 7);
  ctx.fill();
  if (isAlt) {
    const vs = Math.round(p.verticalSpeed * 3.2);
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = vs >= 0 ? '#8fd18a' : '#ffb0a0';
    ctx.fillText(`${vs >= 0 ? '▲' : '▼'} ${Math.abs(vs)}`, x + 48, y + h - 14);
  } else {
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = p.speed < 42 ? '#ff8a76' : '#8fd18a';
    ctx.fillText(p.speed < 42 ? 'STALL' : 'FLYING', x + 48, y + h - 14);
  }
}

function drawTargetArrow(ctx, game, cam, projectFn) {
  const { target, distance, gap } = targetReadout(game);
  const at = projectFn(cam, target.x, target.y, target.z);
  const onScreen =
    at && at.x > 70 && at.x < VIEW.width - 70 && at.y > 90 && at.y < VIEW.height - 190;
  ctx.save();
  if (onScreen) {
    // Diamond marker over the target itself.
    const s = clamp(at.scale * 16, 10, 30);
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y - s);
    ctx.lineTo(at.x + s, at.y);
    ctx.lineTo(at.x, at.y + s);
    ctx.lineTo(at.x - s, at.y);
    ctx.closePath();
    ctx.stroke();
  } else {
    // Edge arrow pointing the way to turn.
    const cx = VIEW.width / 2;
    const cy = VIEW.height * 0.42;
    const angle = clamp(gap, -1.5, 1.5);
    const ax = cx + Math.sin(angle) * 430;
    const ay = cy - Math.cos(angle) * 60 + Math.abs(Math.sin(angle)) * 130;
    ctx.translate(ax, ay);
    ctx.rotate(angle + Math.PI / 2 + (Math.abs(gap) > 2.4 ? Math.PI : 0));
    ctx.fillStyle = AMBER;
    ctx.shadowColor = 'rgba(255,180,84,0.8)';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-16, -15);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-16, 15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
  }
  // Distance readout under the compass, with the height still to gain or
  // lose for a ring so the climb/dive decision is readable at a glance.
  const altDeltaFt = Math.round((target.y - game.plane.y) * 3.2);
  const altHint = target.kind === 'ring'
    ? ` · ${altDeltaFt >= 0 ? '▲' : '▼'} ${Math.abs(altDeltaFt)} ft`
    : '';
  const label = `${target.kind === 'ring' ? `RING ${game.ringIndex + 1}/${RINGS.length}` : 'RUNWAY'} · ${target.label} · ${(distance / 1000).toFixed(1)} km${altHint}`;
  ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(label).width + 30;
  panel(ctx, VIEW.width / 2 - w / 2, 96, w, 34, 10);
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText(label, VIEW.width / 2, 118);
  ctx.restore();
  if (target.kind === 'runway' && game.phase === PHASE.FLYING) {
    drawApproachChecklist(ctx, game);
  }
}

// Final-approach checklist: the three touchdown limits from state.js,
// shown live and coloured, so a landing never fails on a hidden number.
function drawApproachChecklist(ctx, game) {
  const p = game.plane;
  const checks = [
    ['ALIGNED', Math.abs(angleGap(p.heading, WORLD.runway.heading)) < LANDING.maxHeadingGap],
    ['SLOW', p.speed < LANDING.maxSpeed],
    ['GENTLE', p.verticalSpeed > LANDING.maxSink],
  ];
  const w = 330;
  const x = VIEW.width / 2 - w / 2;
  const y = 138;
  panel(ctx, x, y, w, 36, 10);
  ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  checks.forEach(([name, ok], i) => {
    const cx = x + w * (i + 0.5) / checks.length;
    ctx.fillStyle = ok ? '#8fd18a' : '#ffb0a0';
    ctx.fillText(`${ok ? '●' : '○'} ${name}`, cx, y + 23);
  });
}

function drawMinimap(ctx, game) {
  const x = VIEW.width - 196;
  const y = 500;
  const w = 174;
  const h = 168;
  panel(ctx, x, y, w, h, 14);
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER;
  ctx.fillText('EMBER COAST', x + 14, y + 22);
  const mapX = (wx) => x + 18 + ((wx + 900) / 2100) * (w - 36);
  const mapY = (wz) => y + h - 16 - ((wz + 600) / 7300) * (h - 48);
  // Coastline and sea.
  ctx.fillStyle = 'rgba(53,144,184,0.75)';
  ctx.beginPath();
  ctx.moveTo(mapX(900), y + 30);
  for (let wz = 6700; wz >= -600; wz -= 400) {
    ctx.lineTo(mapX(900 + Math.sin(wz * 0.00045) * 260), mapY(wz));
  }
  ctx.lineTo(x + w - 8, y + h - 10);
  ctx.lineTo(x + w - 8, y + 30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(247,236,212,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Course line through the rings to the runway.
  ctx.strokeStyle = 'rgba(255,180,84,0.65)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(mapX(WORLD.start.x), mapY(WORLD.start.z));
  for (const ring of RINGS) ctx.lineTo(mapX(ring.x), mapY(ring.z));
  ctx.lineTo(mapX(WORLD.runway.x), mapY(WORLD.runway.z + 300));
  ctx.stroke();
  ctx.setLineDash([]);
  RINGS.forEach((ring, i) => {
    if (i === game.ringIndex) {
      // Pulsing halo so the next ring is findable on the map at a glance.
      ctx.strokeStyle = 'rgba(255,180,84,0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(mapX(ring.x), mapY(ring.z), 8 + Math.sin(game.time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = i < game.ringIndex ? '#8fd18a' : i === game.ringIndex ? AMBER : '#ffe0ae';
    ctx.beginPath();
    ctx.arc(mapX(ring.x), mapY(ring.z), i === game.ringIndex ? 5 : 3.6, 0, Math.PI * 2);
    ctx.fill();
  });
  // Runway tick and the plane as a heading wedge.
  ctx.fillStyle = '#f5f2e8';
  ctx.fillRect(mapX(WORLD.runway.x) - 2, mapY(WORLD.runway.z + WORLD.runway.length), 4, 12);
  const px = mapX(game.plane.x);
  const py = mapY(game.plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(5.5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5.5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCockpit(ctx, game) {
  const p = game.plane;
  const y = VIEW.height - 132;
  // Instrument coaming across the bottom, gauges lit amber.
  const grad = ctx.createLinearGradient(0, y, 0, VIEW.height);
  grad.addColorStop(0, 'rgba(24,30,44,0.92)');
  grad.addColorStop(1, 'rgba(10,14,22,0.97)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  ctx.lineTo(0, y + 26);
  ctx.quadraticCurveTo(VIEW.width / 2, y - 26, VIEW.width, y + 26);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, y + 26);
  ctx.quadraticCurveTo(VIEW.width / 2, y - 26, VIEW.width, y + 26);
  ctx.stroke();

  drawAttitude(ctx, VIEW.width / 2, y + 58, 47, p);
  drawGauge(ctx, VIEW.width / 2 - 168, y + 58, 40, {
    label: 'SPEED',
    value: p.speed * 1.94,
    min: 0,
    max: 240,
    unit: 'kt',
    dangerFrom: 0,
    dangerTo: 82,
    tickLabel: (v) => String(Math.round(v)),
  });
  drawGauge(ctx, VIEW.width / 2 + 168, y + 58, 40, {
    label: 'ALT',
    value: p.y * 3.2,
    min: 0,
    max: 2400,
    unit: '×100 ft',
    tickLabel: (v) => String(Math.round(v / 100)),
  });
  drawBar(ctx, 150, y + 34, 210, 'THROTTLE', p.throttle, AMBER, `${Math.round(p.throttle * 100)}%`);
  drawBar(ctx, 150, y + 72, 210, 'FUEL', clamp(game.fuel / WORLD.fuelSeconds, 0, 1),
    game.fuel < 25 ? '#ff8a76' : '#8fd18a', `${Math.max(0, Math.ceil(game.fuel))}s`);
  drawBar(ctx, VIEW.width - 360, y + 34, 210, 'HULL', clamp(game.hull / 100, 0, 1),
    game.hull < 40 ? '#ff8a76' : '#7fc4d9', `${Math.round(game.hull)}%`);
  drawBar(ctx, VIEW.width - 360, y + 72, 210, 'RINGS', game.ringsCleared / RINGS.length,
    AMBER, `${game.ringsCleared} / ${RINGS.length}`);
}

function drawAttitude(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll);
  const pitchPx = clamp(plane.pitch, -0.6, 0.6) * r * 1.15;
  ctx.fillStyle = '#5d9ec4';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, pitchPx);
  ctx.lineTo(r * 1.6, pitchPx);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.4;
  for (const off of [-0.45, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, pitchPx + off * r);
    ctx.lineTo(r * 0.42, pitchPx + off * r);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol and bezel.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, cy);
  ctx.lineTo(cx - r * 0.2, cy);
  ctx.lineTo(cx - r * 0.2, cy + 7);
  ctx.moveTo(cx + r * 0.72, cy);
  ctx.lineTo(cx + r * 0.2, cy);
  ctx.lineTo(cx + r * 0.2, cy + 7);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,84,0.7)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(247,236,212,0.85)';
  ctx.fillText('ATTITUDE', cx, cy + r + 15);
}

function drawGauge(ctx, cx, cy, r, opts) {
  ctx.fillStyle = '#101725';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,84,0.65)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  if (opts.dangerTo !== undefined) {
    ctx.strokeStyle = '#ff6a55';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, start, start + sweep * ((opts.dangerTo - opts.min) / (opts.max - opts.min)));
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  for (let i = 0; i <= 6; i += 1) {
    const a = start + (sweep * i) / 6;
    const v = opts.min + ((opts.max - opts.min) * i) / 6;
    ctx.strokeStyle = 'rgba(247,236,212,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
    // Label only every other tick, in the caller's compact units, so the
    // numbers around the dial never collide at the top of the sweep.
    if (i % 2 === 0) {
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = INK;
      const text = opts.tickLabel ? opts.tickLabel(v) : String(Math.round(v));
      ctx.fillText(text, cx + Math.cos(a) * (r - 19), cy + Math.sin(a) * (r - 19) + 3.5);
    }
  }
  const frac = clamp((opts.value - opts.min) / (opts.max - opts.min), 0, 1);
  const needle = start + sweep * frac;
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needle) * 8, cy - Math.sin(needle) * 8);
  ctx.lineTo(cx + Math.cos(needle) * (r - 12), cy + Math.sin(needle) * (r - 12));
  ctx.stroke();
  ctx.fillStyle = '#f7ecd4';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(247,236,212,0.9)';
  ctx.fillText(`${opts.label} ${opts.unit}`, cx, cy + r + 15);
}

function drawBar(ctx, x, y, w, label, frac, colour, valueText) {
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(247,236,212,0.9)';
  ctx.fillText(label, x, y - 7);
  ctx.textAlign = 'right';
  ctx.fillStyle = colour;
  ctx.fillText(valueText, x + w, y - 7);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  roundRect(ctx, x, y, w, 13, 6.5);
  ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(13, w * clamp(frac, 0, 1)), 13, 6.5);
    ctx.fill();
  }
}

function drawScoreStrip(ctx, game) {
  panel(ctx, 22, 16, 252, 64, 14);
  ctx.textAlign = 'left';
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = AMBER;
  ctx.fillText('SCORE', 40, 40);
  ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(String(game.score), 40, 70);
  ctx.textAlign = 'right';
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = AMBER;
  ctx.fillText('TIME', 256, 40);
  ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(formatTime(game.runTime), 256, 70);
}

function drawMessage(ctx, game) {
  if (!game.message || game.runTime > game.messageUntil) return;
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(game.message).width + 44;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height - 196;
  panel(ctx, x, y, w, 44, 12);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText(game.message, VIEW.width / 2, y + 29);
}

function drawWarning(ctx, game) {
  if (Math.sin(game.time * 7) < -0.25) return;
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(game.warning).width + 48;
  const x = VIEW.width / 2 - w / 2;
  // Sit below the approach checklist once the runway is the target.
  const y = game.ringIndex >= RINGS.length ? 184 : 142;
  ctx.fillStyle = 'rgba(140,32,22,0.88)';
  roundRect(ctx, x, y, w, 46, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffb0a0';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe4dc';
  ctx.fillText(game.warning, VIEW.width / 2, y + 30);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// ---------- full screens ----------

export function drawTitle(ctx, game) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(10,16,28,0.34)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, cx - 430, 86, 860, 560, 24);
  ctx.textAlign = 'center';
  ctx.font = '800 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = AMBER;
  ctx.fillText('✈  E M B E R   C O A S T   A I R   M A I L  ✈', cx, 148);
  ctx.font = '900 74px Georgia, "Times New Roman", serif';
  ctx.fillStyle = INK;
  ctx.fillText('Ember Coast', cx, 228);
  ctx.fillText('Courier', cx, 302);
  ctx.font = '600 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(247,236,212,0.92)';
  wrapText(
    ctx,
    'Thread eight sky rings down the coast — harbour, lighthouse, pine ridge and turbine gap — then bring the mail plane home and land on the runway before the fuel runs dry.',
    cx,
    348,
    720,
    30,
  );
  const rows = [
    ['← →  or  A / D', 'bank and turn'],
    ['↓  S  climb ·  ↑  W  dive', 'flight-stick pitch'],
    ['SHIFT / CTRL', 'throttle up / down'],
    ['Hold mouse', 'steer toward the pointer'],
    ['SPACE', 'boost (burns fuel)'],
    ['P pause · M mute · R restart', ''],
  ];
  ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
  rows.forEach(([keys, what], i) => {
    const y = 440 + i * 29;
    ctx.textAlign = 'right';
    ctx.fillStyle = AMBER;
    ctx.fillText(keys, cx - 16, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.fillText(what, cx + 16, y);
  });
  const pulse = 0.72 + 0.28 * Math.sin(game.time * 3.2);
  ctx.textAlign = 'center';
  ctx.font = '900 27px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = `rgba(255,201,120,${pulse})`;
  ctx.fillText('Press ENTER or click to take off', cx, 632);
  if (game.best > 0) {
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(247,236,212,0.8)';
    ctx.fillText(`Best delivery score: ${game.best}`, cx, 652 - 22);
  }
}

export function drawEndScreen(ctx, game) {
  const won = game.phase === PHASE.WON;
  const cx = VIEW.width / 2;
  ctx.fillStyle = won ? 'rgba(12,30,22,0.42)' : 'rgba(34,12,10,0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, cx - 400, 150, 800, 470, 24);
  ctx.textAlign = 'center';
  ctx.font = '900 58px Georgia, "Times New Roman", serif';
  ctx.fillStyle = won ? '#b9ecc0' : '#ffb0a0';
  ctx.fillText(won ? 'Mail Delivered!' : 'Flight Over', cx, 238);
  ctx.font = '600 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = INK;
  wrapText(
    ctx,
    won
      ? 'Wheels down on the home runway with the Ember Coast mail aboard. The harbour lights come on as you taxi in.'
      : game.endReason,
    cx,
    288,
    680,
    30,
  );
  const lines = [
    ['Rings cleared', `${game.ringsCleared} / ${RINGS.length}`],
    ['Flight time', formatTime(game.runTime)],
    ['Fuel remaining', `${Math.max(0, Math.ceil(game.fuel))} s`],
    ['Hull', `${Math.max(0, Math.round(game.hull))}%`],
    ['Final score', String(game.score)],
  ];
  if (game.best > 0) lines.push(['Best score', String(game.best)]);
  ctx.font = '700 21px "Segoe UI", system-ui, sans-serif';
  lines.forEach(([label, value], i) => {
    const y = 384 + i * 36;
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(247,236,212,0.82)';
    ctx.fillText(label, cx - 18, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 4 ? AMBER : INK;
    ctx.fillText(value, cx + 18, y);
  });
  const pulse = 0.72 + 0.28 * Math.sin(game.time * 3.2);
  ctx.textAlign = 'center';
  ctx.font = '900 25px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = `rgba(255,201,120,${pulse})`;
  ctx.fillText('Press ENTER or click to fly again', cx, 592);
}

export function drawPaused(ctx, game) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(10,16,28,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, cx - 300, 250, 600, 300, 22);
  ctx.textAlign = 'center';
  ctx.font = '900 48px Georgia, "Times New Roman", serif';
  ctx.fillStyle = INK;
  ctx.fillText('Holding Pattern', cx, 336);
  ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(247,236,212,0.9)';
  wrapText(
    ctx,
    'Bank with A/D, pull back with S to climb, work the throttle with SHIFT and CTRL. Clear all eight rings, then land slow, level and gentle on the home runway.',
    cx,
    382,
    500,
    29,
  );
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = AMBER;
  ctx.fillText('P or ENTER to resume', cx, 516);
}

function wrapText(ctx, text, cx, startY, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let y = startY;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, y);
      line = word;
      y += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, cx, y);
  return y;
}
