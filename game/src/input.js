// Starlight Charter: keyboard and mouse. Arrow keys and WASD fly the ship, E scans,
// Space brakes, P pauses, M mutes, Enter confirms. A mouse click sets a navigation
// target the ship's autopilot steers toward — the same steering the screenshot scenes use.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const KEYMAP = {
  ArrowUp: 'thrust', KeyW: 'thrust',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowDown: 'brake', KeyS: 'brake',
  KeyE: 'scan',
  Space: 'brake',
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let navTarget = null;
  let clicked = false;

  function onKeyDown(event) {
    if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyP') {
      actions |= ACTION_PAUSE;
      return;
    }
    if (event.code === 'KeyM') {
      actions |= ACTION_MUTE;
      return;
    }
    const action = KEYMAP[event.code];
    if (action) {
      held.add(action);
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) held.delete(action);
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    navTarget = { x: event.clientX - rect.left, y: event.clientY - rect.top, at: Date.now() };
    clicked = true;
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('blur', onBlur);

  return {
    /** -1, 0 or 1: which way the ship turns this frame. */
    direction() {
      return (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    },
    thrusting() {
      return held.has('thrust');
    },
    braking() {
      return held.has('brake');
    },
    scanning() {
      return held.has('scan');
    },
    /** The latest click's screen position, or null. */
    takeNavTarget() {
      const target = navTarget;
      navTarget = null;
      return target;
    },
    /** True when the player clicked since the last check (used to launch from menus). */
    takeClick() {
      const was = clicked;
      clicked = false;
      return was;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
