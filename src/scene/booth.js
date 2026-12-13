import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  photosSignTexture, boothScreenTexture, eyeLevelTexture, rand,
} from './textures.js';
import { polyhaven, tex } from './assets.js';

// Booth dimensions (metres). Front faces +Z, centred on origin, sits on y=0.
export const BOOTH = {
  W: 1.25, H: 2.1, D: 1.05, R: 0.22, T: 0.06,
  partitionX: 0.13,          // interior wall that carries the camera
  curtainZ: 1.05 / 2 - 0.08,
  screen: { w: 0.34, h: 0.48, y: 1.1 }, // interior touchscreen (metres)
};

function roundedRectShape(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function box(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

function plane(w, h, mat, parent) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  parent.add(m);
  return m;
}

export function createBooth() {
  const { W, H, D, R, T, partitionX, curtainZ } = BOOTH;
  const g = new THREE.Group();
  g.name = 'booth';

  const wood = new THREE.MeshPhysicalMaterial({
    ...polyhaven('oak_veneer_01', [0.9, 0.9]), color: 0xe6d8c4, roughness: 1,
    normalScale: new THREE.Vector2(0.6, 0.6), clearcoat: 0.4, clearcoatRoughness: 0.3,
  });
  const whitePanel = new THREE.MeshStandardMaterial({ color: 0xeeece6, roughness: 0.55 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.35, metalness: 0.2 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.25, metalness: 1 });
  const grey = new THREE.MeshStandardMaterial({ color: 0xb4bcc6, roughness: 0.7, metalness: 0 });

  // ---- Shell: rounded tube extruded front-to-back ----
  const outer = roundedRectShape(W, H, R, 0, H / 2);
  outer.holes.push(roundedRectShape(W - 2 * T, H - 2 * T, R - T, 0, H / 2));
  const shellGeo = new THREE.ExtrudeGeometry(outer, { depth: D, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 28 });
  shellGeo.translate(0, 0, -D / 2);
  const shell = new THREE.Mesh(shellGeo, wood);
  shell.castShadow = shell.receiveShadow = true;
  g.add(shell);

  const inL = -W / 2 + T, inR = W / 2 - T, inB = T, inTop = H - T;

  // White side panels (like the reference booth)
  for (const side of [-1, 1]) {
    const p = plane(D - 0.18, H - 0.42, whitePanel, g);
    p.position.set(side * (W / 2 + 0.009), H / 2, 0);
    p.rotation.y = side * Math.PI / 2;
  }

  // ---- Front: right column + header ----
  const colW = inR - partitionX;
  const frontZ = D / 2 - 0.03;
  box(colW, inTop - inB, 0.03, wood, partitionX + colW / 2, (inTop + inB) / 2, frontZ, g);
  box(partitionX - inL, 0.12, 0.03, wood, (inL + partitionX) / 2, inTop - 0.06, frontZ, g);
  // panel seams
  const seam = new THREE.MeshStandardMaterial({ color: 0x7a5a34, roughness: 0.8 });
  for (const y of [0.58, 1.02]) box(colW, 0.004, 0.032, seam, partitionX + colW / 2, y, frontZ + 0.001, g);

  // exterior screen
  const scrX = partitionX + colW / 2, scrY = 1.42;
  box(0.31, 0.46, 0.02, black, scrX, scrY, frontZ + 0.02, g);
  const scr = plane(0.28, 0.42, new THREE.MeshBasicMaterial({ map: boothScreenTexture(), toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15) }), g);
  scr.position.set(scrX, scrY, frontZ + 0.031);

  // print slot
  box(0.27, 0.075, 0.02, black, scrX, 0.82, frontZ + 0.02, g);
  box(0.22, 0.012, 0.022, new THREE.MeshBasicMaterial({ color: 0x000000 }), scrX, 0.82, frontZ + 0.022, g);
  // catch tray under the outlet: prints drop into it instead of falling to the ground
  const trayY = 0.47, trayD = 0.14, trayW = 0.29, lipH = 0.045;
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x15151a, metalness: 0.6, roughness: 0.42 });
  box(trayW, 0.008, trayD, trayMat, scrX, trayY, frontZ + trayD / 2, g);                           // floor
  box(trayW, lipH, 0.008, trayMat, scrX, trayY + lipH / 2, frontZ + trayD, g);                      // front lip
  for (const sx of [-1, 1]) box(0.008, lipH, trayD, trayMat, scrX + sx * (trayW / 2 - 0.004), trayY + lipH / 2, frontZ + trayD / 2, g); // sides
  box(trayW + 0.02, 0.012, 0.03, trayMat, scrX, trayY - 0.01, frontZ + 0.012, g);                  // mounting bracket
  // small brass badge
  box(0.11, 0.035, 0.006, new THREE.MeshStandardMaterial({ color: 0xc8a160, metalness: 1, roughness: 0.3 }), scrX, 0.36, frontZ + 0.018, g);

  // ---- Interior ----
  const backZ = -D / 2 + T * 0.5;
  const back = plane(W - 2 * T, H - 2 * T, new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.9 }), g);
  back.position.set(0, H / 2, backZ + 0.01);

  // tiled floor
  const tile = new THREE.MeshStandardMaterial({ color: 0xf3f3f1, roughness: 0.35 });
  box(partitionX - inL, 0.012, D - 0.08, tile, (inL + partitionX) / 2, inB + 0.006, 0, g);

  // partition (camera wall)
  box(0.03, inTop - inB, D - 0.08, grey, partitionX + 0.015, (inTop + inB) / 2, -0.01, g);

  // bench + velvet cushion
  const benchW = 0.38, benchX = inL + benchW / 2;
  box(benchW, 0.42, 0.62, wood, benchX, inB + 0.21, -0.12, g);
  const velvet = new THREE.MeshPhysicalMaterial({ color: 0x15402c, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0x4f8f6c), sheenRoughness: 0.5 });
  const cushion = new THREE.Mesh(new RoundedBoxGeometry(benchW - 0.01, 0.07, 0.6, 3, 0.03), velvet);
  cushion.position.set(benchX, inB + 0.455, -0.12);
  cushion.castShadow = true;
  g.add(cushion);

  // camera panel on the partition, facing -X (towards the bench)
  const panelX = partitionX - 0.001;
  const face = new THREE.Group();
  face.position.set(panelX, 0, -0.03);
  face.rotation.y = -Math.PI / 2;  // local +Z now points to world -X
  g.add(face);

  // --- big portrait touchscreen at eye level (the booth UI is mounted onto `screenAnchor`) ---
  const SCR = BOOTH.screen;
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(SCR.w + 0.035, SCR.h + 0.035, 0.016, 4, 0.012), black);
  bezel.position.set(0, SCR.y, 0.008);
  face.add(bezel);
  const selectScreen = plane(SCR.w, SCR.h, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.06, 0.08), toneMapped: false }), face);
  selectScreen.position.set(0, SCR.y, 0.0165);
  selectScreen.name = 'selectScreen';
  const screenAnchor = new THREE.Object3D();
  screenAnchor.position.set(0, SCR.y, 0.0172);
  face.add(screenAnchor);

  // camera window above the screen
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.012), steel);
  frame.position.set(0, 1.47, 0.006);
  face.add(frame);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.08), new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.05, metalness: 0.1, clearcoat: 1 }));
  glass.position.set(0, 1.47, 0.0125);
  face.add(glass);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.016, 32), new THREE.MeshBasicMaterial({ color: 0x1a2a3a }));
  lens.position.set(0, 1.47, 0.013);
  face.add(lens);
  const arrowL = plane(0.1, 0.025, new THREE.MeshStandardMaterial({ map: eyeLevelTexture(1), roughness: 0.7, transparent: true }), face);
  arrowL.position.set(-0.14, 1.47, 0.002);
  const arrowR = plane(0.1, 0.025, new THREE.MeshStandardMaterial({ map: eyeLevelTexture(-1), roughness: 0.7, transparent: true }), face);
  arrowR.position.set(0.14, 1.47, 0.002);

  // two flash LEDs
  for (const x of [-0.09, 0.09]) {
    const led = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.03, 0.015, 2, 0.006), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.4), toneMapped: false }));
    led.position.set(x, 1.6, 0.008);
    face.add(led);
  }

  // ready light + button beside the screen
  const ready = new THREE.Mesh(new THREE.CircleGeometry(0.01, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 3, 0.6), toneMapped: false }));
  ready.position.set(0.25, SCR.y - 0.12, 0.002);
  face.add(ready);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.1, 0.006), steel);
  plate.position.set(0.25, SCR.y - 0.21, 0.003);
  face.add(plate);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 24), new THREE.MeshStandardMaterial({ color: 0xb01a1a, roughness: 0.4 }));
  btn.rotation.x = Math.PI / 2;
  btn.position.set(0.25, SCR.y - 0.2, 0.008);
  face.add(btn);

  // interior light
  const inLight = new THREE.PointLight(0xf4f6ff, 0.6, 2.2, 2);
  inLight.position.set(-0.2, inTop - 0.12, 0.05);
  g.add(inLight);
  const lightPanel = plane(0.5, 0.5, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 1.0, 0.92), toneMapped: false }), g);
  lightPanel.rotation.x = Math.PI / 2;
  lightPanel.position.set((inL + partitionX) / 2, inTop - 0.002, 0);

  // ---- Curtain ----
  const rodY = inTop - 0.13;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, partitionX - inL, 12), steel);
  rod.rotation.z = Math.PI / 2;
  rod.position.set((inL + partitionX) / 2, rodY, curtainZ);
  g.add(rod);
  const curtain = createCurtain(partitionX - inL, rodY - 0.5);
  curtain.mesh.position.set(inL, rodY, curtainZ);
  g.add(curtain.mesh);

  // ---- Sign ----
  const signW = 0.86, signH = 0.27;
  const signBody = new THREE.Mesh(new RoundedBoxGeometry(signW, signH, 0.13, 6, signH / 2 - 0.001),
    new THREE.MeshStandardMaterial({ color: 0xf6f4ee, emissive: 0xfff6e6, emissiveIntensity: 0.18, roughness: 0.35 }));
  signBody.position.set(0, H + 0.2, 0.05);
  g.add(signBody);
  const face1 = new THREE.Mesh(new THREE.PlaneGeometry(signW - 0.24, signH - 0.06),
    new THREE.MeshBasicMaterial({ map: photosSignTexture(), color: new THREE.Color(0.95, 0.93, 0.9), toneMapped: false }));
  face1.position.set(0, H + 0.2, 0.05 + 0.066);
  g.add(face1);
  box(0.4, 0.06, 0.06, black, 0, H + 0.03, 0.05, g);
  const signLight = new THREE.PointLight(0xfff2dd, 0.8, 2.5, 2);
  signLight.position.set(0, H + 0.2, 0.35);
  g.add(signLight);

  // ---- Snow on the roof ----
  const snowMat = new THREE.MeshStandardMaterial({ ...polyhaven('snow_02', [0.6, 0.6]), color: 0xf2f5fb });
  const roofSnow = new THREE.Mesh(new RoundedBoxGeometry(W - 0.12, 0.07, D - 0.08, 4, 0.034), snowMat);
  roofSnow.position.set(0, H + 0.02, 0);
  roofSnow.castShadow = true;
  g.add(roofSnow);

  // ---- Garland with warm lights across the top front ----
  g.add(createGarland(W, H, D));

  return {
    group: g, curtain, inLight, selectScreen, screenAnchor,
    // local-space anchors used by the camera and the arrow
    openingX: (inL + partitionX) / 2,
    slot: new THREE.Vector3(scrX, 0.82, frontZ + 0.034), // the slit in the middle of the black outlet
    tray: { y: 0.47 + 0.004, lip: 0.045 },
  };
}

function createCurtain(width, height) {
  const segX = 90, segY = 24;
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  geo.translate(width / 2, -height / 2, 0);
  const base = geo.attributes.position.array.slice();
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xf6f3ec, roughness: 0.95, sheen: 0.7, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.6,
    side: THREE.DoubleSide,
    normalMap: tex('/assets/tex/fabric_pattern_05/nor_gl.jpg', { srgb: false, repeat: [4, 6] }),
    normalScale: new THREE.Vector2(0.25, 0.25),
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;

  // open: 0 = closed, 1 = fully gathered to the right
  function set(open) {
    const p = geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const u = base[i] / width;
      const v = -base[i + 1] / height; // 0 top .. 1 bottom
      const gather = 0.86 + 0.14 * u;
      const uu = u + (gather - u) * open;
      const folds = 0.016 * (1 + open * 1.6);
      p[i] = uu * width;
      p[i + 2] = Math.sin(u * Math.PI * 15) * folds * (0.75 + 0.25 * v) + Math.sin(u * 5.1 + 1) * 0.006;
      p[i + 1] = base[i + 1] + (open * 0.02 * v);
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }
  set(0);
  return { mesh, set };
}

function createGarland(W, H, D) {
  const grp = new THREE.Group();
  const z = D / 2 + 0.035;
  const pts = [];
  // two swags hanging between three anchor points
  const anchors = [-W / 2 + 0.05, 0, W / 2 - 0.05];
  for (let s = 0; s < 2; s++) {
    const a = anchors[s], b = anchors[s + 1];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      pts.push(new THREE.Vector3(a + (b - a) * t, H - 0.04 - Math.sin(t * Math.PI) * 0.11, z));
    }
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const needleMat = new THREE.MeshStandardMaterial({ color: 0x1d3b22, roughness: 0.85 });
  const needles = new THREE.InstancedMesh(new THREE.ConeGeometry(0.012, 0.075, 5), needleMat, 900);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 900; i++) {
    const p = curve.getPoint(rand());
    p.x += (rand() - 0.5) * 0.04; p.y += (rand() - 0.5) * 0.04; p.z += (rand() - 0.5) * 0.04;
    e.set(rand() * 6.28, rand() * 6.28, rand() * 6.28);
    q.setFromEuler(e);
    const s = 0.7 + rand() * 0.6;
    sc.set(s, s, s);
    m.compose(p, q, sc);
    needles.setMatrixAt(i, m);
  }
  needles.castShadow = true;
  grp.add(needles);

  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), 34);
  const col = new THREE.Color();
  for (let i = 0; i < 34; i++) {
    const p = curve.getPoint((i + 0.5) / 34);
    p.z += 0.025; p.y -= 0.01;
    m.makeTranslation(p.x, p.y, p.z);
    bulbs.setMatrixAt(i, m);
    bulbs.setColorAt(i, col.setRGB(3.2, 2.2, 1.1));
  }
  grp.add(bulbs);

  // red velvet bows at the anchors
  const bowMat = new THREE.MeshPhysicalMaterial({ color: 0x8e0e18, roughness: 0.6, sheen: 1, sheenColor: new THREE.Color(0xff5060) });
  for (const x of anchors) {
    for (const dir of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.011, 8, 20), bowMat);
      loop.scale.set(1, 0.6, 0.6);
      loop.position.set(x + dir * 0.03, H - 0.03, z + 0.02);
      loop.rotation.z = dir * 0.3;
      grp.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 10), bowMat);
    knot.position.set(x, H - 0.03, z + 0.025);
    grp.add(knot);
  }
  return grp;
}
