// main.js — boot, game loop, screen flow and screenshot staging.
// ?shot=title|flight|approach|win stages a real frame through the same
// renderer and rules, so screenshots are honest renders of this code.

import { createGame, startRun, updateGame, PHASE } from './state.js';
import { RINGS } from './world.js';
import { drawScene, project } from './render.js';
import { drawHud, drawTitle, drawEndScreen, drawPaused } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const fallback = document.getElementById('fallback');
const ctx = canvas?.getContext('2d');

if (!canvas || !ctx) {
  if (fallback) fallback.hidden = false;
  if (canvas) canvas.hidden = true;
} else {
  boot(ctx, canvas);
}

function boot(ctx, canvas) {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') ?? 7) || 7;
  const game = createGame(seed);
  const audio = createAudio();
  let lastEventCount = 0;

  const input = createInput(canvas, {
    onKey(code) {
      audio.unlock();
      if (code === 'Enter' || code === 'NumpadEnter') {
        if (game.phase === PHASE.TITLE || game.phase === PHASE.WON || game.phase === PHASE.LOST) {
          audio.click();
          startRun(game);
          lastEventCount = 0;
        } else if (game.phase === PHASE.PAUSED) {
          game.phase = PHASE.FLYING;
        }
      } else if (code === 'KeyP' || code === 'Escape') {
        if (game.phase === PHASE.FLYING) game.phase = PHASE.PAUSED;
        else if (game.phase === PHASE.PAUSED) game.phase = PHASE.FLYING;
      } else if (code === 'KeyM') {
        audio.toggleMute();
      } else if (code === 'KeyR') {
        if (game.phase !== PHASE.TITLE) {
          startRun(game);
          lastEventCount = 0;
        }
      }
    },
    onPointer() {
      audio.unlock();
      if (game.phase === PHASE.TITLE || game.phase === PHASE.WON || game.phase === PHASE.LOST) {
        audio.click();
        startRun(game);
        lastEventCount = 0;
      }
    },
  });

  // Ambient title flight: the plane cruises the harbour behind the card.
  function titleCruise(dt) {
    game.time += dt;
    const p = game.plane;
    p.heading = Math.sin(game.time * 0.11) * 0.34;
    p.roll = Math.cos(game.time * 0.11) * 0.24;
    p.pitch = Math.sin(game.time * 0.23) * 0.05;
    p.x += Math.sin(p.heading) * p.speed * dt * 0.55;
    p.z += Math.cos(p.heading) * p.speed * dt * 0.55;
    if (p.z > 1500) {
      p.x = -120;
      p.z = -420;
      p.y = 240;
    }
    p.y = 250 + Math.sin(game.time * 0.4) * 16;
  }

  function playEvents() {
    while (lastEventCount < game.events.length) {
      const event = game.events[lastEventCount];
      lastEventCount += 1;
      if (event.kind === 'ring') audio.ring(game.ringsCleared);
      else if (event.kind === 'near-miss') audio.nearMiss();
      else if (event.kind === 'brush') audio.brush();
      else if (event.kind === 'landed') audio.landed();
      else if (event.kind === 'crash') audio.crash();
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - frame.last) / 1000 || 0.016));
    frame.last = now;
    if (game.phase === PHASE.FLYING) {
      updateGame(game, input.read(), dt);
      playEvents();
    } else if (game.phase === PHASE.TITLE) {
      titleCruise(dt);
    } else {
      game.time += dt;
    }
    audio.engine(game.plane.throttle, game.plane.speed, game.phase === PHASE.FLYING);
    const cam = drawScene(ctx, game);
    drawHud(ctx, game, cam, project);
    if (game.phase === PHASE.TITLE) drawTitle(ctx, game);
    else if (game.phase === PHASE.PAUSED) drawPaused(ctx, game);
    else if (game.phase === PHASE.WON || game.phase === PHASE.LOST) drawEndScreen(ctx, game);
    requestAnimationFrame(frame);
  }
  frame.last = performance.now();

  const shot = params.get('shot');
  if (shot) {
    stageShot(game, shot);
    const cam = drawScene(ctx, game);
    drawHud(ctx, game, cam, project);
    if (game.phase === PHASE.TITLE) drawTitle(ctx, game);
    else if (game.phase === PHASE.WON || game.phase === PHASE.LOST) drawEndScreen(ctx, game);
    document.title = `Ember Coast Courier — ${shot}`;
    // Keep animating gently so a screenshot taken a moment later is alive.
    requestAnimationFrame(frame);
  } else {
    requestAnimationFrame(frame);
  }
  canvas.tabIndex = 0;
}

// Stage each screenshot scene by placing the real game in that state.
function stageShot(game, shot) {
  if (shot === 'title') {
    game.phase = PHASE.TITLE;
    game.time = 2.4;
    Object.assign(game.plane, {
      x: -60, y: 258, z: 60, heading: 0.14, pitch: 0.03, roll: -0.16,
      speed: 64, throttle: 0.66,
    });
    return;
  }
  startRun(game);
  game.time = 30;
  if (shot === 'flight') {
    // Banking toward the Lighthouse Turn, harbour and sea spread below.
    game.ringIndex = 1;
    game.ringsCleared = 1;
    game.score = 385;
    game.runTime = 24;
    game.fuel = 168;
    game.message = 'Harbour Gate cleared  +385 — next: Lighthouse Turn';
    game.messageUntil = 999;
    Object.assign(game.plane, {
      x: 30, y: 292, z: 560, heading: 0.22, pitch: 0.05, roll: 0.34,
      speed: 71, throttle: 0.74, verticalSpeed: 4,
    });
  } else if (shot === 'approach') {
    // All rings done, lined up on the home runway with the beacon lit.
    game.ringIndex = RINGS.length;
    game.ringsCleared = RINGS.length;
    game.score = 3180;
    game.runTime = 118;
    game.fuel = 74;
    game.message = 'All eight rings! Bring her home — land on the runway ahead';
    game.messageUntil = 999;
    Object.assign(game.plane, {
      x: -245, y: 108, z: 5160, heading: 0.1, pitch: -0.06, roll: 0.1,
      speed: 56, throttle: 0.4, verticalSpeed: -4,
    });
  } else if (shot === 'win') {
    game.ringIndex = RINGS.length;
    game.ringsCleared = RINGS.length;
    game.score = 4625;
    game.best = 4625;
    game.runTime = 141;
    game.fuel = 58;
    game.hull = 92;
    game.phase = PHASE.WON;
    Object.assign(game.plane, {
      x: -120, y: 26, z: 5960, heading: 0, pitch: 0, roll: 0,
      speed: 44, throttle: 0.18, verticalSpeed: 0,
    });
  } else if (shot === 'loss') {
    game.ringIndex = 4;
    game.ringsCleared = 4;
    game.score = 1540;
    game.runTime = 86;
    game.fuel = 96;
    game.hull = 0;
    game.phase = PHASE.LOST;
    game.endReason = 'You flew into the hillside with rings still to clear.';
    Object.assign(game.plane, {
      x: -300, y: 210, z: 3300, heading: -0.2, pitch: -0.12, roll: 0.3,
      speed: 52, throttle: 0.5, verticalSpeed: -8,
    });
  }
  game.events = [];
}
