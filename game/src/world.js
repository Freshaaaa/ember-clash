// The fight itself: two fighters, their physics, their moves, the rounds.
// One step advances the world by STEP seconds. The renderer only paints
// what is here, so a screenshot can stage any moment by driving steps.

import { FIELD, FIGHTER, MOVES, BLOCK_DAMAGE, METER_ON_HIT_TAKEN, HIT_STOP, ROUND_SECONDS, ROUNDS_TO_WIN, FIGHTERS } from './config.js';

export const EVENT_KO = 1;
export const EVENT_ROUND = 2;
export const EVENT_MATCH = 4;
export const EVENT_HIT = 8;

const GROUND = FIELD.groundY;
const FLOOR = 90;
const CEIL = FIELD.width - 90;

/** Attack phases, in frames. */
const PHASE = { startup: 0, active: 1, recovery: 2 };

function makeFighter(def, x, facing) {
  return {
    name: def.name,
    title: def.title,
    color: def.color,
    dark: def.dark,
    glow: def.glow,
    x,
    y: GROUND,
    vx: 0,
    vy: 0,
    facing,
    health: FIGHTER.maxHealth,
    meter: 0,
    state: 'idle',
    stateT: 0,
    attack: null,
    attackHit: false,
    blocking: false,
    rounds: 0,
    ko: false,
    walkCycle: 0,
  };
}

export function createWorld(random) {
  const state = {
    p1: makeFighter(FIGHTERS.p1, FIGHTERS.p1.x, 1),
    p2: makeFighter(FIGHTERS.p2, FIGHTERS.p2.x, -1),
    projectiles: [],
    sparks: [],
    timer: ROUND_SECONDS,
    round: 1,
    phase: 'fight', // fight | roundEnd | matchEnd
    phaseT: 0,
    winner: null,
    matchWinner: null,
    hitStop: 0,
    roundMsg: '',
    introT: 0,
  };

  function resetFighter(f, x, facing) {
    f.x = x;
    f.y = GROUND;
    f.vx = 0;
    f.vy = 0;
    f.facing = facing;
    f.health = FIGHTER.maxHealth;
    f.meter = 0;
    f.state = 'idle';
    f.stateT = 0;
    f.attack = null;
    f.attackHit = false;
    f.blocking = false;
    f.ko = false;
  }

  function resetRound() {
    resetFighter(state.p1, FIGHTERS.p1.x, 1);
    resetFighter(state.p2, FIGHTERS.p2.x, -1);
    state.projectiles = [];
    state.sparks = [];
    state.timer = ROUND_SECONDS;
    state.phase = 'fight';
    state.phaseT = 0;
    state.winner = null;
    state.roundMsg = `ROUND ${state.round}`;
    state.introT = 1.1;
  }

  function reset() {
    state.p1.rounds = 0;
    state.p2.rounds = 0;
    state.round = 1;
    state.matchWinner = null;
    resetRound();
  }

  function addSparks(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      state.sparks.push({
        x,
        y,
        vx: random.range(-260, 260),
        vy: random.range(-320, 60),
        life: random.range(0.15, 0.4),
        max: 0.4,
        color,
        size: random.range(3, 8),
      });
    }
  }

  function startAttack(f, kind) {
    const mv = MOVES[kind];
    if (kind === 'special' && f.meter < 50) return;
    if (kind === 'special') f.meter -= 50;
    f.state = kind;
    f.stateT = 0;
    f.attack = kind;
    f.attackHit = false;
  }

  /** Where the attacker's fist/foot currently reaches, in world x. */
  function attackFront(f) {
    const mv = MOVES[f.attack];
    return f.x + f.facing * (FIGHTER.width / 2 + mv.range);
  }

  function applyHit(attacker, defender, mv, hitX) {
    if (defender.ko) return;
    let dmg = mv.damage;
    let knock = mv.knock;
    if (defender.blocking && defender.state !== 'hit') {
      dmg = BLOCK_DAMAGE;
      knock = 0;
      addSparks(hitX, defender.y - 90, '#9aa0b4', 6);
    } else {
      defender.state = 'hit';
      defender.stateT = 0;
      defender.attack = null;
      addSparks(hitX, defender.y - 90, attacker.glow, 14);
    }
    defender.health = Math.max(0, defender.health - dmg);
    defender.vx = attacker.facing * knock;
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + METER_ON_HIT_TAKEN);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + mv.meter);
    state.hitStop = HIT_STOP;
    if (defender.health <= 0) {
      defender.ko = true;
      defender.state = 'ko';
      defender.stateT = 0;
      endRound(attacker);
    }
  }

  function endRound(winner) {
    state.phase = 'roundEnd';
    state.phaseT = 0;
    state.winner = winner;
    winner.rounds += 1;
    state.roundMsg = winner.ko ? '' : '';
    if (winner.rounds >= ROUNDS_TO_WIN) {
      state.phase = 'matchEnd';
      state.matchWinner = winner;
      state.roundMsg = `${winner.name} WINS`;
    } else {
      state.roundMsg = `${winner.name} TAKES ROUND ${state.round}`;
    }
  }

  function stepFighter(f, foe, input, dt) {
    f.stateT += dt;
    // Face the foe, always.
    f.facing = foe.x >= f.x ? 1 : -1;

    if (f.ko) {
      f.vx *= 0.86;
      f.x += f.vx * dt;
      f.x = Math.max(FLOOR, Math.min(CEIL, f.x));
      return;
    }
    if (state.hitStop > 0) return;

    const attacking = f.attack !== null;
    if (attacking) {
      const mv = MOVES[f.attack];
      const total = (mv.startup + mv.active + mv.recovery) / 60;
      const activeStart = mv.startup / 60;
      const activeEnd = (mv.startup + mv.active) / 60;
      if (f.attack === 'special' && f.stateT >= activeStart && !f.attackHit) {
        f.attackHit = true;
        state.projectiles.push({
          x: f.x + f.facing * (FIGHTER.width / 2 + 20),
          y: f.y - 88,
          vx: f.facing * MOVES.special.speed,
          owner: f,
          life: 1.6,
        });
        addSparks(f.x + f.facing * 60, f.y - 88, f.glow, 8);
      } else if (f.attack !== 'special' && f.stateT >= activeStart && f.stateT <= activeEnd && !f.attackHit) {
        // Melee hit: the foe must be in front, within reach, and near the ground line.
        const front = attackFront(f);
        const foeFront = foe.x - foe.facing * (FIGHTER.width / 2);
        const inRange = f.facing === 1 ? front >= foeFront && f.x < foe.x : front <= foeFront && f.x > foe.x;
        const vertical = Math.abs(foe.y - f.y) < 90;
        if (inRange && vertical) {
          f.attackHit = true;
          const hitX = f.facing === 1 ? Math.min(front, foe.x) : Math.max(front, foe.x);
          applyHit(f, foe, mv, hitX);
        }
      }
      if (f.stateT >= total) {
        f.state = 'idle';
        f.stateT = 0;
        f.attack = null;
      }
      f.vx = 0;
      return;
    }

    if (f.state === 'hit') {
      if (f.stateT >= 0.28) {
        f.state = 'idle';
        f.stateT = 0;
      }
      f.vx *= 0.8;
      f.x += f.vx * dt;
      f.x = Math.max(FLOOR, Math.min(CEIL, f.x));
      return;
    }

    // Grounded controls.
    const onGround = f.y >= GROUND;
    f.blocking = false;
    if (input.block && onGround) {
      f.state = 'block';
      f.blocking = true;
      f.vx = 0;
    } else if (input.jump && onGround) {
      f.vy = -FIGHTER.jumpSpeed;
      f.y += f.vy * dt;
      f.state = 'jump';
    } else if (input.move !== 0 && onGround) {
      f.vx = input.move * FIGHTER.walkSpeed;
      f.x += f.vx * dt;
      f.state = 'walk';
      f.walkCycle += dt * 11;
    } else if (onGround) {
      f.vx = 0;
      f.state = 'idle';
    }
    if (input.punch && onGround && !attacking) startAttack(f, 'punch');
    else if (input.kick && onGround && !attacking) startAttack(f, 'kick');
    else if (input.special && onGround && !attacking) startAttack(f, 'special');

    // Vertical physics.
    if (!onGround || f.vy !== 0) {
      f.vy += FIGHTER.gravity * dt;
      f.y += f.vy * dt;
      if (f.y >= GROUND) {
        f.y = GROUND;
        f.vy = 0;
        if (f.state === 'jump') f.state = 'idle';
      }
    }
    f.x = Math.max(FLOOR, Math.min(CEIL, f.x));

    // Keep the fighters from standing inside each other.
    const gap = (foe.x - f.x) * f.facing;
    if (gap < FIGHTER.width && Math.abs(foe.y - f.y) < 110) {
      f.x -= f.facing * (FIGHTER.width - gap) * 0.5;
    }
  }

  function stepProjectiles(dt) {
    for (const p of state.projectiles) {
      p.x += p.vx * dt;
      p.life -= dt;
      const foe = p.owner === state.p1 ? state.p2 : state.p1;
      if (!foe.ko && Math.abs(p.x - foe.x) < FIGHTER.width / 2 + 18 && Math.abs(p.y - (foe.y - 88)) < 90) {
        applyHit(p.owner, foe, MOVES.special, p.x);
        p.life = 0;
      }
    }
    state.projectiles = state.projectiles.filter((p) => p.life > 0 && p.x > -40 && p.x < FIELD.width + 40);
  }

  function stepSparks(dt) {
    for (const s of state.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 900 * dt;
      s.life -= dt;
    }
    state.sparks = state.sparks.filter((s) => s.life > 0);
  }

  /** Advance the world by dt seconds. `input` is {p1:{...}, p2:{...}} of held keys. Returns event flags. */
  function step(dt, input) {
    let events = 0;
    if (state.introT > 0) {
      state.introT -= dt;
      stepSparks(dt);
      return events;
    }
    if (state.hitStop > 0) {
      state.hitStop -= dt;
      stepSparks(dt);
      return events;
    }
    if (state.phase === 'fight') {
      state.timer -= dt;
      if (state.timer <= 0) {
        state.timer = 0;
        const winner = state.p1.health === state.p2.health
          ? (state.p1.x < state.p2.x ? state.p1 : state.p2)
          : (state.p1.health > state.p2.health ? state.p1 : state.p2);
        endRound(winner);
        events |= EVENT_KO;
        return events;
      }
      const before1 = state.p1.health;
      const before2 = state.p2.health;
      stepFighter(state.p1, state.p2, input.p1, dt);
      stepFighter(state.p2, state.p1, input.p2, dt);
      stepProjectiles(dt);
      if (state.p1.health < before1 || state.p2.health < before2) events |= EVENT_HIT;
      if (state.phase === 'roundEnd' || state.phase === 'matchEnd') events |= EVENT_KO;
    } else {
      state.phaseT += dt;
      stepFighter(state.p1, state.p2, { move: 0 }, dt);
      stepFighter(state.p2, state.p1, { move: 0 }, dt);
      stepProjectiles(dt);
      if (state.phase === 'roundEnd' && state.phaseT > 2.4) {
        state.round += 1;
        resetRound();
        events |= EVENT_ROUND;
      }
      if (state.phase === 'matchEnd') events |= EVENT_MATCH;
    }
    stepSparks(dt);
    return events;
  }

  reset();
  return { state, step, reset, resetRound };
}
