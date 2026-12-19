// state.js — flight model and game rules. Pure logic, no DOM or canvas:
// createGame() then updateGame(game, input, dt) drives a whole run, which is
// how the headless self-test proves the course can be flown and landed.

import {
  WORLD,
  RINGS,
  OBSTACLES,
  terrainHeight,
  distanceToRing,
  overRunway,
  angleGap,
  bearingTo,
} from './world.js';

export const PHASE = {
  TITLE: 'title',
  FLYING: 'flying',
  PAUSED: 'paused',
  WON: 'won',
  LOST: 'lost',
};

// Touchdown limits, shared with the HUD approach checklist.
export const LANDING = {
  maxHeadingGap: 0.36, // radians off the runway heading
  maxSink: -11, // vertical speed must stay above this
  maxSpeed: 84,
};

const LIMITS = {
  minSpeed: 34,
  maxSpeed: 118,
  stallSpeed: 40,
  maxPitch: 0.52,
  maxRoll: 1.05,
  ceiling: 780,
};

export function createGame(seed = 7) {
  const s = WORLD.start;
  return {
    phase: PHASE.TITLE,
    seed,
    time: 0,
    runTime: 0,
    plane: {
      x: s.x,
      y: s.y,
      z: s.z,
      heading: s.heading,
      pitch: 0.02,
      roll: 0,
      speed: s.speed,
      throttle: 0.62,
      verticalSpeed: 0,
    },
    ringIndex: 0,
    ringsCleared: 0,
    score: 0,
    fuel: WORLD.fuelSeconds,
    hull: 100,
    message: '',
    messageUntil: 0,
    warning: '',
    events: [],
    shake: 0,
    nearMissAt: -10,
    best: 0,
    endReason: '',
    landedAt: 0,
  };
}

export function startRun(game) {
  const fresh = createGame(game.seed);
  fresh.phase = PHASE.FLYING;
  fresh.best = game.best;
  fresh.message = 'Through the Harbour Gate — follow the amber arrow';
  fresh.messageUntil = 4.5;
  Object.assign(game, fresh);
  return game;
}

function say(game, text, seconds = 3.2) {
  game.message = text;
  game.messageUntil = game.runTime + seconds;
}

function emit(game, kind, detail = '') {
  game.events.push({ kind, detail, at: game.runTime });
}

function lose(game, reason) {
  game.phase = PHASE.LOST;
  game.endReason = reason;
  game.shake = 1;
  emit(game, 'crash', reason);
}

function win(game) {
  game.phase = PHASE.WON;
  game.landedAt = game.runTime;
  const fuelBonus = Math.round(game.fuel) * 4;
  const hullBonus = Math.round(game.hull) * 3;
  const timeBonus = Math.max(0, 900 - Math.round(game.runTime) * 4);
  game.score += 1000 + fuelBonus + hullBonus + timeBonus;
  game.best = Math.max(game.best, game.score);
  emit(game, 'landed', `fuel ${fuelBonus} hull ${hullBonus} time ${timeBonus}`);
}

// input: { pitch, roll, throttleDelta, boost } each -1..1 (throttleDelta -1..1)
export function updateGame(game, input, dt) {
  game.time += dt;
  if (game.phase !== PHASE.FLYING) return game;
  game.runTime += dt;
  const p = game.plane;
  const step = Math.min(dt, 0.05);

  // --- controls: roll banks the plane and turns it, pitch climbs/dives ---
  const targetRoll = clamp(input.roll, -1, 1) * LIMITS.maxRoll;
  p.roll += (targetRoll - p.roll) * Math.min(1, step * 4.2);
  const targetPitch = clamp(input.pitch, -1, 1) * LIMITS.maxPitch;
  p.pitch += (targetPitch - p.pitch) * Math.min(1, step * 3.1);
  p.throttle = clamp(p.throttle + input.throttleDelta * step * 0.55, 0, 1);

  const turnRate = Math.sin(p.roll) * 0.62 * (58 / Math.max(38, p.speed));
  p.heading += turnRate * step;

  // --- energy: throttle pushes, climbing bleeds speed, diving gains it ---
  const thrust = p.throttle * 46 + (input.boost ? 16 : 0);
  const drag = 0.0038 * p.speed * p.speed;
  const gravityAlongPath = Math.sin(p.pitch) * 30;
  p.speed += (thrust - drag - gravityAlongPath) * step;
  p.speed = clamp(p.speed, LIMITS.minSpeed, LIMITS.maxSpeed);

  const stalling = p.speed < LIMITS.stallSpeed;
  const sink = stalling ? (LIMITS.stallSpeed - p.speed) * 0.9 : 0;
  p.verticalSpeed = Math.sin(p.pitch) * p.speed - sink;
  p.y += p.verticalSpeed * step;
  if (p.y > LIMITS.ceiling) {
    p.y = LIMITS.ceiling;
    p.pitch = Math.min(p.pitch, 0);
  }

  const groundSpeed = Math.cos(p.pitch) * p.speed;
  p.x += Math.sin(p.heading) * groundSpeed * step;
  p.z += Math.cos(p.heading) * groundSpeed * step;

  // --- fuel and warnings ---
  game.fuel -= step * (0.55 + p.throttle * 0.9 + (input.boost ? 0.7 : 0));
  game.warning = '';
  if (stalling) game.warning = 'STALL — nose down or add throttle';
  else if (game.fuel < 25 && game.fuel > 0) game.warning = 'LOW FUEL — land soon';
  else if (p.y - terrainHeight(p.x, p.z) < 42 && p.verticalSpeed < -6) {
    game.warning = 'TERRAIN — pull up';
  }
  if (game.fuel <= 0) {
    game.fuel = 0;
    lose(game, 'The tank ran dry over the coast and the courier glided into the shallows.');
    return game;
  }

  // --- rings ---
  const ring = RINGS[game.ringIndex];
  if (ring) {
    const radius = ring.radius ?? WORLD.ringRadius;
    const dist = distanceToRing(p, ring);
    if (dist < radius) {
      // Later rings are tighter, so they pay a little more; threading the
      // middle third of any ring earns a named dead-centre bonus on top.
      const base = 230 + game.ringIndex * 15;
      const centreBonus = Math.round(Math.max(0, 1 - dist / radius) * 150);
      const deadCentre = dist < radius * 0.34 ? 75 : 0;
      const gained = base + centreBonus + deadCentre;
      game.score += gained;
      game.ringsCleared += 1;
      game.ringIndex += 1;
      emit(game, 'ring', ring.label);
      const flourish = deadCentre ? 'Dead centre! ' : '';
      if (game.ringIndex >= RINGS.length) {
        say(game, `${flourish}All eight rings! Bring her home — land on the runway ahead`, 5);
      } else {
        say(game, `${flourish}${ring.label} cleared  +${gained} — next: ${RINGS[game.ringIndex].label}`);
      }
    } else if (p.z > ring.z + 260 && Math.abs(angleGap(bearingTo(p, ring), p.heading)) > 2.2) {
      say(game, `You overshot ${ring.label} — turn back for the ring`, 2.6);
    }
  }

  // --- obstacles: a brush costs hull, a square hit ends the run ---
  for (const ob of OBSTACLES) {
    const dx = p.x - ob.x;
    const dz = p.z - ob.z;
    const horizontal = Math.hypot(dx, dz);
    if (ob.kind === 'balloon') {
      const d3 = Math.hypot(dx, p.y - ob.y, dz);
      if (d3 < ob.radius + 8) return brush(game, ob, 'balloon envelope');
      if (d3 < ob.radius + 46) nearMiss(game);
    } else if (horizontal < ob.radius + 7 && p.y < ob.height) {
      return brush(game, ob, ob.kind);
    } else if (horizontal < ob.radius + 40 && p.y < ob.height + 26) {
      nearMiss(game);
    }
  }

  // --- ground, sea and the landing itself ---
  const ground = terrainHeight(p.x, p.z);
  const clearance = p.y - ground;
  if (clearance <= 6) {
    if (game.ringIndex >= RINGS.length && overRunway(p)) {
      // The HUD approach checklist shows these same three limits live, so
      // tightening them a touch keeps the landing an exam, not a surprise.
      const aligned = Math.abs(angleGap(p.heading, WORLD.runway.heading)) < LANDING.maxHeadingGap;
      const gentle = p.verticalSpeed > LANDING.maxSink;
      const slowEnough = p.speed < LANDING.maxSpeed;
      if (aligned && gentle && slowEnough) {
        p.y = ground + 6;
        win(game);
      } else if (!gentle) {
        lose(game, 'You thumped onto the runway far too hard and the undercarriage folded.');
      } else if (!slowEnough) {
        lose(game, 'Too hot over the threshold — you ran off the far end into the fence.');
      } else {
        lose(game, 'You touched down across the strip and slewed into the grass.');
      }
    } else if (ground < 0) {
      lose(game, 'The courier ditched in the sea short of the harbour.');
    } else if (game.ringIndex < RINGS.length) {
      lose(game, 'You flew into the hillside with rings still to clear.');
    } else {
      lose(game, 'You put down in a field short of the runway and nosed over.');
    }
    return game;
  }

  game.shake = Math.max(0, game.shake - step * 2.4);
  return game;
}

function brush(game, obstacle, what) {
  game.hull -= 34;
  game.shake = 0.8;
  game.plane.speed = Math.max(LIMITS.minSpeed + 6, game.plane.speed * 0.82);
  // Nudge away from the obstacle so one touch is not a chain of hits.
  const p = game.plane;
  const away = Math.atan2(p.x - obstacle.x, p.z - obstacle.z);
  p.x += Math.sin(away) * 46;
  p.z += Math.cos(away) * 46;
  p.y += 18;
  emit(game, 'brush', what);
  if (game.hull <= 0) {
    lose(game, `The wing clipped the ${what} once too often and came apart.`);
  } else {
    say(game, `Clipped the ${what}! Hull ${Math.round(game.hull)}%`, 3);
  }
  return game;
}

function nearMiss(game) {
  // A longer cooldown stops orbiting one balloon from farming the bonus.
  if (game.runTime - game.nearMissAt > 9) {
    game.nearMissAt = game.runTime;
    game.score += 40;
    say(game, 'Near miss  +40', 1.8);
    emit(game, 'near-miss');
  }
}

export function nextTarget(game) {
  const ring = RINGS[game.ringIndex];
  if (ring) return { ...ring, kind: 'ring' };
  return {
    x: WORLD.runway.x,
    y: 30,
    z: WORLD.runway.z + 240,
    label: 'Home Runway',
    kind: 'runway',
  };
}

export function targetReadout(game) {
  const target = nextTarget(game);
  const p = game.plane;
  const distance = Math.hypot(p.x - target.x, p.z - target.z);
  const gap = angleGap(bearingTo(p, target), p.heading);
  return { target, distance, gap };
}

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}
