// Two-player keyboard input. P1 plays on the left hand, P2 on the right.
// Held keys steer and block; attack keys are one-shot (a press between two
// frames is never lost and never counted twice). The loop reads the held
// state every step and takes the one-shot presses once.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

/** P1: A/D move, W jump, S block, F punch, G kick, H special. */
const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_PUNCH = new Set(['KeyF']);
const P1_KICK = new Set(['KeyG']);
const P1_SPECIAL = new Set(['KeyH']);

/** P2: arrows move/jump/block, K punch, L kick, semicolon special. */
const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_PUNCH = new Set(['KeyK']);
const P2_KICK = new Set(['KeyL']);
const P2_SPECIAL = new Set(['Semicolon']);

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

function emptyHeld() {
  return { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
}

export function createInput(target) {
  const held = { p1: emptyHeld(), p2: emptyHeld() };
  let actions = 0;

  function press(set, which, key) {
    if (!set.has(key)) return false;
    held[which][key] = true;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    const c = event.code;
    if (P1_LEFT.has(c)) held.p1.move = -1;
    else if (P1_RIGHT.has(c)) held.p1.move = 1;
    else if (P1_JUMP.has(c)) held.p1.jump = true;
    else if (P1_BLOCK.has(c)) held.p1.block = true;
    else if (P1_PUNCH.has(c)) { if (!event.repeat) held.p1.punch = true; }
    else if (P1_KICK.has(c)) { if (!event.repeat) held.p1.kick = true; }
    else if (P1_SPECIAL.has(c)) { if (!event.repeat) held.p1.special = true; }
    else if (P2_LEFT.has(c)) held.p2.move = -1;
    else if (P2_RIGHT.has(c)) held.p2.move = 1;
    else if (P2_JUMP.has(c)) held.p2.jump = true;
    else if (P2_BLOCK.has(c)) held.p2.block = true;
    else if (P2_PUNCH.has(c)) { if (!event.repeat) held.p2.punch = true; }
    else if (P2_KICK.has(c)) { if (!event.repeat) held.p2.kick = true; }
    else if (P2_SPECIAL.has(c)) { if (!event.repeat) held.p2.special = true; }
    else if (CONFIRM.has(c)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(c)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const c = event.code;
    if (P1_LEFT.has(c) && held.p1.move === -1) held.p1.move = 0;
    else if (P1_RIGHT.has(c) && held.p1.move === 1) held.p1.move = 0;
    else if (P1_JUMP.has(c)) held.p1.jump = false;
    else if (P1_BLOCK.has(c)) held.p1.block = false;
    else if (P2_LEFT.has(c) && held.p2.move === -1) held.p2.move = 0;
    else if (P2_RIGHT.has(c) && held.p2.move === 1) held.p2.move = 0;
    else if (P2_JUMP.has(c)) held.p2.jump = false;
    else if (P2_BLOCK.has(c)) held.p2.block = false;
  });

  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.p1 = emptyHeld();
    held.p2 = emptyHeld();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The held state for both fighters, as world.step expects it. */
    read() {
      return { p1: held.p1, p2: held.p2 };
    },
    /** Clear the one-shot attack presses after the loop has taken them. */
    clearShots() {
      held.p1.punch = false;
      held.p1.kick = false;
      held.p1.special = false;
      held.p2.punch = false;
      held.p2.kick = false;
      held.p2.special = false;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
