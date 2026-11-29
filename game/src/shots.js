// Screenshot staging: each named scene drives the world to one frozen
// moment, paints it twice and sets window.__shotReady. The scenes are the
// game's own states, not mock-ups: a real slash, a real sword wave, a real KO.

import { FIGHTER, STEP } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';

/** Drive the world `n` steps with a fixed input. */
function drive(world, n, input) {
  for (let i = 0; i < n; i++) world.step(STEP, input);
}

const IDLE = { p1: { move: 0 }, p2: { move: 0 } };

export function stageShot(name, world) {
  const s = world.state;
  if (name === 'start') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Both fighters close in, trade blows: P1 lands a kick, P2 answers.
    world.reset();
    s.introT = 0;
    drive(world, 70, { p1: { move: 1 }, p2: { move: -1 } });
    // P1 kicks.
    drive(world, 1, { p1: { move: 0, kick: true }, p2: { move: 0 } });
    drive(world, 12, IDLE);
    // P2 punches back while P1 blocks.
    drive(world, 1, { p1: { move: 0, block: true }, p2: { move: 0, punch: true } });
    drive(world, 10, IDLE);
    // P1 punches, P2 walks in.
    drive(world, 1, { p1: { move: 0, punch: true }, p2: { move: 1 } });
    drive(world, 8, IDLE);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'heavy') {
    // Kael winds up an overhead heavy slash; Nyx holds her shield up to block it.
    world.reset();
    s.introT = 0;
    s.p1.meter = 34;
    s.p2.meter = 22;
    drive(world, 45, { p1: { move: 1 }, p2: { move: -1 } });
    // Nyx blocks; Kael starts the heavy slash.
    drive(world, 1, { p1: { move: 0, kick: true }, p2: { move: 0, block: true } });
    // Freeze mid-swing: the blade is high overhead, Nyx still blocking.
    drive(world, 8, { p1: { move: 0 }, p2: { move: 0, block: true } });
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'special') {
    // P1 builds meter, then fires a fireball across the arena; P2 jumps to dodge.
    world.reset();
    s.introT = 0;
    s.p1.meter = 100;
    s.p2.meter = 62;
    s.p1.health = 78;
    s.p2.health = 64;
    drive(world, 40, { p1: { move: 1 }, p2: { move: -1 } });
    drive(world, 1, { p1: { move: 0, special: true }, p2: { move: 0 } });
    drive(world, 16, IDLE);
    // Fireball mid-flight; P2 jumps.
    drive(world, 1, { p1: { move: 0 }, p2: { move: 0, jump: true } });
    drive(world, 14, IDLE);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // P2 is beaten down to a KO; P1 stands over the fallen fighter.
    world.reset();
    s.introT = 0;
    s.p2.health = 8;
    s.p1.meter = 84;
    s.p2.meter = 30;
    drive(world, 60, { p1: { move: 1 }, p2: { move: -1 } });
    drive(world, 1, { p1: { move: 0, kick: true }, p2: { move: 0 } });
    drive(world, 40, IDLE);
    // If the kick did not finish it, land one more punch.
    if (s.phase === 'fight') {
      drive(world, 1, { p1: { move: 0, punch: true }, p2: { move: 0 } });
      drive(world, 40, IDLE);
    }
    drive(world, 90, IDLE);
    return { screen: s.matchWinner ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
