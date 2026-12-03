// Keyboard and mouse: arrows or WASD to drive, Space to start or handbrake,
// P to pause, R to restart, and clicks on the title screen's buttons.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'space',
  KeyP: 'pause',
  Escape: 'pause',
  KeyR: 'restart',
  Enter: 'confirm',
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let click = null;

  function onKeyDown(event) {
    const name = KEYMAP[event.code];
    if (!name) return;
    event.preventDefault();
    if (event.repeat) return;
    held.add(name);
    if (name === 'space' || name === 'confirm') actions |= ACTION_CONFIRM;
    if (name === 'pause') actions |= ACTION_PAUSE;
    if (name === 'restart') actions |= ACTION_RESTART;
  }

  function onKeyUp(event) {
    const name = KEYMAP[event.code];
    if (name) held.delete(name);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** The player's drive input this frame: steer -1..1, throttle, brake. */
    drive() {
      const steer = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      const throttle = held.has('up') ? 1 : 0;
      const brake = held.has('down') ? 1 : 0;
      return { steer, throttle, brake, handbrake: held.has('space') };
    },
    /** One-shot actions since the last call (start, pause, restart). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last mouse click in canvas pixels, or null; consumed on read. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    held,
  };
}
