const KEYMAP = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

const DIR_FROM_NAME = { up: 0, right: 1, down: 2, left: 3 };

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false };
  const queue = [];
  const actions = { dash: false, pause: false, restart: false, mute: false, confirm: false, back: false };
  const pointer = { down: false, x: -1, y: -1 };

  function pushDirection(name) {
    const dir = DIR_FROM_NAME[name];
    if (queue.length > 0 && queue[queue.length - 1] === dir) return;
    queue.push(dir);
    if (queue.length > 3) queue.shift();
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      if (!event.repeat) actions.dash = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) actions.pause = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyR') {
      if (!event.repeat) actions.restart = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyM') {
      if (!event.repeat) actions.mute = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter') {
      if (!event.repeat) actions.confirm = true;
      event.preventDefault();
      return;
    }
    const name = KEYMAP[event.code];
    if (name === undefined) return;
    event.preventDefault();
    held[name] = true;
    if (!event.repeat) pushDirection(name);
  });

  window.addEventListener('keyup', (event) => {
    const name = KEYMAP[event.code];
    if (name === undefined) return;
    held[name] = false;
  });

  window.addEventListener('blur', () => {
    held.up = false;
    held.down = false;
    held.left = false;
    held.right = false;
    pointer.down = false;
  });

  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  }

  canvas.addEventListener('pointerdown', (event) => {
    updatePointer(event);
    pointer.down = true;
    canvas.setPointerCapture?.(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    updatePointer(event);
  });

  canvas.addEventListener('pointerup', (event) => {
    updatePointer(event);
    pointer.down = false;
  });

  canvas.addEventListener('pointerleave', () => {
    pointer.down = false;
  });

  return {
    heldDirection() {
      if (held.up) return 0;
      if (held.right) return 1;
      if (held.down) return 2;
      if (held.left) return 3;
      return -1;
    },
    takeDirection() {
      if (queue.length === 0) return -1;
      return queue.shift();
    },
    hasQueued() {
      return queue.length > 0;
    },
    clearQueue() {
      queue.length = 0;
    },
    takeActions() {
      const taken = { ...actions };
      actions.dash = false;
      actions.pause = false;
      actions.restart = false;
      actions.mute = false;
      actions.confirm = false;
      actions.back = false;
      return taken;
    },
    pointer,
  };
}
