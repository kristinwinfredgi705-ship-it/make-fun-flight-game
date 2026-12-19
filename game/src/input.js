// input.js — keyboard and mouse steering, folded into one flight input.
// Arrows / WASD pitch and roll, Shift and Ctrl work the throttle, holding
// the mouse button steers toward the pointer, Space is a short boost.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0 };
  let usingMouse = false;

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space',
    'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
  ]);

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    hooks.onKey(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
  });

  function pointer(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  }
  canvas.addEventListener('pointermove', (event) => {
    pointer(event);
    if (mouse.down) usingMouse = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    pointer(event);
    mouse.down = true;
    usingMouse = true;
    canvas.setPointerCapture?.(event.pointerId);
    hooks.onPointer(mouse.x, mouse.y);
  });
  canvas.addEventListener('pointerup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('pointercancel', () => {
    mouse.down = false;
  });

  function axis(negative, positive) {
    return (keys.has(positive) ? 1 : 0) - (keys.has(negative) ? 1 : 0);
  }

  return {
    read() {
      let roll = axis('KeyA', 'KeyD') || axis('ArrowLeft', 'ArrowRight');
      // Flight-stick convention: pull back (S / Down) to climb, push to dive.
      let pitch = axis('KeyW', 'KeyS') || axis('ArrowUp', 'ArrowDown');
      if (mouse.down && usingMouse) {
        roll = clamp(mouse.x * 1.5, -1, 1);
        pitch = clamp(mouse.y * 1.4, -1, 1);
      }
      const throttleDelta =
        (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0) -
        (keys.has('ControlLeft') || keys.has('ControlRight') ? 1 : 0);
      return {
        pitch,
        roll,
        throttleDelta,
        boost: keys.has('Space'),
      };
    },
    get steeringWithMouse() {
      return mouse.down;
    },
  };
}

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}
