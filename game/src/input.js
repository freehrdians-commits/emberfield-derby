// Keyboard and pointer input. Held keys give a steering direction and a sprint flag;
// one-shot presses (confirm, pause, pass, shoot) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice. A mouse
// click aims a shot at the pitch point under the cursor.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyX']);
const SHOOT = new Set(['Space']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  let click = null;

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    const code = codeOf(event);
    if (UP.has(code) || DOWN.has(code) || LEFT.has(code) || RIGHT.has(code) || SPRINT.has(code)) {
      held.add(code);
    } else if (CONFIRM.has(code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (PASS.has(code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (SHOOT.has(code)) {
      if (!event.repeat) actions |= ACTION_SHOOT;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(codeOf(event));
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_SHOOT;
  });

  function hasAny(set) {
    for (const code of set) if (held.has(code)) return true;
    return false;
  }

  return {
    /** Steering as a unit-ish vector: {dx, dy} each in -1..1. */
    direction() {
      const dx = (hasAny(RIGHT) ? 1 : 0) - (hasAny(LEFT) ? 1 : 0);
      const dy = (hasAny(DOWN) ? 1 : 0) - (hasAny(UP) ? 1 : 0);
      return { dx, dy };
    },
    /** True while either Shift key is held. */
    sprint() {
      return hasAny(SPRINT);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click's canvas point, or null; cleared on read. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
