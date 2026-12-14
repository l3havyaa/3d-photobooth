import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { manager, setAniso, hdri, LITE } from './scene/assets.js';
import { createWorld, BOOTH_POS, BOOTH_ROT } from './scene/world.js';
import { createBooth, BOOTH } from './scene/booth.js';
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { createScreenApp, SCREEN_W } from './screen/app.js';
import { TEMPLATES, mountTemplate } from './screen/templates.js';
import { openPrintView, rasterizeTemplate } from './print-view.js';
import { createGuide } from './guide.js';
import { createSnow, createGlassArrow } from './scene/fx.js';
import { startLoader } from './loader/loader.js';

const loader = startLoader(document.getElementById('ascii-root'));

// ---------- renderer ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const PR = Math.min(devicePixelRatio, LITE ? 1 : 1.25);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.localClippingEnabled = true; // the print sheet is clipped at the outlet slit
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // static scene: refresh only when the booth changes
setAniso(Math.min(LITE ? 2 : 8, renderer.capabilities.getMaxAnisotropy()));

const scene = new THREE.Scene();
if (import.meta.env.DEV) window.__three = { renderer, scene };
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
key.shadow.mapSize.setScalar(LITE ? 1024 : 2048);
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
const target = new THREE.WebGLRenderTarget(innerWidth * PR, innerHeight * PR, { type: THREE.HalfFloatType, samples: LITE ? 0 : 4 });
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
function hitsPrint(e) {
  if (!print?.ready || document.querySelector('.pv')) return false;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObject(print.hit, false).length > 0;
}
function pickUpPrint() {
  say('');
  canvas.style.cursor = '';
  openPrintView(print.job, printRect(), print.heightM() / print.sheet.scale.x);
}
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
    canvas.style.cursor = h || hitsPrint(e) ? 'pointer' : '';
  }
});
canvas.addEventListener('pointerup', (e) => {
  const moved = down ? Math.hypot(e.clientX - down.x, e.clientY - down.y) : 99;
  down = null;
  canvas.classList.remove('dragging');
  if (moved < 6 && hitsPrint(e)) pickUpPrint();
  else if (moved < 6 && hitsArrow(e)) onArrow();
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

const guide = createGuide(document.getElementById('hud'));
const say = guide.say;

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
    say('Here we are! Tap the arrow again to step inside.');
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
// HTML-in-3D (the booth screen and the printed sheet) is drawn by CSS3DRenderer. The scene is in
// metres, so the HTML would be scaled by ~1/1000 — fine in Chrome, but WebKit (iOS Safari) loses
// precision at that scale and draws it in the wrong place. So the HTML lives in a parallel scene
// scaled up by CSS_K, mirrored every frame from a stand-in ("ghost") that sits in the real scene.
const CSS_K = 1000;
const cssScene = new THREE.Scene();
const cssCam = new THREE.PerspectiveCamera();
const cssLinks = new Set();
const SK = new THREE.Matrix4().makeScale(CSS_K, CSS_K, CSS_K);
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
/** Like new CSS3DObject(el), but returns the ghost to place/scale/hide in the real scene */
function cssObject(el) {
  const obj = new CSS3DObject(el);
  obj.matrixAutoUpdate = false;
  cssScene.add(obj);
  const ghost = new THREE.Object3D();
  ghost.element = el;
  cssLinks.add({ ghost, obj });
  return ghost;
}
function renderCss() {
  for (const l of cssLinks) {
    let o = l.ghost, vis = true, root = null;
    while (o) { vis = vis && o.visible; root = o; o = o.parent; }
    if (root !== scene) {
      if (l.ghost.userData.mounted) { cssScene.remove(l.obj); cssLinks.delete(l); } // taken out for good
      l.obj.visible = false; continue;
    }
    l.ghost.userData.mounted = true;
    l.obj.visible = vis;
    l.ghost.updateWorldMatrix(true, false);
    l.obj.matrix.multiplyMatrices(SK, l.ghost.matrixWorld);
  }
  camera.updateMatrixWorld();
  camera.matrixWorld.decompose(_p, _q, _s);
  cssCam.position.copy(_p).multiplyScalar(CSS_K);
  cssCam.quaternion.copy(_q);
  cssCam.projectionMatrix.copy(camera.projectionMatrix);
  cssCam.updateMatrixWorld();
  cssRenderer.render(cssScene, cssCam);
}
const cssRenderer = new CSS3DRenderer();
cssRenderer.setSize(innerWidth, innerHeight);
Object.assign(cssRenderer.domElement.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '5' });
document.body.appendChild(cssRenderer.domElement);
let screenObj = null, screenOn = false;
const shots = [];
function mountScreen() {
  const app = createScreenApp({ shots, onPrint: (job) => { setTimeout(() => stepOutAndPrint(job), 1800); } });
  app.element.style.opacity = '0';
  app.element.style.transition = 'opacity .8s ease';
  screenObj = cssObject(app.element);
  screenObj.scale.setScalar(BOOTH.screen.w / SCREEN_W);
  screenObj.visible = false;
  booth.screenAnchor.add(screenObj);
}
/** Put the screen in the DOM (still invisible) so its pages and images are loaded before you arrive */
function warmScreen() {
  if (!screenObj) mountScreen();
  screenObj.visible = true;
  renderCss();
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
async function capturePolaroids(count = 8) {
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
  for (const [pos, tgt] of spots.slice(0, count)) {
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
// Boot breadcrumbs: if a phone kills the tab while warming up (out of memory), Safari reloads it.
// The last stage reached survives in sessionStorage, so the next boot knows to skip the heavy extras.
const BOOT_KEY = 'bhavz-boot';
const lastBoot = sessionStorage.getItem(BOOT_KEY);
const SAFE = !!lastBoot && lastBoot !== 'ok'; // previous attempt never finished
if (SAFE) console.warn('Previous load crashed during', lastBoot, '- using safe mode');
const stage = (s) => sessionStorage.setItem(BOOT_KEY, s);
Promise.all([loadedP, furnitureReady]).then(async () => {
  loadEl.textContent = 'Warming up the lights…';
  rig.stage = 'street';
  camera.position.copy(rig.pos); camera.lookAt(rig.target);
  // desktop: compile every shader now, behind the loader, so nothing stutters later.
  // phones: compile lazily instead; doing it all at once is a big memory spike.
  if (!LITE) { stage('compile'); await renderer.compileAsync(scene, camera); }
  stage('first-frame');
  if (SAFE) renderer.shadowMap.enabled = false;
  renderer.shadowMap.needsUpdate = true;
  composer.render(); // first frame uploads textures to the GPU
  await new Promise((r) => setTimeout(r, 50));
  stage('polaroids');
  if (!SAFE) await capturePolaroids(LITE ? 3 : 8);
  stage('screen');
  if (!LITE) warmScreen(); // phones mount the booth screen when you walk in
  stage('ok');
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
  say('Hi there! Drag to look around, then tap the glass arrow over the photo booth.');
  setTimeout(() => { if (rig.stage === 'street') say('Psst… the big Christmas tree is right behind you. Drag to turn around!'); }, 6000);
});

// ---------- print: step out, turn round, the print feeds out of the slot ----------
const PAPER_PX = 600;                                    // CSS width of the printed sheet
let print = null;
function makePrint(job) {
  const strip = job.format === 'strips';
  const wM = strip ? 0.085 : 0.2;                        // physical width (m)
  const clip = document.createElement('div');            // its top edge is the slot: paper above it is "inside"
  clip.style.cssText = `width:${PAPER_PX}px;height:900px;overflow:hidden;pointer-events:none`;
  const paper = document.createElement('div');
  paper.style.cssText = `position:relative;width:${PAPER_PX}px;height:900px;background:#f4efe6;transform:translateY(-100%);filter:brightness(.82) saturate(.95);box-shadow:0 0 0 1px rgba(0,0,0,.08)`;
  const shade = document.createElement('div');            // slot shadow on the freshly fed edge
  shade.style.cssText = 'position:absolute;left:0;right:0;top:0;height:90px;background:linear-gradient(rgba(0,0,0,.45),transparent);z-index:2;pointer-events:none';
  paper.appendChild(shade); clip.appendChild(paper);
  const obj = cssObject(clip);
  const s = wM / PAPER_PX;
  obj.scale.setScalar(s);
  const pivot = new THREE.Group();                       // hinge at the slot
  pivot.position.copy(booth.slot);
  pivot.add(obj);
  booth.group.add(pivot);
  // invisible 3D surface over the sheet: taps are detected by raycasting (DOM hit-testing on 3D-transformed HTML is unreliable)
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hit.position.z = 0.004;
  pivot.add(hit);
  // the real sheet: the HTML print is drawn to a texture on a lit 3D plane, so the slot can hide it
  // while it feeds and the tray lip sits in front of it once it lands (HTML in 3D always draws on top)
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, -0.5, 0);    // top edge at the hinge
  const mat = new THREE.MeshStandardMaterial({ color: 0xe2ded8, roughness: 0.7, side: THREE.DoubleSide,
    emissive: 0xffffff, emissiveIntensity: 0.08, clippingPlanes: [slotPlane()] });
  const sheet = new THREE.Mesh(geo, mat);
  sheet.position.z = 0.002; sheet.visible = false; sheet.castShadow = true;
  pivot.add(sheet);
  let hM = 0;
  const setH = (hPx) => { clip.style.height = paper.style.height = hPx + 'px'; hM = hPx * s; obj.position.y = -hM / 2; hit.scale.set(wM, hM, 1); hit.position.y = obj.position.y; sheet.scale.set(wM, hM, 1); };
  setH(strip ? 1800 : 850);
  let sized = false;
  const m = mountTemplate(paper, job.template, job.photos, { width: 760, height: 1120, onSize: (w, h) => {
    if (sized) return; sized = true; setH(Math.round(PAPER_PX * h / w)); requestAnimationFrame(() => m.refit());
    // bake the texture while the camera walks out (falls back to the HTML sheet if this fails)
    setTimeout(() => rasterizeTemplate(m.iframe, 2.5e6, 2).then((cv) => {
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      mat.map = mat.emissiveMap = tex; mat.needsUpdate = true;
      pr.texReady = true;
    }).catch((err) => console.warn('print texture failed, using HTML sheet', err)), 900);
  } });
  m.iframe.style.zIndex = 1;
  const pr = { pivot, obj, paper, clip, hit, sheet, job, s, heightM: () => hM, t: 0, started: false, ready: false, texReady: false, useMesh: false };
  return pr;
}
/** Clipping plane at the outlet slit: keeps only what is below it (the part of the sheet already fed out) */
function slotPlane() {
  const down = new THREE.Vector3(0, -1, 0).applyQuaternion(booth.group.getWorldQuaternion(new THREE.Quaternion()));
  return new THREE.Plane().setFromNormalAndCoplanarPoint(down, L(booth.slot.x, booth.slot.y, booth.slot.z));
}
/** Where the sheet is on screen (for the pick-up animation) */
function printRect() {
  if (!print.useMesh) return print.clip.getBoundingClientRect();
  print.sheet.updateWorldMatrix(true, false);
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const [x, y] of [[-0.5, 0], [0.5, 0], [-0.5, -1], [0.5, -1]]) {
    const v = new THREE.Vector3(x, y, 0).applyMatrix4(print.sheet.matrixWorld).project(camera);
    const px = (v.x + 1) / 2 * innerWidth, py = (1 - v.y) / 2 * innerHeight;
    l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py);
  }
  return { left: l, top: t, width: r - l, height: b - t };
}
// feed profile: short motor pushes with pauses, then the sheet drops free and swings
const PUSHES = 8, PUSH = 0.16, HOLD = 0.32, CYCLE = PUSH + HOLD;
function feedAt(t) {
  const i = Math.min(PUSHES, Math.floor(t / CYCLE)), f = t - i * CYCLE;
  if (i >= PUSHES) return { p: 1, moving: false };
  const k = f < PUSH ? 1 - Math.pow(1 - f / PUSH, 3) : 1;  // fast ease-out shove, then stop dead
  return { p: (i + k) / PUSHES, moving: f < PUSH };
}
function updatePrint(dt) {
  if (!print?.started) return;
  print.t += dt;
  const t = print.t, { p, moving } = feedAt(t), done = t - PUSHES * CYCLE;
  const jitter = moving ? (Math.random() - 0.5) * 0.004 : 0;  // motor shudder
  // after the last push the sheet lets go, drops into the catch tray and leans back against the booth
  const LEAN = 0.26, hM = print.heightM();
  const fallTo = booth.slot.y - (booth.tray.y + hM * Math.cos(LEAN));   // how far the hinge drops for the bottom to land
  let drop = 0, lean = 0.1 * p, bounce = 0;
  if (done > 0.15) {
    const ft = done - 0.15;
    drop = Math.min(fallTo, 0.5 * 9.8 * ft * ft);                       // gravity
    const tLand = Math.sqrt(2 * fallTo / 9.8);
    lean = 0.1 + (LEAN - 0.1) * Math.min(1, ft / (tLand + 0.15));
    if (ft > tLand) { const a = ft - tLand; bounce = 0.008 * Math.exp(-a * 9) * Math.abs(Math.sin(a * 22)); lean += 0.03 * Math.exp(-a * 6) * Math.sin(a * 14); }
    if (ft > tLand && !print.landed && !print.useMesh) { print.landed = true; print.clip.style.clipPath = `inset(0 0 ${Math.round(booth.tray.lip * 0.3 / print.s)}px 0)`; } // bottom hidden behind the tray lip
  }
  if (print.useMesh) { print.sheet.position.set(jitter, (1 - p) * hM, 0.002); }   // rises out from behind the slit
  else { print.paper.style.transform = `translateY(${-(1 - p) * 100}%)`; print.obj.position.x = jitter; }
  print.pivot.position.y = booth.slot.y - drop + bounce;
  print.pivot.rotation.x = print.useMesh ? -lean : lean;   // 3D sheet: negative tilt swings the bottom out, into the tray
  if (print.useMesh && done < 2.5) renderer.shadowMap.needsUpdate = true; // the sheet casts a shadow while it moves
  if (done > 1.2 && !print.ready) {
    print.ready = true;
    say('All done! Tap your print to pick it up.');
  }
}
async function stepOutAndPrint(job) {
  if (print) { print.pivot.removeFromParent(); print = null; }
  print = makePrint(job);
  rig.input = false;
  say('');
  // turn away from the screen and walk out through the curtain, facing the street
  const ox = booth.openingX, sx = booth.slot.x;
  await fly({
    points: [L(ox - 0.05, 1.45, 0.3), L(ox, 1.6, 1.15), L(ox + 0.1, 1.66, 2.1)],
    targets: [L(ox - 0.4, 1.4, 1.2), L(ox, 1.55, 4), L(ox + 0.2, 1.7, 9)],
    duration: 3.0, fov: 55,
    onT: (t) => {
      renderer.shadowMap.needsUpdate = true;
      booth.curtain.set(THREE.MathUtils.smoothstep(t, 0.05, 0.4) * (1 - THREE.MathUtils.smoothstep(t, 0.75, 1)));
      booth.inLight.intensity = 1.3 - 0.7 * t;
      snow.points.visible = t > 0.3;
      if (t > 0.45 && screenOn) { screenOn = false; screenObj.visible = false; }
    },
  });
  rig.stage = 'outside';
  await new Promise((r) => setTimeout(r, 700));
  say('Turn around — your print is coming out!');
  // turn back round to the booth and settle in front of the outlet
  await fly({
    points: [L(sx + 0.45, 1.5, 2.3), L(sx + 0.08, 1.12, 1.7)],
    targets: [L(ox + 2.2, 1.4, 1.9), L(sx, 0.78, 0)],
    duration: 2.6, fov: 50,
  });
  say('');
  // use the lit 3D sheet if its texture is ready, else the HTML sheet
  if (print.texReady) { print.useMesh = true; print.obj.visible = false; print.sheet.visible = true; }
  print.started = true;
  rig.limitYaw = 0.5; rig.limitPitch = 0.3;
  rig.input = true;
}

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

  updatePrint(dt);
  composer.render();
  if (screenOn || print) renderCss();
}
frame();

// Debug shortcut: ?view=street | front | inside | tree
const q0 = new URLSearchParams(location.search), view = q0.get('view');
if (view) {
  document.getElementById('preloader').style.display = 'none';
  loader.stop();
  rendering = true;
  renderer.shadowMap.needsUpdate = true;
  rig.input = true; rig.stage = 'street';
  arrow.state.targetVisible = 1; arrow.state.visible = 1;
  if (view === 'tree') { rig.yaw = rig.tYaw = Math.PI * 0.97; rig.pitch = rig.tPitch = -0.08; }
  if (view === 'front') { rig.pos.copy(POSES.front.pos); rig.target.copy(POSES.front.target); rig.stage = 'front'; arrow.group.position.copy(ARROW_SPOTS.front.pos); }
  if (view === 'print') {
    rig.stage = 'inside'; rig.pos.copy(SEAT.pos); rig.target.copy(SEAT.target); rig.fov = insideFov(); setTimeout(showScreen, 300); snow.points.visible = false; arrow.state.targetVisible = 0; arrow.state.visible = 0; booth.inLight.intensity = 1.3;
    const f = q0.get('f') || 'newspaper', t = TEMPLATES[f][+(q0.get('t') || 1)];
    const ph = Array.from({ length: t.slots }, (_, i) => ['/assets/customers/sample-1.jpg', '/assets/customers/sample-3.jpg', '/assets/customers/sample-2.jpg'][i % 3]);
    setTimeout(async () => stepOutAndPrint({ format: f, template: t, photos: q0.has('blob') ? await Promise.all(ph.map((u) => import('./screen/filters.js').then((m) => m.filterPhoto(u, 'bw')))) : ph }), 1500);
  }
  if (view === 'inside') { rig.stage = 'inside'; rig.pos.copy(SEAT.pos); rig.target.copy(SEAT.target); rig.fov = insideFov(); setTimeout(showScreen, 300); snow.points.visible = false; arrow.state.targetVisible = 0; arrow.state.visible = 0; booth.inLight.intensity = 1.3; }
}
