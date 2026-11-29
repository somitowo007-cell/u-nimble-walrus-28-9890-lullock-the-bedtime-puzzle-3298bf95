// Keyboard and pointer input for a slow game: held arrow keys turn the selected ring a
// little each frame, a drag around the dial turns it by hand, and one-shot presses
// (begin, restart, choose a ring) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.
import { FIELD, STEP, TURN } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;
export const ACTION_SELECT = 4;

const CONFIRM = new Set(['Space', 'Enter']);
const RESTART = new Set(['KeyR']);
const SELECT_KEYS = new Map([['Digit1', 0], ['Digit2', 1], ['Digit3', 2], ['Tab', -1]]);

export function createInput(target) {
  let left = false;
  let right = false;
  let actions = 0;
  let chosen = 0;
  let dragAngle = null;
  let dragTurn = 0;

  function angleAt(event) {
    const rect = target.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const x = (event.clientX - rect.left - rect.width / 2) / scale;
    const y = (event.clientY - rect.top - rect.height / 2) / scale;
    return Math.atan2(x, -y);
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') left = true;
    else if (event.code === 'ArrowRight' || event.code === 'KeyD') right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (SELECT_KEYS.has(event.code)) {
      if (!event.repeat) {
        const pick = SELECT_KEYS.get(event.code);
        chosen = pick === -1 ? (chosen + 1) % 3 : pick;
        actions |= ACTION_SELECT;
      }
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') left = false;
    else if (event.code === 'ArrowRight' || event.code === 'KeyD') right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    dragAngle = null;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    dragAngle = angleAt(event);
    target.setPointerCapture(event.pointerId);
  });
  target.addEventListener('pointermove', (event) => {
    if (dragAngle === null) return;
    const now = angleAt(event);
    let delta = now - dragAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    dragTurn += delta * TURN.dragScale;
    dragAngle = now;
  });
  const endDrag = () => {
    dragAngle = null;
  };
  target.addEventListener('pointerup', endDrag);
  target.addEventListener('pointercancel', endDrag);

  return {
    /** Radians to turn the selected ring this step: held keys plus any drag since last call. */
    turn() {
      const keys = ((right ? 1 : 0) - (left ? 1 : 0)) * TURN.keySpeed * STEP;
      const dragged = dragTurn;
      dragTurn = 0;
      return keys + dragged;
    },
    /** The ring the player last chose (0 outermost to 2 innermost). */
    selectedRing() {
      return chosen;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
