// EMBER CLASH — every tuning number and colour in one place.
// A two-player fighting game: two knights duelling on one screen, health
// bars, a 99-second timer, best-of-3 rounds, and a round that ends with a
// winner. The playfield is a fixed 1280x720 logical area; the renderer
// scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the higher health wins on time. */
export const ROUND_SECONDS = 99;

/** Rounds to win the match. */
export const ROUNDS_TO_WIN = 2;

/** Fighter body size and movement. */
export const FIGHTER = {
  width: 64,
  height: 132,
  walkSpeed: 320,
  jumpSpeed: 780,
  gravity: 2200,
  maxHealth: 100,
  maxMeter: 100,
};

/** Attack data: range (px from the fighter's front), damage, startup/active/recovery frames. Slash is the quick sword cut, heavy the slow overhead slash, special the sword wave that flies across the arena. */
export const MOVES = {
  punch: { range: 92, damage: 6, startup: 5, active: 4, recovery: 9, meter: 8, knock: 140 },
  kick: { range: 128, damage: 10, startup: 9, active: 5, recovery: 14, meter: 12, knock: 260 },
  special: { range: 0, damage: 14, startup: 14, active: 2, recovery: 20, meter: -50, knock: 320, speed: 640 },
};

/** Blocking halves nothing — it cuts damage to 1 and stops knockback. */
export const BLOCK_DAMAGE = 1;

/** Meter gained when you take a hit. */
export const METER_ON_HIT_TAKEN = 10;

/** Hit-stop: both fighters freeze this long (seconds) on a clean hit. */
export const HIT_STOP = 0.07;

/** The fighters. P1 attacks to the right, P2 to the left. */
export const FIGHTERS = {
  p1: {
    name: 'KAEL',
    title: 'THE EMBER KNIGHT',
    color: '#e5383b',
    dark: '#8f1d22',
    glow: '#ff6b5e',
    x: 320,
  },
  p2: {
    name: 'NYX',
    title: 'THE STORM KNIGHT',
    color: '#2f80ed',
    dark: '#17457f',
    glow: '#6db3ff',
    x: 960,
  },
};

export const PALETTE = {
  backdrop: '#0d0f16',
  skyTop: '#1a1033',
  skyMid: '#2b1a4d',
  skyLow: '#3d2358',
  ground: '#241a2e',
  groundLine: '#4a3560',
  panel: '#171a24',
  panelEdge: '#2e3448',
  text: '#f4f1ea',
  muted: '#9aa0b4',
  gold: '#f2c94c',
  red: '#e5383b',
  blue: '#2f80ed',
  green: '#3ddc84',
};

export const FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';
export const FONT_BODY = '"Segoe UI", system-ui, sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const BEST_KEY = 'ember-clash.record';
