// Keyboard and mouse controls. Held keys feed the flight model each frame;
// single presses (fold, camera, pause, launch) are handed to the main loop
// as actions so screens and flight share one input path.

export const held = {
  left: false, right: false, up: false, down: false,
  dive: false, flap: false, rudderL: false, rudderR: false,
  mouseX: 0, mouseY: 0, mouseSteer: false,
};

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'dive', ShiftRight: 'dive',
  Space: 'flap',
  KeyQ: 'rudderL', KeyE: 'rudderR',
};

export function installInput(canvas, onAction) {
  window.addEventListener('keydown', (event) => {
    const heldKey = KEYMAP[event.code];
    if (heldKey) {
      held[heldKey] = true;
      event.preventDefault();
      return;
    }
    const actions = {
      Digit1: 'fold0', Digit2: 'fold1', Digit3: 'fold2',
      Enter: 'confirm', KeyR: 'refly', Escape: 'escape',
      KeyC: 'camera', KeyP: 'pause', KeyM: 'mute', KeyH: 'help', KeyF: 'foldCycle',
    };
    if (actions[event.code]) {
      onAction(actions[event.code]);
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const heldKey = KEYMAP[event.code];
    if (heldKey) held[heldKey] = false;
  });
  window.addEventListener('blur', () => {
    for (const key of Object.keys(held)) {
      if (typeof held[key] === 'boolean') held[key] = false;
    }
    held.mouseX = 0; held.mouseY = 0;
  });

  function pointer(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * 1280,
      y: (event.clientY - rect.top) / rect.height * 720,
    };
  }
  canvas.addEventListener('pointermove', (event) => {
    const p = pointer(event);
    held.mouseX = Math.max(-1, Math.min(1, (p.x - 640) / 420));
    held.mouseY = Math.max(-1, Math.min(1, (p.y - 400) / 300));
  });
  const activePointers = new Set();
  canvas.addEventListener('pointerdown', (event) => {
    activePointers.add(event.pointerId);
    held.mouseSteer = true;
    const p = pointer(event);
    // Two-finger tap cycles the wing fold on touch screens.
    if (activePointers.size === 2) onAction('foldCycle');
    else onAction('click', p);
  });
  window.addEventListener('pointerup', (event) => {
    activePointers.delete(event.pointerId);
    if (activePointers.size === 0) held.mouseSteer = false;
  });
  window.addEventListener('pointercancel', (event) => {
    activePointers.delete(event.pointerId);
    if (activePointers.size === 0) held.mouseSteer = false;
  });
}

export function flightInput() {
  return {
    left: held.left, right: held.right, up: held.up, down: held.down,
    dive: held.dive, flap: held.flap,
    rudderL: held.rudderL, rudderR: held.rudderR,
    mouseX: held.mouseSteer ? held.mouseX : 0,
    mouseY: held.mouseSteer ? held.mouseY : 0,
  };
}
