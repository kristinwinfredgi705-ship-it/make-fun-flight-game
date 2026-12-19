// render.js — chase-view painter: sunset sky, patchwork coast, sea, rings,
// landmarks and the courier plane herself, all projected from the 3D course.

import { WORLD, RINGS, OBSTACLES, TOWNS, terrainHeight, isSea, hash2 } from './world.js';
import { clamp } from './state.js';

export const VIEW = { width: 1280, height: 800 };

const FIELD_COLOURS = ['#7fae56', '#93bc5e', '#6f9e4e', '#c2b06a', '#87a94f', '#a8bf67'];
const SEA_COLOURS = ['#2e7fa8', '#3590b8', '#2a759e', '#3d9ac2'];

export function makeCamera(game) {
  const p = game.plane;
  const shake = game.shake > 0 ? game.shake * 7 : 0;
  return {
    x: p.x - Math.sin(p.heading) * 10,
    y: p.y + 13,
    z: p.z - Math.cos(p.heading) * 10,
    heading: p.heading,
    pitch: p.pitch,
    roll: p.roll,
    horizon: VIEW.height * 0.44 + p.pitch * 300 + (shake ? Math.sin(game.time * 47) * shake : 0),
    focal: 760,
  };
}

// Project a world point; returns null when it is behind the camera.
export function project(cam, x, y, z) {
  const dx = x - cam.x;
  const dz = z - cam.z;
  const sin = Math.sin(cam.heading);
  const cos = Math.cos(cam.heading);
  const depth = dx * sin + dz * cos;
  if (depth < 6) return null;
  const side = dx * cos - dz * sin;
  return {
    x: VIEW.width / 2 + (side / depth) * cam.focal,
    y: cam.horizon - ((y - cam.y) / depth) * cam.focal,
    depth,
    scale: cam.focal / depth,
  };
}

export function drawScene(ctx, game) {
  const cam = makeCamera(game);
  ctx.save();
  if (game.shake > 0.02) {
    ctx.translate(Math.sin(game.time * 39) * game.shake * 5, Math.cos(game.time * 44) * game.shake * 4);
  }
  drawSky(ctx, game, cam);
  drawGround(ctx, game, cam);
  drawRunway(ctx, game, cam);
  drawTowns(ctx, game, cam);
  drawObstacles(ctx, game, cam);
  drawRings(ctx, game, cam);
  drawPlaneShadow(ctx, game, cam);
  drawPlane(ctx, game);
  ctx.restore();
  return cam;
}

function drawSky(ctx, game, cam) {
  const sky = ctx.createLinearGradient(0, 0, 0, cam.horizon + 90);
  sky.addColorStop(0, '#3d6fb4');
  sky.addColorStop(0.45, '#7fb2d9');
  sky.addColorStop(0.78, '#f6c98b');
  sky.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Sun low over the sea, drifting with heading so turns feel real.
  const sunAngle = wrapAngle(1.15 - cam.heading);
  const sunX = VIEW.width / 2 + Math.tan(clamp(sunAngle, -1.1, 1.1)) * 620;
  const sunY = cam.horizon - 128;
  if (Math.abs(sunAngle) < 1.25) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 210);
    glow.addColorStop(0, 'rgba(255,240,200,0.95)');
    glow.addColorStop(0.25, 'rgba(255,205,130,0.55)');
    glow.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 220, sunY - 220, 440, 440);
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  drawMountainRange(ctx, cam, 0.16, '#5d7ba6', 118, 11);
  drawMountainRange(ctx, cam, 0.3, '#4a6b8f', 84, 29);
  drawClouds(ctx, game, cam);
  drawBirds(ctx, game, cam);
}

function drawMountainRange(ctx, cam, parallax, colour, height, seed) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, cam.horizon + 4);
  for (let sx = 0; sx <= VIEW.width; sx += 32) {
    const world = (sx / VIEW.width + cam.heading * parallax) * 14 + seed;
    const peak =
      Math.abs(Math.sin(world * 1.7)) * 0.62 +
      Math.abs(Math.sin(world * 4.3 + 2)) * 0.38;
    ctx.lineTo(sx, cam.horizon + 4 - peak * height);
  }
  ctx.lineTo(VIEW.width, cam.horizon + 4);
  ctx.closePath();
  ctx.fill();
  // Snow flecks on the taller peaks.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let sx = 16; sx <= VIEW.width; sx += 64) {
    const world = (sx / VIEW.width + cam.heading * parallax) * 14 + seed;
    const peak =
      Math.abs(Math.sin(world * 1.7)) * 0.62 +
      Math.abs(Math.sin(world * 4.3 + 2)) * 0.38;
    if (peak > 0.78) {
      const y = cam.horizon + 4 - peak * height;
      ctx.beginPath();
      ctx.moveTo(sx - 13, y + 15);
      ctx.lineTo(sx, y);
      ctx.lineTo(sx + 13, y + 15);
      ctx.lineTo(sx + 4, y + 10);
      ctx.lineTo(sx - 4, y + 13);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawClouds(ctx, game, cam) {
  for (let i = 0; i < 26; i += 1) {
    const cx = ((hash2(i, 3) * 9000 - game.plane.x * 0.35 - cam.heading * 900) % 1700 + 1700) % 1700 - 210;
    const cy = 46 + hash2(i, 7) * (cam.horizon - 150);
    const s = 0.55 + hash2(i, 11) * 1.15;
    ctx.fillStyle = `rgba(255,248,238,${0.5 + hash2(i, 13) * 0.35})`;
    puff(ctx, cx, cy, 58 * s, 17 * s);
    puff(ctx, cx + 44 * s, cy + 5 * s, 42 * s, 14 * s);
    puff(ctx, cx - 46 * s, cy + 7 * s, 38 * s, 12 * s);
  }
}

// A loose skein of harbour gulls drifting across the sunset, wings beating.
function drawBirds(ctx, game, cam) {
  ctx.strokeStyle = 'rgba(38,48,66,0.72)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i += 1) {
    const drift = ((game.time * 14 + i * 173 - cam.heading * 420) % 1500 + 1500) % 1500;
    const bx = drift - 110;
    const by = cam.horizon - 190 + hash2(i, 21) * 90 + Math.sin(game.time * 0.9 + i * 2.1) * 6;
    const flap = Math.sin(game.time * 7 + i * 1.7) * 4.5;
    const s = 7 + hash2(i, 23) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - s, by - flap);
    ctx.quadraticCurveTo(bx - s * 0.4, by + 2, bx, by);
    ctx.quadraticCurveTo(bx + s * 0.4, by + 2, bx + s, by - flap);
    ctx.stroke();
  }
}

function puff(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Patchwork fields and sea as projected ground cells, far rows first.
function drawGround(ctx, game, cam) {
  const p = game.plane;
  const cell = 210;
  const rows = 34;
  const cols = 17;
  const sin = Math.sin(cam.heading);
  const cos = Math.cos(cam.heading);
  for (let row = rows; row >= 0; row -= 1) {
    // Geometric row spacing reaches the horizon without a bare band.
    const depthNear = 55 * Math.pow(1.21, row);
    const depthFar = 55 * Math.pow(1.21, row + 1);
    const sideStep = Math.max(120, depthNear * 0.17);
    for (let col = -cols; col <= cols; col += 1) {
      const sideNear = col * sideStep;
      const corners = [
        groundPoint(cam, sin, cos, sideNear - sideStep / 2, depthNear),
        groundPoint(cam, sin, cos, sideNear + sideStep / 2, depthNear),
        groundPoint(cam, sin, cos, sideNear + sideStep / 2, depthFar),
        groundPoint(cam, sin, cos, sideNear - sideStep / 2, depthFar),
      ];
      if (corners.some((c) => !c)) continue;
      const midX = p.x + sin * ((depthNear + depthFar) / 2) + cos * sideNear;
      const midZ = p.z + cos * ((depthNear + depthFar) / 2) - sin * sideNear;
      const gx = Math.floor(midX / cell);
      const gz = Math.floor(midZ / cell);
      const pick = hash2(gx, gz);
      if (isSea(midX, midZ)) {
        ctx.fillStyle = SEA_COLOURS[Math.floor(pick * SEA_COLOURS.length)];
      } else if (Math.abs(midX - riverX(midZ)) < 85) {
        ctx.fillStyle = '#4d9fc4';
      } else {
        ctx.fillStyle = FIELD_COLOURS[Math.floor(pick * FIELD_COLOURS.length)];
      }
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
      ctx.closePath();
      ctx.fill();
      if (!isSea(midX, midZ) && row < 15 && pick > 0.62) {
        drawTreeCluster(ctx, corners[0], pick);
      }
    }
  }
  // Warm haze where ground meets sky.
  const haze = ctx.createLinearGradient(0, cam.horizon - 18, 0, cam.horizon + 70);
  haze.addColorStop(0, 'rgba(255,214,160,0.34)');
  haze.addColorStop(1, 'rgba(255,214,160,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, cam.horizon - 18, VIEW.width, 90);
}

function riverX(z) {
  return -60 + Math.sin(z * 0.0011 + 2.2) * 330;
}

function groundPoint(cam, sin, cos, side, depth) {
  const wx = cam.x + sin * depth + cos * side;
  const wz = cam.z + cos * depth - sin * side;
  return project(cam, wx, terrainHeight(wx, wz), wz);
}

function drawTreeCluster(ctx, at, pick) {
  const s = clamp(at.scale * 9, 2, 15);
  ctx.fillStyle = pick > 0.82 ? '#3f6d38' : '#4c7c3e';
  for (let i = 0; i < 3; i += 1) {
    const ox = (hash2(pick * 91, i) - 0.5) * s * 4;
    ctx.beginPath();
    ctx.moveTo(at.x + ox, at.y - s * 1.7);
    ctx.lineTo(at.x + ox - s * 0.55, at.y);
    ctx.lineTo(at.x + ox + s * 0.55, at.y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRunway(ctx, game, cam) {
  const r = WORLD.runway;
  const half = r.width / 2;
  const corners = [
    project(cam, r.x - half, 9, r.z),
    project(cam, r.x + half, 9, r.z),
    project(cam, r.x + half, 9, r.z + r.length),
    project(cam, r.x - half, 9, r.z + r.length),
  ];
  if (corners.some((c) => !c)) {
    // Still beacon the field when it is off to the side or behind.
    return;
  }
  ctx.fillStyle = '#3c4149';
  quad(ctx, corners);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1, corners[0].scale * 1.4);
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  ctx.lineTo(corners[3].x, corners[3].y);
  ctx.moveTo(corners[1].x, corners[1].y);
  ctx.lineTo(corners[2].x, corners[2].y);
  ctx.stroke();
  // Centreline dashes and threshold piano keys.
  ctx.fillStyle = '#f5f2e8';
  const strip = (x0, x1, z0, z1) => {
    const pts = [
      project(cam, x0, 9.5, z0),
      project(cam, x1, 9.5, z0),
      project(cam, x1, 9.5, z1),
      project(cam, x0, 9.5, z1),
    ];
    if (pts.every(Boolean)) quad(ctx, pts);
  };
  for (let d = 90; d < r.length - 40; d += 110) {
    strip(r.x - 2.6, r.x + 2.6, r.z + d, r.z + d + 52);
  }
  for (let i = -3; i <= 3; i += 1) {
    if (i === 0) continue;
    strip(r.x + i * 8 - 2.2, r.x + i * 8 + 2.2, r.z + 16, r.z + 62);
  }
  // Edge lights and a pulsing beacon tower beside the threshold.
  for (let d = 0; d <= r.length; d += 130) {
    for (const side of [-1, 1]) {
      const lamp = project(cam, r.x + side * (half + 7), 13, r.z + d);
      if (lamp) {
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath();
        ctx.arc(lamp.x, lamp.y, clamp(lamp.scale * 2.2, 1.4, 5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const towerBase = project(cam, r.x + 120, 9, r.z + 90);
  const towerTop = project(cam, r.x + 120, 96, r.z + 90);
  if (towerBase && towerTop) {
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = Math.max(1.5, towerBase.scale * 2);
    ctx.beginPath();
    ctx.moveTo(towerBase.x, towerBase.y);
    ctx.lineTo(towerTop.x, towerTop.y);
    ctx.stroke();
    const pulse = 0.55 + 0.45 * Math.sin(game.time * 3.4);
    ctx.fillStyle = `rgba(120,255,170,${pulse})`;
    ctx.beginPath();
    ctx.arc(towerTop.x, towerTop.y, clamp(towerTop.scale * 5, 3, 11), 0, Math.PI * 2);
    ctx.fill();
  }
  const label = project(cam, r.x + 190, 74, r.z + 160);
  if (label && label.depth < 3200) {
    ctx.font = `700 ${clamp(label.scale * 15, 11, 26)}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,26,38,0.55)';
    const w = ctx.measureText('HOME RUNWAY').width + 18;
    roundRect(ctx, label.x - w / 2, label.y - 30, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9bd';
    ctx.fillText('HOME RUNWAY', label.x, label.y - 11);
  }
}

function drawTowns(ctx, game, cam) {
  for (const town of TOWNS) {
    const at = project(cam, town.x, terrainHeight(town.x, town.z) + 26, town.z);
    if (!at || at.depth > 3600) continue;
    const s = clamp(at.scale * 26, 3, 30);
    for (let i = 0; i < 9; i += 1) {
      const ox = (hash2(town.x, i) - 0.5) * s * 6.4;
      const oy = (hash2(town.z, i) - 0.5) * s * 0.9;
      const w = s * (0.55 + hash2(i, town.x) * 0.5);
      const h = s * (0.42 + hash2(i, town.z) * 0.55);
      ctx.fillStyle = i % 3 ? '#e8dcc4' : '#d9c8a8';
      ctx.fillRect(at.x + ox - w / 2, at.y + oy - h, w, h);
      ctx.fillStyle = i % 2 ? '#a8503c' : '#8c5a3b';
      ctx.beginPath();
      ctx.moveTo(at.x + ox - w * 0.62, at.y + oy - h);
      ctx.lineTo(at.x + ox, at.y + oy - h - w * 0.42);
      ctx.lineTo(at.x + ox + w * 0.62, at.y + oy - h);
      ctx.closePath();
      ctx.fill();
    }
    if (at.depth < 2400) {
      ctx.font = `600 ${clamp(at.scale * 13, 10, 19)}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,246,226,0.92)';
      ctx.fillText(town.name, at.x, at.y - s * 1.5);
    }
  }
}

function drawObstacles(ctx, game, cam) {
  const sorted = [...OBSTACLES].sort(
    (a, b) => dist2(game.plane, b) - dist2(game.plane, a),
  );
  for (const ob of sorted) {
    if (ob.kind === 'balloon') drawBalloon(ctx, game, cam, ob);
    else if (ob.kind === 'lighthouse') drawLighthouse(ctx, game, cam, ob);
    else if (ob.kind === 'turbine') drawTurbine(ctx, game, cam, ob);
    else if (ob.kind === 'crane') drawCrane(ctx, cam, ob);
    else drawMast(ctx, game, cam, ob);
  }
}

function dist2(plane, ob) {
  return (plane.x - ob.x) ** 2 + (plane.z - ob.z) ** 2;
}

function drawBalloon(ctx, game, cam, ob) {
  const bob = Math.sin(game.time * 0.7 + ob.x) * 7;
  const at = project(cam, ob.x, ob.y + bob, ob.z);
  if (!at || at.depth > 3400) return;
  const r = clamp(at.scale * 34, 4, 92);
  const stripes = ['#d9534f', '#f2e3c6', '#3e7cb1', '#f2e3c6', '#e9a13b'];
  for (let i = 0; i < stripes.length; i += 1) {
    ctx.fillStyle = stripes[i];
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, r * (1 - Math.abs(i - 2) * 0.16), r * 1.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(60,40,25,0.8)';
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath();
  ctx.moveTo(at.x - r * 0.4, at.y + r * 0.85);
  ctx.lineTo(at.x - r * 0.2, at.y + r * 1.42);
  ctx.moveTo(at.x + r * 0.4, at.y + r * 0.85);
  ctx.lineTo(at.x + r * 0.2, at.y + r * 1.42);
  ctx.stroke();
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(at.x - r * 0.24, at.y + r * 1.42, r * 0.48, r * 0.36);
}

function drawLighthouse(ctx, game, cam, ob) {
  const base = project(cam, ob.x, terrainHeight(ob.x, ob.z), ob.z);
  const top = project(cam, ob.x, ob.height, ob.z);
  if (!base || !top || base.depth > 3800) return;
  const w = clamp(base.scale * 17, 3, 44);
  for (let i = 0; i < 5; i += 1) {
    const y0 = base.y + (top.y - base.y) * (i / 5);
    const y1 = base.y + (top.y - base.y) * ((i + 1) / 5);
    const w0 = w * (1 - i * 0.09);
    ctx.fillStyle = i % 2 ? '#c8452f' : '#f4ead8';
    ctx.beginPath();
    ctx.moveTo(base.x - w0 / 2, y0);
    ctx.lineTo(base.x + w0 / 2, y0);
    ctx.lineTo(base.x + w0 * 0.42, y1);
    ctx.lineTo(base.x - w0 * 0.42, y1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#2c3542';
  ctx.fillRect(top.x - w * 0.34, top.y - w * 0.5, w * 0.68, w * 0.5);
  const beam = 0.35 + 0.3 * Math.sin(game.time * 1.6);
  const glow = ctx.createRadialGradient(top.x, top.y - w * 0.25, 2, top.x, top.y - w * 0.25, w * 3.2);
  glow.addColorStop(0, `rgba(255,240,180,${beam + 0.3})`);
  glow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(top.x - w * 3.2, top.y - w * 3.4, w * 6.4, w * 6.4);
}

function drawTurbine(ctx, game, cam, ob) {
  const base = project(cam, ob.x, terrainHeight(ob.x, ob.z), ob.z);
  const hub = project(cam, ob.x, ob.height, ob.z);
  if (!base || !hub || base.depth > 3800) return;
  ctx.strokeStyle = '#e9edf2';
  ctx.lineWidth = clamp(base.scale * 3.4, 1.4, 8);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(hub.x, hub.y);
  ctx.stroke();
  const blade = clamp(hub.scale * 62, 6, 130);
  const spin = game.time * 1.9 + ob.x * 0.01;
  ctx.lineWidth = clamp(hub.scale * 2.4, 1.2, 5);
  for (let i = 0; i < 3; i += 1) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(hub.x + Math.cos(a) * blade, hub.y + Math.sin(a) * blade);
    ctx.stroke();
  }
  ctx.fillStyle = '#cfd8e2';
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, clamp(hub.scale * 5, 2, 10), 0, Math.PI * 2);
  ctx.fill();
}

function drawCrane(ctx, cam, ob) {
  const base = project(cam, ob.x, terrainHeight(ob.x, ob.z), ob.z);
  const top = project(cam, ob.x, ob.height, ob.z);
  if (!base || !top || base.depth > 3400) return;
  const jib = clamp(top.scale * 95, 8, 150);
  ctx.strokeStyle = '#b8642e';
  ctx.lineWidth = clamp(base.scale * 3, 1.4, 7);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.moveTo(top.x - jib * 0.35, top.y);
  ctx.lineTo(top.x + jib, top.y + jib * 0.06);
  ctx.moveTo(top.x + jib * 0.82, top.y + jib * 0.05);
  ctx.lineTo(top.x + jib * 0.82, top.y + jib * 0.62);
  ctx.stroke();
  ctx.fillStyle = '#8c4a20';
  ctx.fillRect(top.x + jib * 0.74, top.y + jib * 0.62, jib * 0.16, jib * 0.11);
}

function drawMast(ctx, game, cam, ob) {
  const base = project(cam, ob.x, terrainHeight(ob.x, ob.z), ob.z);
  const top = project(cam, ob.x, ob.height, ob.z);
  if (!base || !top || base.depth > 3600) return;
  ctx.strokeStyle = '#6b7684';
  ctx.lineWidth = clamp(base.scale * 2.2, 1.2, 5);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  for (let i = 1; i <= 4; i += 1) {
    const y = base.y + (top.y - base.y) * (i / 5);
    const w = clamp(base.scale * 16, 3, 30) * (1 - i * 0.14);
    ctx.beginPath();
    ctx.moveTo(top.x - w, y);
    ctx.lineTo(top.x + w, y);
    ctx.stroke();
  }
  if (Math.sin(game.time * 2.6) > 0) {
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.arc(top.x, top.y, clamp(top.scale * 4, 2, 8), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRings(ctx, game, cam) {
  const order = RINGS.map((ring, index) => ({ ring, index }))
    .sort((a, b) => dist2(game.plane, b.ring) - dist2(game.plane, a.ring));
  for (const { ring, index } of order) {
    const at = project(cam, ring.x, ring.y, ring.z);
    if (!at || at.depth > 4200) continue;
    const done = index < game.ringIndex;
    if (done && at.depth < 620) continue;
    const active = index === game.ringIndex;
    const r = clamp(at.scale * (ring.radius ?? WORLD.ringRadius), 3, 340);
    const pulse = active ? 1 + Math.sin(game.time * 4) * 0.045 : 1;
    ctx.save();
    ctx.globalAlpha = done ? 0.28 : active ? 1 : 0.55;
    if (active) {
      const glow = ctx.createRadialGradient(at.x, at.y, r * 0.6, at.x, at.y, r * 1.7);
      glow.addColorStop(0, 'rgba(255,180,84,0)');
      glow.addColorStop(0.75, 'rgba(255,180,84,0.28)');
      glow.addColorStop(1, 'rgba(255,180,84,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(at.x, at.y, r * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = clamp(at.scale * 5.5, 2, 17);
    ctx.strokeStyle = done ? '#8fd18a' : active ? '#ffb454' : '#ffe0ae';
    ctx.beginPath();
    ctx.arc(at.x, at.y, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = clamp(at.scale * 1.8, 1, 5);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(at.x, at.y, r * pulse * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    // Chevrons on the active ring point the way through.
    if (active && r > 26) {
      ctx.fillStyle = '#fff3d6';
      for (const a of [-Math.PI / 2, 0, Math.PI / 2, Math.PI]) {
        const cx = at.x + Math.cos(a) * r * pulse;
        const cy = at.y + Math.sin(a) * r * pulse;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.11);
        ctx.lineTo(r * 0.08, r * 0.07);
        ctx.lineTo(-r * 0.08, r * 0.07);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    if (r > 20) {
      ctx.font = `800 ${clamp(r * 0.34, 13, 44)}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = done ? '#c9ecc4' : '#fff6e2';
      ctx.fillText(done ? '✓' : String(index + 1), at.x, at.y);
      if (active) {
        ctx.font = `700 ${clamp(at.scale * 14, 11, 24)}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(20,26,38,0.55)';
        const w = ctx.measureText(ring.label.toUpperCase()).width + 20;
        roundRect(ctx, at.x - w / 2, at.y - r * pulse - 42, w, 27, 9);
        ctx.fill();
        ctx.fillStyle = '#ffe9bd';
        ctx.fillText(ring.label.toUpperCase(), at.x, at.y - r * pulse - 28);
      }
    }
    ctx.restore();
  }
}

function drawPlaneShadow(ctx, game, cam) {
  const p = game.plane;
  const ground = terrainHeight(p.x, p.z);
  const at = project(cam, p.x, ground + 2, p.z + 26);
  if (!at) return;
  const heightAbove = clamp(p.y - ground, 0, 520);
  const s = clamp(at.scale * 46 * (1 - heightAbove / 900), 6, 120);
  ctx.fillStyle = `rgba(20,34,24,${0.34 - heightAbove / 2200})`;
  ctx.beginPath();
  ctx.ellipse(at.x, at.y, s, s * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
}

// The courier herself, seen from behind and slightly above: cream fuselage,
// ember-orange wings, teal tail, spinning prop blur, blinking nav lights.
function drawPlane(ctx, game) {
  const p = game.plane;
  const cx = VIEW.width / 2;
  const cy = VIEW.height * 0.62 - p.pitch * 130;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-p.roll * 0.82);
  const bob = Math.sin(game.time * 2.2) * 2.4;
  ctx.translate(0, bob);

  // Propeller blur disc at the nose, peeking past the fuselage.
  ctx.fillStyle = 'rgba(240,244,248,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, -64, 86, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,244,248,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -64, 86, 15, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Wingtip vapour trails when she is banked hard or running fast: two
  // tapering ribbons streaming back and down from the ember tips.
  const trail = clamp(
    (Math.abs(p.roll) - 0.16) * 1.5 + (p.speed - 86) / 60 + (p.throttle - 0.55) * 1.4,
    0,
    1,
  );
  if (trail > 0.04) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i += 1) {
        const t = i / 9;
        const wobble = Math.sin(game.time * 6 + i * 1.3 + side) * 3 * t;
        ctx.fillStyle = `rgba(255,252,246,${0.62 * trail * (1 - t)})`;
        ctx.beginPath();
        ctx.ellipse(
          side * (196 - t * 26) + wobble,
          8 + t * 118,
          5 + t * 17,
          3 + t * 8,
          side * 0.22,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }

  // Main wings with ember tips and aileron lines.
  wing(ctx, -1);
  wing(ctx, 1);

  // Tailplane and fin.
  ctx.fillStyle = '#1f7a7d';
  ctx.beginPath();
  ctx.moveTo(-72, 66);
  ctx.lineTo(-16, 52);
  ctx.lineTo(16, 52);
  ctx.lineTo(72, 66);
  ctx.lineTo(64, 80);
  ctx.lineTo(-64, 80);
  ctx.closePath();
  ctx.fill();
  // Fuselage.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#d9c9a8');
  body.addColorStop(0.42, '#f7ecd4');
  body.addColorStop(1, '#cbb894');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.bezierCurveTo(30, -66, 36, -18, 30, 34);
  ctx.bezierCurveTo(26, 66, 14, 82, 0, 84);
  ctx.bezierCurveTo(-14, 82, -26, 66, -30, 34);
  ctx.bezierCurveTo(-36, -18, -30, -66, 0, -78);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,84,44,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Ember cheatline.
  ctx.fillStyle = '#e2703a';
  ctx.beginPath();
  ctx.moveTo(-31, 8);
  ctx.quadraticCurveTo(0, 20, 31, 8);
  ctx.lineTo(30, 26);
  ctx.quadraticCurveTo(0, 38, -30, 26);
  ctx.closePath();
  ctx.fill();

  // Fin rising behind the canopy, drawn over the rear fuselage.
  ctx.fillStyle = '#23898d';
  ctx.beginPath();
  ctx.moveTo(-8, 80);
  ctx.quadraticCurveTo(-3, 30, 2, 16);
  ctx.quadraticCurveTo(9, 34, 11, 80);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,80,84,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.arc(2, 48, 6, 0, Math.PI * 2);
  ctx.fill();

  // Canopy with a sky reflection and the pilot's silhouette.
  const canopy = ctx.createLinearGradient(0, -58, 0, 6);
  canopy.addColorStop(0, '#bfe6f5');
  canopy.addColorStop(0.55, '#5d9ec4');
  canopy.addColorStop(1, '#33658c');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.moveTo(0, -60);
  ctx.bezierCurveTo(19, -52, 23, -22, 18, 2);
  ctx.quadraticCurveTo(0, 12, -18, 2);
  ctx.bezierCurveTo(-23, -22, -19, -52, 0, -60);
  ctx.fill();
  ctx.fillStyle = 'rgba(38,44,58,0.85)';
  ctx.beginPath();
  ctx.arc(0, -16, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-10, -8, 20, 13);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-12, -46);
  ctx.quadraticCurveTo(-16, -26, -12, -8);
  ctx.stroke();

  // Exhaust wisps when working hard.
  if (p.throttle > 0.72) {
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    for (let i = 0; i < 4; i += 1) {
      const t = (game.time * 2.4 + i * 0.25) % 1;
      ctx.beginPath();
      ctx.ellipse((i % 2 ? 17 : -17), 58 + t * 66, 5 + t * 13, 3.5 + t * 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Navigation lights: red left, green right, white tail strobe.
  navLight(ctx, -196, 4, '#ff5a4e', 0.75 + 0.25 * Math.sin(game.time * 5));
  navLight(ctx, 196, 4, '#5ee08a', 0.75 + 0.25 * Math.sin(game.time * 5 + 1));
  if (Math.sin(game.time * 6.2) > 0.72) navLight(ctx, 0, 84, '#ffffff', 1);

  ctx.restore();
}

function wing(ctx, side) {
  const grad = ctx.createLinearGradient(0, -6, side * 200, 22);
  grad.addColorStop(0, '#f2e5c9');
  grad.addColorStop(0.72, '#e8d3ac');
  grad.addColorStop(1, '#e2703a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(side * 18, -14);
  ctx.lineTo(side * 198, 0);
  ctx.quadraticCurveTo(side * 208, 6, side * 198, 14);
  ctx.lineTo(side * 22, 30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,84,44,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122,84,44,0.35)';
  ctx.beginPath();
  ctx.moveTo(side * 120, 2);
  ctx.lineTo(side * 122, 20);
  ctx.moveTo(side * 160, 4);
  ctx.lineTo(side * 162, 18);
  ctx.stroke();
  // Roundel.
  ctx.fillStyle = '#1f7a7d';
  ctx.beginPath();
  ctx.ellipse(side * 138, 10, 17, 7.5, side * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.ellipse(side * 138, 10, 8.5, 3.8, side * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

function navLight(ctx, x, y, colour, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function quad(ctx, corners) {
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < corners.length; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
