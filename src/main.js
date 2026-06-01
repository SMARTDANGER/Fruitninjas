import * as THREE from "three";
import {
  FRUIT_TYPES,
  createWholeFruit,
  createFruitHalves,
  createBomb,
} from "./fruits.js";
import { JuiceSystem } from "./particles.js";
import { BladeManager } from "./blades.js";
import { Sfx } from "./audio.js";

// ---------------------------------------------------------------------------
// Renderer / scene / camera
// ---------------------------------------------------------------------------
const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = makeSkyTexture();
scene.fog = new THREE.Fog(0x0b1d3a, 18, 40);

const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 0, 14);
camera.lookAt(0, 0, 0);

// ---------------------------------------------------------------------------
// Lighting
// ---------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight(0xbcd4ff, 0x24304a, 0.95));
const key = new THREE.DirectionalLight(0xffffff, 1.5);
key.position.set(-5, 9, 8);
scene.add(key);
const rim = new THREE.DirectionalLight(0x88aaff, 0.6);
rim.position.set(6, -3, 4);
scene.add(rim);

// decorative background bokeh
addBokeh(scene);

// ---------------------------------------------------------------------------
// Systems
// ---------------------------------------------------------------------------
const juice = new JuiceSystem(scene);
const blades = new BladeManager(makeBladeCanvas());
const sfx = new Sfx();

// ---------------------------------------------------------------------------
// Play-field bounds (world units at z = 0)
// ---------------------------------------------------------------------------
let bounds = computeBounds();
window.addEventListener("resize", onResize);

function computeBounds() {
  const dist = camera.position.z;
  const h = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
  const w = h * camera.aspect;
  return { halfH: h / 2, halfW: w / 2 };
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  bounds = computeBounds();
}

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------
const GRAVITY = -15;
const state = {
  running: false,
  score: 0,
  best: Number(localStorage.getItem("fruitslash_best") || 0),
  lives: 3,
  time: 0,
  spawnTimer: 0,
  spawnInterval: 1.2,
  combo: 0,
  lastSliceAt: -1,
  shake: 0,
};

const entities = []; // launched fruits & bombs
const debris = []; // sliced halves & misc that just fall

// HUD elements
const el = {
  hud: document.getElementById("hud"),
  score: document.getElementById("score"),
  best: document.getElementById("best"),
  combo: document.getElementById("combo"),
  lives: document.getElementById("lives"),
  start: document.getElementById("start"),
  gameover: document.getElementById("gameover"),
  finalScore: document.getElementById("finalScore"),
  finalBest: document.getElementById("finalBest"),
};

document.getElementById("play").addEventListener("click", startGame);
document.getElementById("again").addEventListener("click", startGame);

el.best.textContent = `BEST ${state.best}`;

// ---------------------------------------------------------------------------
// Spawning
// ---------------------------------------------------------------------------
function spawnWave() {
  const difficulty = Math.min(state.time / 60, 1); // ramps over first minute
  const maxCount = 1 + Math.floor(Math.random() * (2 + difficulty * 2));
  for (let i = 0; i < maxCount; i++) {
    const bombChance = 0.06 + difficulty * 0.12;
    if (Math.random() < bombChance && state.time > 4) {
      spawnOne(true);
    } else {
      spawnOne(false);
    }
  }
}

function spawnOne(isBomb) {
  const x = (Math.random() * 2 - 1) * bounds.halfW * 0.8;
  const y = -bounds.halfH - 1.5;

  let group, type;
  if (isBomb) {
    group = createBomb();
  } else {
    type = FRUIT_TYPES[(Math.random() * FRUIT_TYPES.length) | 0];
    group = createWholeFruit(type);
  }
  group.position.set(x, y, (Math.random() - 0.5) * 2);

  // Launch up; aim apex near the top of the field, drift toward centre.
  const apex = bounds.halfH * (0.55 + Math.random() * 0.35);
  const vy = Math.sqrt(2 * -GRAVITY * (apex + bounds.halfH));
  const vx = (-x / bounds.halfW) * (1.5 + Math.random() * 2.5) + (Math.random() - 0.5);

  scene.add(group);
  entities.push({
    group,
    type,
    isBomb,
    vel: new THREE.Vector3(vx, vy, 0),
    angVel: new THREE.Vector3(
      (Math.random() - 0.5) * 3,
      (Math.random() - 0.5) * 3,
      (Math.random() - 0.5) * 3
    ),
    sliced: false,
    radius: isBomb ? 0.8 : type.radius,
  });
  sfx.whoosh();
}

// ---------------------------------------------------------------------------
// Slicing
// ---------------------------------------------------------------------------
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

function worldToScreen(pos) {
  _v.copy(pos).project(camera);
  return {
    x: (_v.x * 0.5 + 0.5) * window.innerWidth,
    y: (-_v.y * 0.5 + 0.5) * window.innerHeight,
  };
}

function screenRadius(pos, radius) {
  const c = worldToScreen(pos);
  _v2.copy(pos);
  _v2.x += radius;
  const e = worldToScreen(_v2);
  return Math.hypot(e.x - c.x, e.y - c.y);
}

function pointSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function handleSlicing() {
  const segments = blades.consumeSegments();
  if (segments.length === 0) return;

  for (const ent of entities) {
    if (ent.sliced) continue;
    const c = worldToScreen(ent.group.position);
    const r = screenRadius(ent.group.position, ent.radius) * 1.15;
    for (const s of segments) {
      const d = pointSegDist(c.x, c.y, s.x1, s.y1, s.x2, s.y2);
      if (d <= r) {
        sliceEntity(ent, s);
        break;
      }
    }
  }
}

function sliceEntity(ent, seg) {
  ent.sliced = true;

  if (ent.isBomb) {
    detonate(ent);
    return;
  }

  // Blade angle in world space (screen Y is inverted).
  const angle = Math.atan2(-(seg.y2 - seg.y1), seg.x2 - seg.x1);

  // Juice burst.
  juice.burst(ent.group.position, ent.type.juice, 22, 1.1);
  juice.burst(ent.group.position, 0xffffff, 6, 0.7);

  // Spawn two halves flying apart perpendicular to the cut.
  const halves = createFruitHalves(ent.type);
  const nx = Math.cos(angle + Math.PI / 2);
  const ny = Math.sin(angle + Math.PI / 2);
  halves.forEach((half, i) => {
    const dir = i === 0 ? 1 : -1;
    half.position.copy(ent.group.position);
    half.rotation.z = angle - Math.PI / 2 + (i === 0 ? 0 : Math.PI);
    scene.add(half);
    debris.push({
      group: half,
      vel: new THREE.Vector3(
        ent.vel.x + nx * dir * 2.6,
        ent.vel.y * 0.6 + 1.5,
        ny * dir * 1.5 + (Math.random() - 0.5)
      ),
      angVel: new THREE.Vector3(
        (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 4,
        dir * 3
      ),
      life: 2.2,
    });
  });

  scene.remove(ent.group);
  disposeGroup(ent.group);

  // Scoring + combo.
  const now = state.time;
  if (now - state.lastSliceAt < 0.45) {
    state.combo++;
  } else {
    state.combo = 1;
  }
  state.lastSliceAt = now;

  const comboBonus = state.combo > 1 ? state.combo : 0;
  addScore(ent.type.points + comboBonus);

  if (state.combo > 1) showCombo(state.combo);
  sfx.slice(state.combo);
  if (state.combo > 2) sfx.combo(state.combo);

  popText(ent.group.position, `+${ent.type.points + comboBonus}`);
}

function detonate(ent) {
  sfx.bomb();
  juice.burst(ent.group.position, 0xff5a2c, 40, 2.2);
  juice.burst(ent.group.position, 0xffd24d, 24, 2.0);
  juice.burst(ent.group.position, 0x333333, 16, 1.4);
  state.shake = 1;
  flashScreen();
  scene.remove(ent.group);
  disposeGroup(ent.group);
  endGame();
}

// ---------------------------------------------------------------------------
// Scoring / lives / HUD
// ---------------------------------------------------------------------------
function addScore(n) {
  state.score += n;
  el.score.textContent = state.score;
  el.score.animate(
    [{ transform: "scale(1.25)" }, { transform: "scale(1)" }],
    { duration: 180, easing: "ease-out" }
  );
}

let comboTimer = null;
function showCombo(n) {
  el.combo.textContent = `${n} COMBO!`;
  el.combo.classList.add("show");
  clearTimeout(comboTimer);
  comboTimer = setTimeout(() => el.combo.classList.remove("show"), 700);
}

function loseLife() {
  if (!state.running) return;
  state.lives--;
  renderLives();
  if (state.lives <= 0) endGame();
}

function renderLives() {
  el.lives.innerHTML = "";
  for (let i = 0; i < 3; i++) {
    const s = document.createElement("span");
    s.className = "life" + (i >= state.lives ? " lost" : "");
    s.textContent = "❤️";
    el.lives.appendChild(s);
  }
}

// Floating "+N" world-anchored text using a sprite.
function popText(pos, text) {
  const cnv = document.createElement("canvas");
  cnv.width = 128;
  cnv.height = 64;
  const c = cnv.getContext("2d");
  c.font = "bold 44px Trebuchet MS, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#ffd23d";
  c.strokeStyle = "rgba(0,0,0,0.4)";
  c.lineWidth = 6;
  c.strokeText(text, 64, 32);
  c.fillText(text, 64, 32);
  const tex = new THREE.CanvasTexture(cnv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  );
  sprite.position.copy(pos);
  sprite.scale.set(2, 1, 1);
  scene.add(sprite);
  debris.push({ group: sprite, vel: new THREE.Vector3(0, 2.5, 0), angVel: new THREE.Vector3(), life: 0.9, isText: true });
}

// ---------------------------------------------------------------------------
// Screen flash for bomb hits
// ---------------------------------------------------------------------------
function flashScreen() {
  const f = document.createElement("div");
  f.style.cssText =
    "position:fixed;inset:0;background:#fff;z-index:25;pointer-events:none;opacity:0.9;";
  document.body.appendChild(f);
  f.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 320 }).onfinish = () =>
    f.remove();
}

// ---------------------------------------------------------------------------
// Game flow
// ---------------------------------------------------------------------------
function startGame() {
  sfx.resume();
  // clear any leftovers
  [...entities, ...debris].forEach((e) => {
    scene.remove(e.group);
    disposeGroup(e.group);
  });
  entities.length = 0;
  debris.length = 0;

  state.running = true;
  state.score = 0;
  state.lives = 3;
  state.time = 0;
  state.spawnTimer = 0;
  state.spawnInterval = 1.2;
  state.combo = 0;
  state.lastSliceAt = -1;

  el.score.textContent = "0";
  el.best.textContent = `BEST ${state.best}`;
  renderLives();

  el.start.classList.add("hidden");
  el.gameover.classList.add("hidden");
  el.hud.classList.remove("hidden");
  blades.enabled = true;
}

function endGame() {
  if (!state.running) return;
  state.running = false;
  blades.enabled = false;

  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem("fruitslash_best", String(state.best));
  }
  el.finalScore.textContent = state.score;
  el.finalBest.textContent = `BEST ${state.best}`;
  setTimeout(() => {
    el.hud.classList.add("hidden");
    el.gameover.classList.remove("hidden");
  }, 600);
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);

  if (state.running) {
    state.time += dt;
    state.spawnTimer -= dt;
    state.spawnInterval = Math.max(0.55, 1.2 - state.time / 80);
    if (state.spawnTimer <= 0) {
      spawnWave();
      state.spawnTimer = state.spawnInterval + Math.random() * 0.4;
    }
    handleSlicing();
  }

  // update launched entities
  for (let i = entities.length - 1; i >= 0; i--) {
    const e = entities[i];
    e.vel.y += GRAVITY * dt;
    e.group.position.addScaledVector(e.vel, dt);
    e.group.rotation.x += e.angVel.x * dt;
    e.group.rotation.y += e.angVel.y * dt;
    e.group.rotation.z += e.angVel.z * dt;

    if (e.isBomb && e.group.userData.light) {
      const f = 0.6 + Math.sin(state.time * 18) * 0.4;
      e.group.userData.light.intensity = f * 1.6;
      e.group.userData.spark.scale.setScalar(0.8 + Math.random() * 0.6);
    }

    // off the bottom of the screen
    if (e.group.position.y < -bounds.halfH - 2 && e.vel.y < 0) {
      if (!e.isBomb && !e.sliced && state.running) loseLife();
      scene.remove(e.group);
      disposeGroup(e.group);
      entities.splice(i, 1);
    }
  }

  // update debris (halves, popups)
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i];
    if (!d.isText) d.vel.y += GRAVITY * dt;
    d.group.position.addScaledVector(d.vel, dt);
    if (d.angVel) {
      d.group.rotation.x += d.angVel.x * dt;
      d.group.rotation.y += d.angVel.y * dt;
      d.group.rotation.z += d.angVel.z * dt;
    }
    d.life -= dt;
    if (d.isText && d.group.material) {
      d.group.material.opacity = Math.max(d.life / 0.9, 0);
      d.group.scale.x = 2 + (0.9 - d.life);
    }
    if (d.life <= 0 || d.group.position.y < -bounds.halfH - 4) {
      scene.remove(d.group);
      disposeGroup(d.group);
      debris.splice(i, 1);
    }
  }

  juice.update(dt);
  blades.render();

  // screen shake
  if (state.shake > 0) {
    state.shake = Math.max(0, state.shake - dt * 3);
    camera.position.x = (Math.random() - 0.5) * state.shake * 0.8;
    camera.position.y = (Math.random() - 0.5) * state.shake * 0.8;
  } else {
    camera.position.x = 0;
    camera.position.y = 0;
  }
  camera.lookAt(0, 0, 0);

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function disposeGroup(obj) {
  obj.traverse?.((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
    }
  });
  if (obj.material) {
    if (obj.material.map) obj.material.map.dispose();
    obj.material.dispose();
  }
}

function makeSkyTexture() {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#102a52");
  g.addColorStop(0.45, "#0b1d3a");
  g.addColorStop(1, "#1a2c1a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBokeh(scene) {
  const geo = new THREE.BufferGeometry();
  const n = 90;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 40;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 30;
    pos[i * 3 + 2] = -8 - Math.random() * 18;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0x6fa8ff,
    size: 0.6,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(geo, mat));
}

function makeBladeCanvas() {
  const c = document.createElement("canvas");
  c.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;z-index:5;pointer-events:auto;touch-action:none;";
  document.body.appendChild(c);
  return c;
}
