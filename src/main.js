import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { manager, setAniso, hdri } from './scene/assets.js';
import { createWorld, BOOTH_POS, BOOTH_ROT } from './scene/world.js';
import { createBooth, BOOTH } from './scene/booth.js';
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { createScreenApp, SCREEN_W } from './screen/app.js';
import { createSnow, createGlassArrow } from './scene/fx.js';
import { startLoader } from './loader/loader.js';

const loader = startLoader(document.getElementById('ascii-root'));

// ---------- renderer ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const PR = Math.min(devicePixelRatio, 1.25);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // static scene: refresh only when the booth changes
setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

const scene = new THREE.Scene();
const HAZE = new THREE.Color(0x23252f);
scene.background = HAZE;
scene.fog = new THREE.FogExp2(HAZE, 0.02);

hdri('winter_evening').then((t) => {
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(t).texture;
  scene.environmentIntensity = 0.35;
  t.dispose(); pm.dispose();
});

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.03, 400);

// ---------- lights ----------
scene.add(new THREE.HemisphereLight(0x8a90b8, 0x3a3440, 0.85));
const moon = new THREE.DirectionalLight(0xb0bcff, 0.12);
moon.position.set(-20, 40, 10);
scene.add(moon);

// ---------- content ----------
const { ready: furnitureReady } = createWorld(scene);
const booth = createBooth();
booth.group.position.copy(BOOTH_POS);
booth.group.rotation.y = BOOTH_ROT;
scene.add(booth.group);
booth.group.updateMatrixWorld(true);
const L = (x, y, z) => booth.group.localToWorld(new THREE.Vector3(x, y, z));

// warm key light from the shop awning over the booth
const key = new THREE.SpotLight(0xffd2a0, 55, 14, Math.PI / 6, 0.7, 1.5);
key.position.copy(L(-1.6, 5.2, 3.2));
key.target.position.copy(L(0, 1.0, 0.2));
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.02;
scene.add(key, key.target);
const fill = new THREE.PointLight(0xaab8ff, 4, 7, 2);
fill.position.copy(L(1.5, 2.2, 3));
scene.add(fill);

const snow = createSnow();
scene.add(snow.points);

const arrow = createGlassArrow();
arrow.group.children.forEach((c) => c.scale.multiplyScalar(0.75));
scene.add(arrow.group);
const ARROW_SPOTS = {
  street: { pos: L(0, 3.15, 0.05) },
  front: { pos: L(booth.openingX, 1.55, 0.85) },
};
arrow.group.position.copy(ARROW_SPOTS.street.pos);
arrow.state.targetVisible = 0;

// ---------- post ----------
const target = new THREE.WebGLRenderTarget(innerWidth * PR, innerHeight * PR, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
composer.setPixelRatio(PR);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.6, 0.55, 0.85));
composer.addPass(new OutputPass());
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - .5; float v = smoothstep(.85, .25, length(d * vec2(1.1, 1.))); c.rgb *= mix(.55, 1., v); gl_FragColor = c; }`,
}));

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// ---------- camera rig: base pose (position + look target) + user look offset ----------
const rig = {
  pos: new THREE.Vector3(3.2, 1.66, 9),
  target: new THREE.Vector3(5, 2.6, -30),
  fov: 55,
  yaw: 0, pitch: 0, tYaw: 0, tPitch: 0,
  limitYaw: Infinity, limitPitch: 0.5,
  input: false, stage: 'intro',
};
const POSES = {
  front: { pos: L(0.1, 1.68, 2.75), target: L(0.05, 1.3, 0) },
};

// ---------- input: drag to look, click the arrow to move ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let down = null, last = null;
function hitsArrow(e) {
  if (!arrow.group.visible || arrow.state.targetVisible < 1) return false;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObject(arrow.hit, false).length > 0;
}
canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY }; last = { ...down };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (down && rig.input) {
    const k = 0.0035 * (rig.fov / 55);
    rig.tYaw += (e.clientX - last.x) * k;
    rig.tPitch += (e.clientY - last.y) * k;
    rig.tYaw = THREE.MathUtils.clamp(rig.tYaw, -rig.limitYaw, rig.limitYaw);
    rig.tPitch = THREE.MathUtils.clamp(rig.tPitch, -rig.limitPitch, rig.limitPitch);
    last = { x: e.clientX, y: e.clientY };
    canvas.classList.add('dragging');
  } else if (!down) {
    const h = hitsArrow(e);
    arrow.state.targetHover = h ? 1 : 0;
    canvas.style.cursor = h ? 'pointer' : '';
  }
});
canvas.addEventListener('pointerup', (e) => {
  const moved = down ? Math.hypot(e.clientX - down.x, e.clientY - down.y) : 99;
  down = null;
  canvas.classList.remove('dragging');
  if (moved < 6 && hitsArrow(e)) onArrow();
});
addEventListener('keydown', (e) => {
  if (!rig.input) return;
  if (e.key === 'ArrowLeft') rig.tYaw += 0.15;
  if (e.key === 'ArrowRight') rig.tYaw -= 0.15;
  if (e.key === 'Enter' || e.key === ' ') onArrow();
});

// ---------- smooth camera flights ----------
let flight = null;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function fly({ points, targets, duration, fov, onT }) {
  return new Promise((resolve) => {
    const pc = new THREE.CatmullRomCurve3([rig.pos.clone(), ...points], false, 'centripetal');
    const tc = new THREE.CatmullRomCurve3([rig.target.clone(), ...targets], false, 'centripetal');
    const yaw0 = Math.atan2(Math.sin(rig.yaw), Math.cos(rig.yaw)), pitch0 = rig.pitch, fov0 = rig.fov;
    rig.yaw = rig.tYaw = yaw0;
    flight = { t: 0, duration, step(tt) {
      const k = easeInOut(tt);
      pc.getPoint(k, rig.pos);
      tc.getPoint(k, rig.target);
      // fold the user's look offset back to centre during the first half
      const r = easeInOut(Math.min(1, tt * 2));
      rig.yaw = rig.tYaw = yaw0 * (1 - r);
      rig.pitch = rig.tPitch = pitch0 * (1 - r);
      if (fov) rig.fov = fov0 + (fov - fov0) * k;
      onT && onT(tt, k);
    }, resolve };
  });
}

const hint = document.getElementById('hint');
const say = (t) => { hint.style.opacity = t ? 1 : 0; if (t) hint.textContent = t; };

function showArrow(spot) {
  arrow.group.position.copy(ARROW_SPOTS[spot].pos);
  arrow.state.visible = 0;
  arrow.state.targetVisible = 1;
}

async function onArrow() {
  if (!rig.input || arrow.state.targetVisible < 1) return;
  arrow.state.targetVisible = 0;
  arrow.state.targetHover = 0;
  canvas.style.cursor = '';
  rig.input = false;
  say('');

  if (rig.stage === 'street') {
    const p = POSES.front;
    const mid = rig.pos.clone().lerp(p.pos, 0.55).setY(1.66);
    await fly({ points: [mid, p.pos], targets: [p.target.clone().lerp(rig.target, 0.3), p.target], duration: 2.4 });
    rig.stage = 'front';
    rig.limitYaw = 1.4;
    rig.input = true;
    showArrow('front');
    say('Tap the arrow to step inside');
  } else if (rig.stage === 'front') {
    const ox = booth.openingX;
    await fly({
      points: [L(ox, 1.6, 1.15), L(ox - 0.05, 1.45, 0.35), SEAT.pos],
      targets: [L(ox, 1.35, -2), L(0.6, 1.1, -1.2), SEAT.target],
      duration: 3.2, fov: insideFov(),
      onT: (t) => {
        renderer.shadowMap.needsUpdate = true;
        booth.curtain.set(THREE.MathUtils.smoothstep(t, 0.0, 0.38));
        booth.inLight.intensity = 0.6 + 0.7 * THREE.MathUtils.smoothstep(t, 0.4, 1);
        snow.points.visible = t < 0.7;
        if (t > 0.5) showScreen();
      },
    });
    // curtain falls closed behind you
    await new Promise((res) => { flight = { t: 0, duration: 1.0, step: (t) => booth.curtain.set(1 - easeInOut(t)), resolve: res }; });
    rig.stage = 'inside';
    rig.limitYaw = 0.35; rig.limitPitch = 0.2;
    rig.input = true;
    say('');
    showScreen();
  }
}

// ---------- the booth's touchscreen: real HTML mounted on the 3D screen ----------
const SEAT = { pos: L(-0.42, BOOTH.screen.y, -0.03), target: L(1.6, BOOTH.screen.y, -0.03) };
/** FOV that frames the whole screen (with a margin) on any aspect ratio */
function insideFov() {
  const dist = 0.54, half = 0.56 * BOOTH.screen.h / dist, halfW = 0.6 * BOOTH.screen.w / dist;
  const vNeeded = 2 * Math.atan(Math.max(half, halfW / camera.aspect));
  return Math.max(46, THREE.MathUtils.radToDeg(vNeeded));
}
const cssRenderer = new CSS3DRenderer();
cssRenderer.setSize(innerWidth, innerHeight);
Object.assign(cssRenderer.domElement.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '5' });
document.body.appendChild(cssRenderer.domElement);
let screenObj = null, screenOn = false;
const shots = [];
function mountScreen() {
  const app = createScreenApp({ shots, onPrint: (job) => { window.__lastPrint = job; } });
  app.element.style.opacity = '0';
  app.element.style.transition = 'opacity .8s ease';
  screenObj = new CSS3DObject(app.element);
  screenObj.scale.setScalar(BOOTH.screen.w / SCREEN_W);
  screenObj.visible = false;
  booth.screenAnchor.add(screenObj);
}
/** Put the screen in the DOM (still invisible) so its pages and images are loaded before you arrive */
function warmScreen() {
  if (!screenObj) mountScreen();
  screenObj.visible = true;
  cssRenderer.render(scene, camera);
}
/** Turn the screen on: instant, so it's already lit as you step through the curtain */
function showScreen() {
  if (screenOn) return;
  warmScreen();
  screenOn = true;
  screenObj.element.style.transition = 'none';
  screenObj.element.style.opacity = '1';
}
addEventListener('resize', () => {
  cssRenderer.setSize(innerWidth, innerHeight);
  if (rig.stage === 'inside') rig.fov = insideFov();
});

/** Polaroids for the welcome screen, shot from our own snowy city */
async function capturePolaroids() {
  const spots = [
    [L(0.1, 1.68, 2.75), L(0.05, 1.3, 0)],
    [new THREE.Vector3(1, 1.7, 40), new THREE.Vector3(0, 9, 92)],
    [new THREE.Vector3(3.2, 1.66, 9), new THREE.Vector3(5, 6, -30)],
    [new THREE.Vector3(-3, 1.6, 60), new THREE.Vector3(0, 14, 92)],
    [new THREE.Vector3(9.4, 1.7, 6), new THREE.Vector3(12, 10, -20)],
    [L(1.8, 1.4, 3.2), L(-0.2, 1.8, 0)],
    [new THREE.Vector3(-6, 1.5, -2), new THREE.Vector3(-12, 12, -40)],
    [new THREE.Vector3(2, 1.6, 66), new THREE.Vector3(0, 4, 92)],
  ];
  const c = document.createElement('canvas'); c.width = c.height = 360;
  const g = c.getContext('2d');
  arrow.group.visible = false;
  for (const [pos, tgt] of spots) {
    camera.position.copy(pos); camera.lookAt(tgt);
    snow.update(1, camera.position, innerHeight * PR);
    composer.render();
    const src = renderer.domElement, s = Math.min(src.width, src.height);
    g.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, 360, 360);
    shots.push(c.toDataURL('image/jpeg', 0.85));
    await new Promise((r) => setTimeout(r, 30)); // yield so the loader stays smooth
  }
  arrow.group.visible = true;
}

// ---------- preloader -> split reveal ----------
const pre = document.getElementById('preloader');
const startBtn = document.getElementById('btn-start');
const loadEl = document.getElementById('loading');
const barEl = document.getElementById('bar-fill');
let pct = 0;
manager.onProgress = (_, done, total) => {
  pct = Math.max(pct, Math.round((done / total) * 92));
  loadEl.textContent = `Lighting up the city… ${pct}%`;
  barEl.style.width = pct + '%';
};
const loadedP = new Promise((res) => { manager.onLoad = res; });
let rendering = false;
Promise.all([loadedP, furnitureReady]).then(async () => {
  loadEl.textContent = 'Warming up the lights…';
  // compile every shader now, behind the loader, so nothing stutters later
  rig.stage = 'street';
  camera.position.copy(rig.pos); camera.lookAt(rig.target);
  await renderer.compileAsync(scene, camera);
  renderer.shadowMap.needsUpdate = true;
  composer.render(); // first frame uploads textures to the GPU
  await capturePolaroids();
  warmScreen();
  barEl.style.width = '100%';
  loadEl.textContent = 'The city is ready';
  startBtn.classList.remove('hidden');
});
startBtn.addEventListener('click', async () => {
  // freeze the ASCII frame into two halves, then slide them apart from the centre
  startBtn.disabled = true;
  const url = await loader.snapshot();
  const img = new Image(); img.src = url;
  await img.decode().catch(() => {});
  pre.querySelectorAll('.half').forEach((h) => { h.style.backgroundImage = `url(${url})`; });
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // halves painted
  loader.stop();
  rendering = true;
  pre.classList.add('revealing');
  requestAnimationFrame(() => requestAnimationFrame(() => pre.classList.add('open')));
  setTimeout(() => { pre.remove(); }, 1400);
  rig.input = true;
  showArrow('street');
  say('Drag to look around · tap the glass arrow over the booth');
  setTimeout(() => { if (rig.stage === 'street') say('The tree is behind you — drag to turn around'); }, 6000);
});

// ---------- loop ----------
const clock = new THREE.Clock();
const qYaw = new THREE.Quaternion(), qPitch = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0);
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 1 / 20);
  if (!rendering) return;
  const t = clock.elapsedTime;

  if (flight) {
    flight.t = Math.min(1, flight.t + dt / flight.duration);
    flight.step(flight.t);
    if (flight.t >= 1) { const f = flight; flight = null; f.resolve(); }
  }
  const s = 1 - Math.exp(-dt * 14);
  rig.yaw += (rig.tYaw - rig.yaw) * s;
  rig.pitch += (rig.tPitch - rig.pitch) * s;

  camera.position.copy(rig.pos);
  camera.lookAt(rig.target);
  qYaw.setFromAxisAngle(UP, rig.yaw);
  qPitch.setFromAxisAngle(RIGHT, rig.pitch);
  camera.quaternion.premultiply(qYaw).multiply(qPitch);
  if (camera.fov !== rig.fov) { camera.fov = rig.fov; camera.updateProjectionMatrix(); }

  snow.update(t, camera.position, innerHeight * PR / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))));
  arrow.update(t, dt);
  arrow.group.quaternion.copy(camera.quaternion); // always faces you
  arrow.group.scale.multiplyScalar(THREE.MathUtils.clamp(camera.position.distanceTo(arrow.group.position) / 4, 1, 2.6));

  composer.render();
  if (screenOn) cssRenderer.render(scene, camera);
}
frame();

// Debug shortcut: ?view=street | front | inside | tree
const view = new URLSearchParams(location.search).get('view');
if (view) {
  document.getElementById('preloader').style.display = 'none';
  loader.stop();
  rendering = true;
  renderer.shadowMap.needsUpdate = true;
  rig.input = true; rig.stage = 'street';
  arrow.state.targetVisible = 1; arrow.state.visible = 1;
  if (view === 'tree') { rig.yaw = rig.tYaw = Math.PI * 0.97; rig.pitch = rig.tPitch = -0.08; }
  if (view === 'front') { rig.pos.copy(POSES.front.pos); rig.target.copy(POSES.front.target); rig.stage = 'front'; arrow.group.position.copy(ARROW_SPOTS.front.pos); }
  if (view === 'inside') { rig.stage = 'inside'; rig.pos.copy(SEAT.pos); rig.target.copy(SEAT.target); rig.fov = insideFov(); setTimeout(showScreen, 300); snow.points.visible = false; arrow.state.targetVisible = 0; arrow.state.visible = 0; booth.inLight.intensity = 1.3; }
}
