// The painter: a night castle arena, two knights duelling, and a HUD dense
// enough to read at thumbnail size. Knights are drawn from primitives (no
// assets), with a distinct silhouette per knight and a visible pose per
// move, so a still frame shows who is doing what. Health bars carry big
// numbers; the timer is the biggest number on the screen.

import { FIELD, FIGHTER, PALETTE, FONT, FONT_BODY, ROUND_SECONDS, ROUNDS_TO_WIN } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const W = FIELD.width;
const H = FIELD.height;
const GROUND = FIELD.groundY;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let stars = null;

  function ensureStars(random) {
    if (stars) return;
    stars = [];
    for (let i = 0; i < 90; i++) {
      stars.push({ x: random ? random() * W : Math.random() * W, y: Math.random() * 380, r: Math.random() * 1.6 + 0.4, a: 0.35 + Math.random() * 0.6 });
    }
  }
  ensureStars();

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Stars.
    for (const s of stars) {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#fff';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // Moon, high in the centre sky, clear of the HUD and the title.
    ctx.fillStyle = '#f4ead0';
    ctx.beginPath();
    ctx.arc(640, 138, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.skyTop;
    ctx.beginPath();
    ctx.arc(627, 131, 34, 0, Math.PI * 2);
    ctx.fill();
    // Distant pillars.
    ctx.fillStyle = 'rgba(20,14,34,0.85)';
    for (const px of [120, 300, 700, 900, 1160]) {
      ctx.fillRect(px, 300, 46, 300);
      ctx.fillRect(px - 8, 288, 62, 18);
    }
    // Torches.
    for (const tx of [180, 1100]) {
      ctx.fillStyle = '#3a2c50';
      ctx.fillRect(tx - 4, 520, 8, 80);
      const fg = ctx.createRadialGradient(tx, 508, 2, tx, 508, 42);
      fg.addColorStop(0, 'rgba(255,190,80,0.9)');
      fg.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(tx, 508, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb84d';
      ctx.beginPath();
      ctx.arc(tx, 510, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ground.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, GROUND, W, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 14; i++) ctx.fillRect(40 + i * 90, GROUND + 26 + (i % 3) * 22, 52, 3);
  }

  /** A metallic gradient: bright where the light hits (top-left), dark where
   *  the surface curves away (bottom-right). This is what makes the armour
   *  read as 3D instead of flat. */
  function metal(x, y, w, h, bright, dark) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, bright);
    g.addColorStop(0.55, '#c8ccd6');
    g.addColorStop(1, dark);
    return g;
  }

  /** A small specular highlight: a soft white blob that sells the curve. */
  function glint(x, y, rx, ry, alpha = 0.55) {
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Draw one knight. `f` is the world fighter, `t` the screen time for idle bob. */
  function drawFighter(f, t) {
    const dir = f.facing;
    const x = f.x;
    const feet = f.y;
    const bob = f.state === 'idle' ? Math.sin(t * 3 + (f === null ? 0 : f.x)) * 2 : 0;
    const hipY = feet - 78 + bob;
    const shoulderY = feet - 118 + bob;
    const headY = feet - 142 + bob;
    const flash = f.state === 'hit' && Math.floor(f.stateT * 20) % 2 === 0;
    const main = flash ? '#ffffff' : f.color;
    const dark = f.dark;
    const steel = '#c8ccd6';
    const steelDark = '#8a8fa0';
    // Ground shadow: a soft ellipse under the boots. It anchors the knight
    // to the arena and is the cheapest depth cue there is.
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, feet + 6, 42, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(dir, 1);
    if (f.state === 'ko') {
      // Fallen knight: body flat on the ground, helm beside, sword dropped.
      ctx.fillStyle = dark;
      rr(-58, feet - 26, 116, 26, 12);
      ctx.fill();
      ctx.fillStyle = steel;
      ctx.beginPath();
      ctx.arc(66, feet - 16, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.arc(66, feet - 24, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = steel;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-80, feet - 8);
      ctx.lineTo(-30, feet - 4);
      ctx.stroke();
      ctx.restore();
      return;
    }
    // Greaves (armoured legs), with a bright edge on the front so the metal reads as round, not flat.
    const walking = f.state === 'walk';
    const swing = walking ? Math.sin(f.walkCycle) * 14 : 0;
    const air = f.state === 'jump';
    ctx.strokeStyle = steelDark;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, hipY + 6);
    ctx.lineTo(-10 + swing, feet - (air ? 26 : 2));
    ctx.moveTo(6, hipY + 6);
    ctx.lineTo(10 - swing, feet - (air ? 34 : 2));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-9, hipY + 8);
    ctx.lineTo(-13 + swing, feet - (air ? 26 : 4));
    ctx.moveTo(3, hipY + 8);
    ctx.lineTo(7 - swing, feet - (air ? 34 : 4));
    ctx.stroke();
    // Sabatons (armoured boots).
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.ellipse(-10 + swing, feet - (air ? 24 : 2), 12, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(10 - swing, feet - (air ? 32 : 2), 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Heavy slash: the sword sweeps in a wide arc — a bright trail + the blade mid-swing.
    if (f.state === 'kick') {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(30, shoulderY + 30, 86, -1.9, 0.5);
      ctx.stroke();
      drawSword(20, shoulderY + 6, 0.9, 96, main);
    }
    // Breastplate: full plate armour, shaded like curved metal — bright at
    // the top-left where the light hits, dark at the bottom-right — with a
    // tabard in the knight's colour down the chest so the two stay distinct.
    ctx.fillStyle = flash ? '#ffffff' : metal(-24, shoulderY, 48, hipY - shoulderY + 12, '#eef1f6', '#5d6274');
    rr(-24, shoulderY, 48, hipY - shoulderY + 12, 12);
    ctx.fill();
    ctx.strokeStyle = steelDark;
    ctx.lineWidth = 2;
    rr(-24, shoulderY, 48, hipY - shoulderY + 12, 12);
    ctx.stroke();
    if (!flash) glint(-10, shoulderY + 10, 8, 5, 0.5);
    // Tabard.
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(-13, shoulderY + 4);
    ctx.lineTo(13, shoulderY + 4);
    ctx.lineTo(11, hipY - 4);
    ctx.lineTo(-11, hipY - 4);
    ctx.closePath();
    ctx.fill();
    // Gorget (the steel collar at the neck) and belt.
    ctx.fillStyle = flash ? '#ffffff' : steelDark;
    ctx.fillRect(-14, shoulderY - 4, 28, 8);
    ctx.fillStyle = dark;
    ctx.fillRect(-24, hipY - 6, 48, 10);
    // Centre ridge of the armour.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, shoulderY + 6);
    ctx.lineTo(0, hipY - 6);
    ctx.stroke();
    // Pauldrons (shoulder plates): domed, so a radial gradient sells the curve.
    for (const px of [-18, 18]) {
      const pg = ctx.createRadialGradient(px - 4, shoulderY + 4, 1, px, shoulderY + 8, 13);
      pg.addColorStop(0, '#eef1f6');
      pg.addColorStop(0.6, steel);
      pg.addColorStop(1, '#5d6274');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, shoulderY + 8, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    // Helm: a steel dome with a radial gradient — bright at the crown, dark
    // at the rim — plus a glint. A visor slit and a plume in the knight's colour.
    const hg = ctx.createRadialGradient(2 - 5, headY - 6, 1, 2, headY, 20);
    hg.addColorStop(0, '#ffffff');
    hg.addColorStop(0.45, steel);
    hg.addColorStop(1, '#5d6274');
    ctx.fillStyle = flash ? '#ffffff' : hg;
    ctx.beginPath();
    ctx.arc(2, headY, 17, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : metal(-15, headY - 2, 34, 12, '#eef1f6', '#6a6f80');
    ctx.fillRect(-15, headY - 2, 34, 12);
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(-12, headY + 1, 28, 3);
    ctx.fillRect(0, headY + 1, 3, 9);
    // Plume.
    ctx.strokeStyle = main;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, headY - 16);
    ctx.quadraticCurveTo(10, headY - 30, 24, headY - 26);
    ctx.stroke();
    // Shield arm (back): a round shield, domed like a real buckler — radial
    // gradient from a bright boss to a dark rim, plus a glint at the top.
    const shieldX = f.state === 'block' || f.blocking ? 34 : -30;
    const shieldY = f.state === 'block' || f.blocking ? shoulderY + 30 : shoulderY + 34;
    ctx.fillStyle = steelDark;
    ctx.beginPath();
    ctx.arc(shieldX, shieldY, 24, 0, Math.PI * 2);
    ctx.fill();
    const shg = ctx.createRadialGradient(shieldX - 7, shieldY - 7, 1, shieldX, shieldY, 22);
    shg.addColorStop(0, '#ffffff');
    shg.addColorStop(0.5, steel);
    shg.addColorStop(1, '#6a6f80');
    ctx.fillStyle = shg;
    ctx.beginPath();
    ctx.arc(shieldX, shieldY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.arc(shieldX, shieldY, 8, 0, Math.PI * 2);
    ctx.fill();
    glint(shieldX - 7, shieldY - 8, 5, 3, 0.6);
    // Sword arm (front): the blade's angle and glow depend on the move.
    if (f.state === 'punch') {
      // Quick slash: blade level, driven forward, with a white slash trail.
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(30, shoulderY + 18, 70, -1.2, 0.9);
      ctx.stroke();
      drawSword(22, shoulderY + 14, 0.12, 92, main);
    } else if (f.state === 'special') {
      // Sword wave: the blade is raised and charging, glowing at the tip.
      const charge = 0.6 + 0.4 * Math.sin(t * 18);
      const sg = ctx.createRadialGradient(30, shoulderY - 46, 2, 30, shoulderY - 46, 30 * charge + 12);
      sg.addColorStop(0, '#fff');
      sg.addColorStop(0.5, f.glow);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(30, shoulderY - 46, 30 * charge + 12, 0, Math.PI * 2);
      ctx.fill();
      drawSword(18, shoulderY + 10, -1.35, 84, main);
    } else if (f.state === 'block' || f.blocking) {
      // Guard: the sword is held across the body behind the shield.
      drawSword(10, shoulderY + 16, 0.7, 58, main);
    } else {
      // At rest: the sword is held down and forward, point to the ground.
      drawSword(16, shoulderY + 14, 0.85, 62, main);
    }
    ctx.restore();
  }

  /** A sword from (hx, hy): the hilt at the hand, the blade at `angle` radians from horizontal, `len` long. */
  function drawSword(hx, hy, angle, len, accent) {
    const tipX = hx + Math.cos(angle) * len;
    const tipY = hy + Math.sin(angle) * len;
    // Blade.
    ctx.strokeStyle = '#eef1f6';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    // Fuller (the blade's centre line).
    ctx.strokeStyle = 'rgba(120,130,150,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx + 4, hy);
    ctx.lineTo(tipX - 6, tipY);
    ctx.stroke();
    // Crossguard.
    const gx = hx + Math.cos(angle) * 8;
    const gy = hy + Math.sin(angle) * 8;
    const px = Math.cos(angle + Math.PI / 2);
    const py = Math.sin(angle + Math.PI / 2);
    ctx.strokeStyle = '#8a6d2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx - px * 10, gy - py * 10);
    ctx.lineTo(gx + px * 10, gy + py * 10);
    ctx.stroke();
    // Grip + pommel.
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx - Math.cos(angle) * 10, hy - Math.sin(angle) * 10);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(hx - Math.cos(angle) * 12, hy - Math.sin(angle) * 12, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawProjectiles(projectiles) {
    // A sword wave: a crescent of energy in the owner's colour, flying point-first.
    for (const p of projectiles) {
      const dir = Math.sign(p.vx) || 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(dir, 1);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 36);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.4, p.owner.glow);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.fill();
      // Crescent blade.
      ctx.fillStyle = p.owner.color;
      ctx.beginPath();
      ctx.arc(0, 0, 20, -1.1, 1.1);
      ctx.arc(8, 0, 16, 1.1, -1.1, true);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(2, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSparks(sparks) {
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.max);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(x - 2, y - 2, w + 4, h + 4, 6);
    ctx.fill();
    ctx.fillStyle = '#3a0d0d';
    ctx.fillRect(x, y, w, h);
    const fw = Math.max(0, Math.min(1, frac)) * w;
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, color);
    grad.addColorStop(1, '#ffd166');
    ctx.fillStyle = grad;
    if (flip) ctx.fillRect(x + w - fw, y, fw, h);
    else ctx.fillRect(x, y, fw, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    rr(x, y, w, h, 4);
    ctx.stroke();
  }

  function drawHUD(s, t) {
    const p1 = s.p1;
    const p2 = s.p2;
    // Top panel.
    ctx.fillStyle = 'rgba(10,10,18,0.72)';
    ctx.fillRect(0, 0, W, 108);
    // Names.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `900 26px ${FONT}`;
    ctx.fillStyle = p1.color;
    ctx.fillText(p1.name, 28, 36);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT_BODY}`;
    ctx.fillText(p1.title, 28, 56);
    ctx.textAlign = 'right';
    ctx.font = `900 26px ${FONT}`;
    ctx.fillStyle = p2.color;
    ctx.fillText(p2.name, W - 28, 36);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 13px ${FONT_BODY}`;
    ctx.fillText(p2.title, W - 28, 56);
    // Health bars with big numbers.
    bar(28, 62, 520, 22, p1.health / FIGHTER.maxHealth, p1.color, false);
    bar(W - 28 - 520, 62, 520, 22, p2.health / FIGHTER.maxHealth, p2.color, true);
    ctx.font = `900 22px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(String(Math.ceil(p1.health)), 36, 80);
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.ceil(p2.health)), W - 36, 80);
    // Round pips.
    for (let i = 0; i < ROUNDS_TO_WIN; i++) {
      ctx.fillStyle = i < p1.rounds ? PALETTE.gold : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(190 + i * 26, 100, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < p2.rounds ? PALETTE.gold : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(W - 190 - i * 26, 100, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Timer: the biggest number on the screen.
    ctx.textAlign = 'center';
    ctx.font = `900 64px ${FONT}`;
    ctx.fillStyle = s.timer <= 10 ? '#ff5252' : '#fff';
    ctx.fillText(String(Math.ceil(s.timer)), W / 2, 74);
    ctx.font = `700 12px ${FONT_BODY}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`ROUND ${s.round}  ·  FIRST TO ${ROUNDS_TO_WIN}`, W / 2, 98);
    // Meter bars.
    ctx.textAlign = 'left';
    ctx.font = `700 11px ${FONT_BODY}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('METER', 28, 122);
    bar(28, 128, 300, 10, p1.meter / FIGHTER.maxMeter, p1.glow, false);
    ctx.textAlign = 'right';
    ctx.fillText('METER', W - 28, 122);
    bar(W - 28 - 300, 128, 300, 10, p2.meter / FIGHTER.maxMeter, p2.glow, true);
    ctx.font = `700 11px ${FONT_BODY}`;
    ctx.fillStyle = p1.meter >= 50 ? PALETTE.gold : PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.fillText(p1.meter >= 50 ? 'SPECIAL READY — H' : `${Math.floor(p1.meter)}`, 336, 138);
    ctx.fillStyle = p2.meter >= 50 ? PALETTE.gold : PALETTE.muted;
    ctx.textAlign = 'right';
    ctx.fillText(p2.meter >= 50 ? 'SPECIAL READY — ;' : `${Math.floor(p2.meter)}`, W - 336, 138);
    // Controls strip.
    ctx.textAlign = 'center';
    ctx.font = `600 12px ${FONT_BODY}`;
    ctx.fillStyle = 'rgba(244,241,234,0.6)';
    ctx.fillText('P1  A/D move · W jump · S shield · F slash · G heavy slash · H sword wave      |      P2  ←/→ move · ↑ jump · ↓ shield · K slash · L heavy slash · ; sword wave', W / 2, H - 14);
  }

  function drawBanner(text, sub, color) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,8,14,0.55)';
    ctx.fillRect(0, 240, W, 150);
    ctx.font = `900 84px ${FONT}`;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 26;
    ctx.fillText(text, W / 2, 330);
    ctx.shadowBlur = 0;
    if (sub) {
      ctx.font = `700 22px ${FONT_BODY}`;
      ctx.fillStyle = '#fff';
      ctx.fillText(sub, W / 2, 368);
    }
  }

  function drawTitle() {
    ctx.textAlign = 'center';
    ctx.font = `900 96px ${FONT}`;
    const grad = ctx.createLinearGradient(0, 180, 0, 300);
    grad.addColorStop(0, '#ffb84d');
    grad.addColorStop(0.5, '#e5383b');
    grad.addColorStop(1, '#7a1f2b');
    ctx.fillStyle = grad;
    ctx.shadowColor = '#e5383b';
    ctx.shadowBlur = 34;
    ctx.fillText('EMBER CLASH', W / 2, 268);
    ctx.shadowBlur = 0;
    ctx.font = `700 24px ${FONT_BODY}`;
    ctx.fillStyle = '#fff';
    ctx.fillText('TWO KNIGHTS. ONE ARENA. BEST OF THREE.', W / 2, 312);
    // Fighter cards.
    const cards = [
      { name: 'KAEL', title: 'THE EMBER KNIGHT', color: '#e5383b', x: W / 2 - 320, keys: 'A/D · W · S · F · G · H' },
      { name: 'NYX', title: 'THE STORM KNIGHT', color: '#2f80ed', x: W / 2 + 40, keys: '←/→ · ↑ · ↓ · K · L · ;' },
    ];
    for (const c of cards) {
      ctx.fillStyle = 'rgba(12,12,20,0.78)';
      rr(c.x, 350, 280, 150, 14);
      ctx.fill();
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 3;
      rr(c.x, 350, 280, 150, 14);
      ctx.stroke();
      ctx.font = `900 40px ${FONT}`;
      ctx.fillStyle = c.color;
      ctx.fillText(c.name, c.x + 140, 406);
      ctx.font = `600 14px ${FONT_BODY}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(c.title, c.x + 140, 432);
      ctx.fillStyle = '#fff';
      ctx.font = `600 14px ${FONT_BODY}`;
      ctx.fillText(c.keys, c.x + 140, 466);
    }
    ctx.font = `700 20px ${FONT_BODY}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('PRESS SPACE OR CLICK TO FIGHT', W / 2, 556);
    ctx.font = `600 13px ${FONT_BODY}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Slash 6 dmg · Heavy slash 10 dmg · Sword wave 14 dmg (50 meter) · Shield cuts any hit to 1', W / 2, 586);
  }

  function drawOver(s) {
    const w = s.matchWinner;
    ctx.fillStyle = 'rgba(8,8,14,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = `900 88px ${FONT}`;
    ctx.fillStyle = w.color;
    ctx.shadowColor = w.color;
    ctx.shadowBlur = 30;
    ctx.fillText(`${w.name} WINS`, W / 2, 320);
    ctx.shadowBlur = 0;
    ctx.font = `700 24px ${FONT_BODY}`;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${w.rounds} — ${w === s.p1 ? s.p2.rounds : s.p1.rounds}  ·  ${w.title}`, W / 2, 364);
    ctx.font = `700 20px ${FONT_BODY}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('PRESS SPACE TO REMATCH', W / 2, 420);
  }

  function draw(s, screen, t) {
    canvas.width = W;
    canvas.height = H;
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    if (screen === SCREEN_TITLE) {
      // Two fighters facing off, clear of the title cards.
      const ghost1 = { ...s.p1, x: 200, y: GROUND, state: 'idle', stateT: 0, walkCycle: 0, facing: 1, blocking: false, ko: false };
      const ghost2 = { ...s.p2, x: 1080, y: GROUND, state: 'idle', stateT: 0, walkCycle: 0, facing: -1, blocking: false, ko: false };
      drawFighter(ghost1, t);
      drawFighter(ghost2, t);
      ctx.fillStyle = 'rgba(8,8,14,0.45)';
      ctx.fillRect(0, 0, W, H);
      drawTitle();
      return;
    }
    drawFighter(s.p1, t);
    drawFighter(s.p2, t);
    drawProjectiles(s.projectiles);
    drawSparks(s.sparks);
    drawHUD(s, t);
    if (s.introT > 0 && s.phase === 'fight') {
      drawBanner(s.roundMsg || `ROUND ${s.round}`, 'FIGHT!', '#fff');
    } else if (s.phase === 'roundEnd') {
      drawBanner(s.roundMsg, s.winner ? `${s.winner.name} leads ${s.winner.rounds} — ${s.winner === s.p1 ? s.p2.rounds : s.p1.rounds}` : '', '#ffd166');
    } else if (s.phase === 'matchEnd') {
      drawBanner(s.roundMsg, 'PRESS SPACE TO REMATCH', s.matchWinner.color);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,8,14,0.65)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.font = `900 72px ${FONT}`;
      ctx.fillStyle = '#fff';
      ctx.fillText('PAUSED', W / 2, 360);
      ctx.font = `600 18px ${FONT_BODY}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('P or Esc to resume', W / 2, 400);
    }
    if (screen === SCREEN_OVER && s.matchWinner) drawOver(s);
  }

  return { draw };
}
