// The painter, now in true 3D: a night castle arena rendered with Three.js
// (WebGL, vendored — no network), two knights built from primitives, real
// lights and shadows, and a 2D HUD overlay for the bars, timer and text.
// The game logic is untouched — only the rendering went 3D. Knights are
// still drawn from primitives (no assets), with a distinct silhouette per
// knight and a visible pose per move, so a still frame shows who is doing
// what. Health bars carry big numbers; the timer is the biggest number on
// the screen.
//
// 2D -> 3D mapping: the playfield is 1280x720 with the ground at y=600.
// In 3D, x is centred on 0, y is height above the ground (up positive),
// and z is depth (0 at the fighters, negative behind them).

import * as THREE from '../vendor/three.module.min.js';
import { FIELD, FIGHTER, PALETTE, FONT, FONT_BODY, ROUND_SECONDS, ROUNDS_TO_WIN } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const W = FIELD.width;
const H = FIELD.height;
const GROUND = FIELD.groundY;

/** 2D playfield x -> 3D x (arena centre is 0). */
const toX = (x) => x - W / 2;
/** 2D playfield y (down positive, ground at 600) -> 3D height (up positive, ground at 0). */
const toY = (y) => GROUND - y;

/** A stone-tile texture for the ground, painted on a canvas (no assets). */
function stoneTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3a2c50';
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = 3;
  for (let y = 0; y <= 256; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y);
    g.stroke();
  }
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? 64 : 0;
    for (let x = off; x <= 512; x += 128) {
      g.beginPath();
      g.moveTo(x, row * 64);
      g.lineTo(x, row * 64 + 64);
      g.stroke();
    }
  }
  g.fillStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 512, Math.random() * 256, 30 + Math.random() * 60, 3);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

/** Build one knight from primitives. Returns { group, parts, mats }.
 * Local space: origin at the feet, the knight faces +x, up is +y.
 * `f` carries the fighter's colours. */
function buildKnight(f) {
  const steel = new THREE.MeshStandardMaterial({ color: 0xd8dce6, metalness: 0.65, roughness: 0.4 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x9aa0b4, metalness: 0.65, roughness: 0.5 });
  const mainMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(f.color), metalness: 0.3, roughness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(f.dark), metalness: 0.3, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.9, roughness: 0.3 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xeef1f6, metalness: 0.95, roughness: 0.15 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x4a3220, metalness: 0.1, roughness: 0.9 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.4, roughness: 0.6 });
  const mats = { steel, steelDark, mainMat, darkMat, goldMat, bladeMat, gripMat, visorMat };

  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  const add = (mesh, parent = body) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Greaves (armoured legs) + sabatons (boots). Each leg is its own pivot
  // at the hip so walking can swing them.
  const legL = new THREE.Group();
  legL.position.set(-9, 62, 0);
  const legR = new THREE.Group();
  legR.position.set(9, 62, 0);
  body.add(legL, legR);
  for (const leg of [legL, legR]) {
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(7, 8, 58, 10), steelDark);
    shin.position.y = -29;
    add(shin, leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(15, 8, 22), steel);
    boot.position.set(3, -58, 3);
    add(boot, leg);
  }

  // Breastplate: a steel box, with a tabard in the knight's colour down the
  // front face so the two knights stay distinct.
  const chest = new THREE.Mesh(new THREE.BoxGeometry(44, 52, 26), steel);
  chest.position.set(0, 88, 0);
  add(chest);
  const tabard = new THREE.Mesh(new THREE.BoxGeometry(4, 46, 20), mainMat);
  tabard.position.set(21, 84, 0);
  add(tabard);
  // Belt.
  const belt = new THREE.Mesh(new THREE.BoxGeometry(46, 8, 28), darkMat);
  belt.position.set(0, 62, 0);
  add(belt);
  // Gorget (steel collar).
  const gorget = new THREE.Mesh(new THREE.CylinderGeometry(13, 16, 8, 12), steelDark);
  gorget.position.set(0, 112, 0);
  add(gorget);

  // Pauldrons (shoulder plates).
  for (const px of [-19, 19]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(12, 14, 10), steel);
    p.position.set(px, 110, 0);
    p.scale.set(1, 0.85, 1);
    add(p);
  }

  // Helm: a steel dome, a visor slit, a plume in the knight's colour.
  const helm = new THREE.Mesh(new THREE.SphereGeometry(17, 18, 14), steel);
  helm.position.set(2, 134, 0);
  helm.scale.set(1, 1.05, 0.95);
  add(helm);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 30), visorMat);
  visor.position.set(16, 132, 0);
  add(visor);
  const plume = new THREE.Mesh(new THREE.ConeGeometry(5, 20, 8), mainMat);
  plume.position.set(-2, 156, 0);
  plume.rotation.z = 0.5;
  add(plume);

  // Sword arm: a pivot at the right shoulder. The arm hangs down-forward;
  // the sword is in the hand, pointing forward when the pivot is at rest.
  const armR = new THREE.Group();
  armR.position.set(19, 106, 0);
  body.add(armR);
  const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(6, 5, 26, 8), steelDark);
  upperArm.position.set(6, -10, 0);
  upperArm.rotation.z = -0.5;
  add(upperArm, armR);
  const sword = new THREE.Group();
  sword.position.set(14, -20, 0);
  armR.add(sword);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(72, 7, 2.5), bladeMat);
  blade.position.set(40, 0, 0);
  blade.castShadow = true;
  sword.add(blade);
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(60, 1.5, 2.4), steelDark);
  fuller.position.set(38, 0, 0);
  sword.add(fuller);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(4, 22, 4), goldMat);
  guard.position.set(4, 0, 0);
  guard.castShadow = true;
  sword.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 12, 8), gripMat);
  grip.position.set(-4, 0, 0);
  grip.rotation.z = Math.PI / 2;
  sword.add(grip);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(4, 10, 8), mainMat);
  pommel.position.set(-11, 0, 0);
  sword.add(pommel);

  // Shield arm: a pivot at the left shoulder holding a round shield.
  const armL = new THREE.Group();
  armL.position.set(-19, 106, 0);
  body.add(armL);
  const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(6, 5, 22, 8), steelDark);
  foreArm.position.set(-8, -8, 0);
  foreArm.rotation.z = 0.6;
  add(foreArm, armL);
  const shield = new THREE.Group();
  shield.position.set(-20, -14, 0);
  armL.add(shield);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 5, 24), steel);
  disc.rotation.x = Math.PI / 2;
  disc.castShadow = true;
  shield.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(24, 2.5, 8, 24), steelDark);
  shield.add(rim);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 10), mainMat);
  boss.position.set(0, 0, 4);
  boss.scale.set(1, 1, 0.6);
  shield.add(boss);

  return { group: g, body, legL, legR, armR, armL, sword, mats, fighter: f };
}

/** Pose a knight from its world state. `t` is the screen time (idle bob). */
function poseKnight(k, f, t) {
  const flash = f.state === 'hit' && Math.floor(f.stateT * 20) % 2 === 0;
  const white = new THREE.Color(0xffffff);
  for (const m of Object.values(k.mats)) {
    if (!m.userData.base) m.userData.base = m.color.clone();
    m.color.copy(flash ? white : m.userData.base);
  }

  const bob = f.state === 'idle' ? Math.sin(t * 3 + f.x) * 2 : 0;
  k.group.position.set(toX(f.x), toY(f.y) + bob * 0.5, 0);
  k.group.scale.x = f.facing;
  k.body.rotation.z = 0;
  k.body.position.y = 0;

  // Legs: walk swings them, jump tucks them.
  if (f.state === 'walk') {
    const s = Math.sin(f.walkCycle);
    k.legL.rotation.z = s * 0.5;
    k.legR.rotation.z = -s * 0.5;
  } else if (f.state === 'jump') {
    k.legL.rotation.z = 0.7;
    k.legR.rotation.z = 0.4;
  } else {
    k.legL.rotation.z = 0;
    k.legR.rotation.z = 0;
  }

  // Sword arm + shield arm per move.
  const armR = k.armR;
  const armL = k.armL;
  if (f.state === 'punch') {
    // Quick slash: the blade drives forward, level.
    armR.rotation.z = -0.15;
    armL.rotation.z = 0.2;
  } else if (f.state === 'kick') {
    // Heavy slash: the blade sweeps overhead — it starts high and falls.
    const p = Math.min(1, f.stateT / 0.45);
    armR.rotation.z = 2.1 - p * 2.2;
    armL.rotation.z = 0.3;
  } else if (f.state === 'special') {
    // Sword wave: the blade is raised, charging.
    armR.rotation.z = 1.35;
    armL.rotation.z = 0.3;
  } else if (f.state === 'block' || f.blocking) {
    // Guard: the shield comes to the front, the sword across the body.
    armR.rotation.z = -0.5;
    armL.rotation.z = -0.9;
  } else if (f.state === 'hit') {
    armR.rotation.z = -1.2;
    armL.rotation.z = 0.6;
  } else {
    // At rest: the sword hangs down and forward.
    armR.rotation.z = -0.75;
    armL.rotation.z = 0;
  }

  if (f.state === 'ko') {
    // Fallen knight: the body lies flat on the ground.
    k.body.rotation.z = -Math.PI / 2 + 0.08;
    k.body.position.y = 14;
    k.body.position.x = -10;
    armR.rotation.z = -0.4;
    armL.rotation.z = 0.2;
  }
}

export function createRenderer(canvas) {
  // --- WebGL: the 3D arena ---------------------------------------------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1033);
  scene.fog = new THREE.Fog(0x1a1033, 1500, 3500);

  const camera = new THREE.PerspectiveCamera(45, W / H, 1, 3000);
  camera.position.set(0, 170, 850);
  camera.lookAt(0, 115, 0);

  // Lights: a strong ambient + hemisphere so nothing is ever black, bright
  // moonlight from above-left (casts the shadows), and warm torch points.
  scene.add(new THREE.AmbientLight(0x707090, 1.8));
  scene.add(new THREE.HemisphereLight(0x9a9ab8, 0x3a2a4a, 1.0));
  const moonLight = new THREE.DirectionalLight(0xbfc8ff, 2.8);
  moonLight.position.set(250, 520, 320);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  moonLight.shadow.camera.left = -700;
  moonLight.shadow.camera.right = 700;
  moonLight.shadow.camera.top = 500;
  moonLight.shadow.camera.bottom = -100;
  moonLight.shadow.camera.far = 2000;
  moonLight.shadow.bias = -0.0005;
  scene.add(moonLight);

  // Arena: stone ground, a back wall, five pillars, two torches, the moon,
  // and stars.
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(1500, 24, 500),
    new THREE.MeshStandardMaterial({ map: stoneTexture(), roughness: 0.95, metalness: 0 }),
  );
  ground.position.set(0, -12, -80);
  ground.receiveShadow = true;
  scene.add(ground);

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(1600, 700, 20),
    new THREE.MeshStandardMaterial({ color: 0x140e22, roughness: 1 }),
  );
  wall.position.set(0, 300, -180);
  scene.add(wall);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2e2148, roughness: 0.9 });
  for (const px of [-520, -340, 60, 260, 520]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(24, 28, 320, 12), pillarMat);
    pillar.position.set(px, 160, -140);
    pillar.receiveShadow = true;
    scene.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(64, 18, 64), pillarMat);
    cap.position.set(px, 326, -140);
    scene.add(cap);
  }

  const flameMat = new THREE.MeshStandardMaterial({ color: 0xffb84d, emissive: 0xff8c1a, emissiveIntensity: 2.5 });
  for (const tx of [-460, 460]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 80, 8), new THREE.MeshStandardMaterial({ color: 0x3a2c50, roughness: 0.9 }));
    pole.position.set(tx, 40, -100);
    scene.add(pole);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(14, 36, 8), flameMat);
    flame.position.set(tx, 96, -100);
    scene.add(flame);
    const light = new THREE.PointLight(0xff9a3c, 1800, 600, 1.8);
    light.position.set(tx, 100, -60);
    scene.add(light);
  }

  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(52, 32),
    new THREE.MeshBasicMaterial({ color: 0xf4ead0, fog: false }),
  );
  moon.position.set(-380, 430, -120);
  scene.add(moon);
  const moonShade = new THREE.Mesh(
    new THREE.CircleGeometry(46, 32),
    new THREE.MeshBasicMaterial({ color: 0x1a1033, fog: false }),
  );
  moonShade.position.set(-398, 440, -118);
  scene.add(moonShade);

  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(150 * 3);
  for (let i = 0; i < 150; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 1400;
    starPos[i * 3 + 1] = 260 + Math.random() * 340;
    starPos[i * 3 + 2] = -100 - Math.random() * 60;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false })));

  // The two knights.
  const knights = new Map();
  const knight1 = buildKnight({ color: '#e5383b', dark: '#8f1d22' });
  const knight2 = buildKnight({ color: '#2f80ed', dark: '#17457f' });
  scene.add(knight1.group, knight2.group);
  knights.set('p1', knight1);
  knights.set('p2', knight2);

  // Sword waves: a crescent of energy. One mesh per live projectile,
  // pooled so the scene graph never grows.
  const waveGeo = new THREE.TorusGeometry(22, 7, 10, 24, Math.PI * 1.1);
  const waves = [];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
    const m = new THREE.Mesh(waveGeo, mat);
    m.visible = false;
    scene.add(m);
    waves.push(m);
  }
  const waveLight = new THREE.PointLight(0xffffff, 0, 260, 1.6);
  scene.add(waveLight);

  // Heavy-slash arcs: a bright white sweep that follows the blade while a
  // knight is mid heavy-slash. One per fighter, pooled.
  const arcGeo = new THREE.TorusGeometry(78, 4, 8, 32, Math.PI * 0.7);
  const arcs = [];
  for (let i = 0; i < 2; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
    const m = new THREE.Mesh(arcGeo, mat);
    m.visible = false;
    scene.add(m);
    arcs.push(m);
  }

  // Sparks: small glowing spheres, pooled.
  const sparkGeo = new THREE.SphereGeometry(1, 8, 6);
  const sparks = [];
  for (let i = 0; i < 80; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
    const m = new THREE.Mesh(sparkGeo, mat);
    m.visible = false;
    scene.add(m);
    sparks.push(m);
  }

  // --- 2D overlay: the HUD, banners and title ---------------------------
  const hud = document.createElement('canvas');
  hud.width = W;
  hud.height = H;
  hud.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;';
  document.body.appendChild(hud);
  const ctx = hud.getContext('2d');

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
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
    ctx.lineWidth = 1.5;
    rr(x, y, w, h, 4);
    ctx.stroke();
  }

  function drawHUD(s) {
    const p1 = s.p1;
    const p2 = s.p2;
    ctx.textAlign = 'left';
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
    // --- 3D scene -------------------------------------------------------
    if (screen === SCREEN_TITLE) {
      const ghost1 = { ...s.p1, x: 200, y: GROUND, state: 'idle', stateT: 0, walkCycle: 0, facing: 1, blocking: false, ko: false };
      const ghost2 = { ...s.p2, x: 1080, y: GROUND, state: 'idle', stateT: 0, walkCycle: 0, facing: -1, blocking: false, ko: false };
      poseKnight(knight1, ghost1, t);
      poseKnight(knight2, ghost2, t);
    } else {
      poseKnight(knight1, s.p1, t);
      poseKnight(knight2, s.p2, t);
    }
    // Sword waves.
    for (let i = 0; i < waves.length; i++) {
      const p = s.projectiles[i];
      const m = waves[i];
      if (!p) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(toX(p.x), toY(p.y), 30);
      m.rotation.z = p.vx > 0 ? -0.5 : Math.PI + 0.5;
      m.material.color.set(p.owner.color);
      waveLight.color.set(p.owner.glow);
      waveLight.position.set(toX(p.x), toY(p.y), 80);
      waveLight.intensity = 600;
    }
    if (s.projectiles.length === 0) waveLight.intensity = 0;
    // Heavy-slash arcs: one per fighter, visible only mid-swing.
    const fighters = [s.p1, s.p2];
    for (let i = 0; i < arcs.length; i++) {
      const f = fighters[i];
      const m = arcs[i];
      if (f.state !== 'kick') {
        m.visible = false;
        continue;
      }
      const p = Math.min(1, f.stateT / 0.45);
      m.visible = true;
      m.position.set(toX(f.x) + f.facing * 20, toY(f.y) + 105, 40);
      m.rotation.z = f.facing === 1 ? -0.4 - p * 1.2 : Math.PI + 0.4 + p * 1.2;
      m.material.opacity = 0.6 * (1 - p * 0.4);
    }
    // Sparks.
    for (let i = 0; i < sparks.length; i++) {
      const sp = s.sparks[i];
      const m = sparks[i];
      if (!sp) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(toX(sp.x), toY(sp.y), 20);
      const sc = Math.max(0.5, sp.size * (sp.life / sp.max));
      m.scale.setScalar(sc);
      m.material.color.set(sp.color);
      m.material.opacity = Math.max(0, sp.life / sp.max);
    }
    renderer.render(scene, camera);

    // --- 2D HUD overlay --------------------------------------------------
    ctx.clearRect(0, 0, W, H);
    if (screen === SCREEN_TITLE) {
      drawTitle();
      return;
    }
    drawHUD(s);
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
