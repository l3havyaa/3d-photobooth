import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { polyhaven, facade, model } from './assets.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  rand, pick, shopWindowTexture, shopSignTexture, SHOP_COUNT, billboardTexture, firBranchTexture, softDotTexture,
} from './textures.js';

// Street runs along Z. You start on the street looking -Z; the booth sits on the RIGHT sidewalk.
export const ROAD_HALF = 7;
export const FACADE_X = 12.5;
const Z_MIN = -170, Z_MAX = 66;
export const TREE_POS = new THREE.Vector3(0, 0, 92);
export const BOOTH_POS = new THREE.Vector3(10.7, 0.16, -2.5);
export const BOOTH_ROT = -Math.PI / 2 + 0.38; // faces the street, angled towards you

function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
}

function lumpyGeo(detail = 3) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + 0.12 * Math.sin(v.x * 5.1 + v.z * 3.3) + 0.08 * Math.sin(v.y * 7.7 + v.x * 2.1);
    v.multiplyScalar(n);
    if (v.y < 0) v.y *= 0.1;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function createWorld(scene) {
  const world = new THREE.Group();
  scene.add(world);
  const lights = [];

  // ---------- materials ----------
  const snowSide = new THREE.MeshStandardMaterial({ ...polyhaven('snow_02', [0.5, 0.5]), color: 0xeef2f8 });
  const roadMat = new THREE.MeshStandardMaterial({ ...polyhaven('snow_02', [3, 60]), color: 0xd4dae6 });
  roadMat.normalScale.set(0.7, 0.7);
  const walkMat = new THREE.MeshStandardMaterial({ ...polyhaven('snow_02', [2, 90]), color: 0xe6ebf4 });
  const plazaMat = new THREE.MeshStandardMaterial({ ...polyhaven('snow_02', [10, 10]), color: 0xe6ebf4 });
  const stoneBase = new THREE.MeshStandardMaterial({ ...polyhaven('concrete_tile_facade', [1, 1]), color: 0x6a6460 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.45, metalness: 0.8 });

  // ---------- ground ----------
  const base = new THREE.Mesh(new THREE.PlaneGeometry(300, 340), new THREE.MeshStandardMaterial({ ...polyhaven('snow_02', [60, 60]), color: 0xd8dde8 }));
  base.rotation.x = -Math.PI / 2;
  base.position.set(0, -0.06, -20);
  base.receiveShadow = true;
  world.add(base);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, Z_MAX - Z_MIN + 60), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0, (Z_MIN + Z_MAX + 60) / 2);
  road.receiveShadow = true;
  world.add(road);

  const walkW = FACADE_X - ROAD_HALF;
  for (const s of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(walkW, 0.16, Z_MAX - Z_MIN), walkMat);
    walk.position.set(s * (ROAD_HALF + walkW / 2), 0.08, (Z_MIN + Z_MAX) / 2);
    walk.receiveShadow = true;
    world.add(walk);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, Z_MAX - Z_MIN), stoneBase);
    curb.position.set(s * (ROAD_HALF + 0.1), 0.09, (Z_MIN + Z_MAX) / 2);
    world.add(curb);
  }

  // ---------- snow piled along the curbs ----------
  const lump = lumpyGeo(5);
  for (const s of [-1, 1]) {
    for (let z = Z_MIN; z < Z_MAX; z += 1.8 + rand() * 3) {
      if (s > 0 && (Math.abs(z - BOOTH_POS.z) < 4 || (z > 3 && z < 16))) continue;
      if (rand() < 0.2) continue;
      const m = new THREE.Mesh(lump, snowSide);
      m.scale.set(0.45 + rand() * 0.3, 0.22 + rand() * 0.15, 0.9 + rand() * 1.4);
      m.rotation.y = (rand() - 0.5) * 0.3;
      m.position.set(s * (ROAD_HALF - 0.35 - rand() * 0.3), 0.02, z);
      m.receiveShadow = true;
      world.add(m);
    }
  }

  // ---------- buildings ----------
  const facades = [
    { m: new THREE.MeshStandardMaterial({ ...facade('Facade020A'), emissiveIntensity: 2.2 }), tile: 22, brick: true },
    { m: new THREE.MeshStandardMaterial({ ...facade('Facade018A'), emissiveIntensity: 2.2 }), tile: 22, brick: true },
    { m: new THREE.MeshStandardMaterial({ ...facade('Facade009'), emissiveIntensity: 2.6 }), tile: 26 },
    { m: new THREE.MeshStandardMaterial({ ...facade('Facade017', false), emissiveIntensity: 2.2 }), tile: 20 },
    { m: new THREE.MeshStandardMaterial({ ...facade('Facade013', false), emissiveIntensity: 2.0 }), tile: 34 },
  ];
  const windowMats = Array.from({ length: 5 }, (_, i) => new THREE.MeshBasicMaterial({ map: shopWindowTexture(i), color: new THREE.Color(0.85, 0.8, 0.74), toneMapped: false }));
  const signMats = Array.from({ length: SHOP_COUNT }, (_, i) => shopSignTexture(i)).map((sign) => new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.5 }));
  const awningCols = [0x6e1018, 0x173a26, 0x1a2240, 0x222222, 0x5a3a14];
  const brickBuildings = [];
  let bb = 0, shopIdx = 0;
  const FLOOR = 5.2; // storefront level height

  function building(side, z0, len, height) {
    const f = pick(facades);
    const cz = z0 + len / 2;
    const depth = 18;
    const xc = side * (FACADE_X + depth / 2);
    // upper floors
    const up = new THREE.BoxGeometry(depth, height - FLOOR, len);
    scaleUV(up, len / f.tile, (height - FLOOR) / f.tile);
    const upper = new THREE.Mesh(up, f.m);
    upper.position.set(xc, FLOOR + (height - FLOOR) / 2, cz);
    world.add(upper);
    // cornice
    const cor = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, len), stoneBase);
    cor.position.set(side * (FACADE_X - 0.25), height - 0.25, cz);
    world.add(cor);
    if (f.brick) brickBuildings.push({ side, cz, len, height });

    // storefront level
    const lowGeo = new THREE.BoxGeometry(depth, FLOOR, len);
    scaleUV(lowGeo, len / 4, FLOOR / 4);
    const low = new THREE.Mesh(lowGeo, stoneBase);
    low.position.set(xc, FLOOR / 2, cz);
    world.add(low);
    const rot = -side * Math.PI / 2;
    const xf = side * (FACADE_X - 0.01);
    // display windows
    const win = new THREE.Mesh(new THREE.PlaneGeometry(len - 1.2, 3.4), pick(windowMats));
    win.position.set(xf, 0.16 + 1.9, cz); win.rotation.y = rot;
    world.add(win);
    // frame (dark metal) around the window
    for (const dz of [-(len - 1.2) / 2, (len - 1.2) / 2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.18), darkMetal);
      post.position.set(side * (FACADE_X - 0.09), 1.96, cz + dz); world.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, len - 1), darkMetal);
    lintel.position.set(side * (FACADE_X - 0.1), 3.75, cz); world.add(lintel);
    // shop sign band
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(len - 1.4, 9), 0.85), signMats[shopIdx++ % SHOP_COUNT]);
    sign.position.set(side * (FACADE_X - 0.06), 4.35, cz); sign.rotation.y = rot;
    world.add(sign);
    // awning with snow on top (on some shops)
    if (rand() < 0.55) {
      const aw = new THREE.Group();
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, len - 1.4), new THREE.MeshStandardMaterial({ color: pick(awningCols), roughness: 0.85 }));
      const valance = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, len - 1.4), cloth.material);
      valance.position.set(-0.75, -0.15, 0);
      const snow = new THREE.Mesh(new RoundedBoxGeometry(1.45, 0.1, len - 1.5, 2, 0.04), snowSide);
      snow.position.y = 0.07;
      aw.add(cloth, valance, snow);
      aw.position.set(side * (FACADE_X - 0.75), 3.95, cz);
      aw.rotation.z = side * 0.28;
      if (side < 0) aw.rotation.y = Math.PI;
      world.add(aw);
    }

    // Times Square style screens — denser further down the street
    const density = z0 < -40 ? 1 : z0 < -10 ? 0.6 : 0.2;
    if (rand() < density && len > 8) {
      let y = FLOOR + 1.5;
      for (let k = 0; k < 3; k++) {
        const bw = Math.min(len - 1, 7 + rand() * 7);
        const aspect = rand() > 0.45 ? 0.6 : 1.6;
        const bh = bw / aspect;
        if (y + bh > height + 4 || (z0 > -40 && k > 0)) break;
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh),
          new THREE.MeshBasicMaterial({ map: billboardTexture(bb++, aspect), color: new THREE.Color(1.35, 1.35, 1.35), toneMapped: false }));
        scr.position.set(side * (FACADE_X - 0.45), y + bh / 2, cz); scr.rotation.y = rot;
        world.add(scr);
        const fr = new THREE.Mesh(new THREE.BoxGeometry(0.35, bh + 0.3, bw + 0.3), darkMetal);
        fr.position.set(side * (FACADE_X - 0.25), y + bh / 2, cz);
        world.add(fr);
        y += bh + 1.5 + rand() * 3;
      }
    }
  }

  for (const side of [-1, 1]) {
    let z = Z_MIN;
    while (z < Z_MAX) {
      if (z > -54 && z < -40) { z = -40; continue; } // cross street
      const len = Math.min(10 + rand() * 12, Z_MAX - z);
      const near = Math.abs(z) < 35;
      const height = near ? 24 + rand() * 30 : 35 + rand() * 90;
      building(side, z, len, height);
      z += len;
    }
  }

  // tower at the end of the street with stacked screens
  const tower = new THREE.Mesh(new THREE.BoxGeometry(14, 120, 14), new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.7 }));
  tower.position.set(0, 60, Z_MIN - 6);
  world.add(tower);
  for (let i = 0; i < 6; i++) {
    const h = 10 + rand() * 4, y = 10 + i * 16;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(13, h), new THREE.MeshBasicMaterial({ map: billboardTexture(bb++, 13 / h), color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false }));
    scr.position.set(0, y, Z_MIN + 1.05);
    world.add(scr);
  }

  // coloured spill from the screens
  for (const [x, z, c, i] of [[0, -60, 0xffc0b0, 320], [-6, -12, 0xffd0a0, 90]]) {
    const l = new THREE.PointLight(c, i, 45, 2);
    l.position.set(x, 10, z);
    world.add(l);
  }

  // ---------- Christmas tree plaza ----------
  world.add(createTreePlaza(plazaMat, snowSide, facades));

  // ---------- GLTF street furniture (async) ----------
  const ready = loadFurniture(world, snowSide, brickBuildings, lights).then(() => bakeStatic(world));

  return { world, ready, lights };
}

async function loadFurniture(world, snowMat, brickBuildings, lights) {
  const [lamp, barrier, hydrant, escape] = await Promise.all([
    model('street_lamp_01'), model('concrete_road_barrier'), model('fire_hydrant'), model('modular_fire_escape'),
  ]);
  const prep = (o) => o.traverse((c) => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = true; } });
  [lamp, barrier, hydrant, escape].forEach(prep);

  // street lamps along both curbs
  const glowTex = softDotTexture();
  for (const s of [-1, 1]) {
    for (let z = Z_MIN + 12; z < Z_MAX + 30; z += 22) {
      const l = lamp.clone();
      l.scale.setScalar(1.35);
      l.position.set(s * (ROAD_HALF + 0.7), 0.16, z + (s > 0 ? 11 : 0));
      world.add(l);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(2.4, 1.8, 1.1), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      glow.scale.set(1.6, 1.6, 1);
      glow.position.set(l.position.x, 0.16 + 3.45 * 1.35, l.position.z);
      world.add(glow);
      if (s > 0 && Math.abs(l.position.z - BOOTH_POS.z) < 14) {
        const pl = new THREE.PointLight(0xffc98a, 14, 16, 2);
        pl.position.copy(glow.position);
        world.add(pl);
        lights.push(pl);
      }
    }
  }

  // jersey barriers lining the pedestrian plaza (like the reference)
  const capGeo = new RoundedBoxGeometry(0.62, 0.16, 1.5, 3, 0.07);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const b = barrier.clone();
      b.rotation.y = Math.PI / 2;
      const z = -8 - i * 1.56;
      b.position.set(s * (3.2 + i * 0.12), 0, z);
      b.rotation.y = Math.PI / 2 - s * 0.077;
      world.add(b);
      const cap = new THREE.Mesh(capGeo, snowMat);
      cap.position.set(b.position.x, 0.86, z);
      cap.rotation.y = -s * 0.077;
      cap.scale.set(1 + rand() * 0.3, 0.8 + rand() * 0.6, 1);
      world.add(cap);
    }
  }

  // hydrant by the booth
  const h = hydrant.clone();
  h.position.set(ROAD_HALF + 0.9, 0.16, 4.5);
  h.rotation.y = -Math.PI / 2;
  world.add(h);
  const hs = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), snowMat);
  hs.position.set(h.position.x, 0.16 + 0.8, h.position.z);
  hs.scale.y = 0.5;
  world.add(hs);

  // fire escapes on brick buildings
  for (const b of brickBuildings) {
    if (Math.abs(b.cz) > 120 || b.len < 11) continue;
    for (let fl = 0; fl < 3; fl++) {
      const y = 5.2 + 3.6 + fl * 6.4;
      if (y + 3 > b.height) break;
      const e = escape.clone();
      e.position.set(b.side * (FACADE_X - 0.5), y, b.cz);
      e.rotation.y = -b.side * Math.PI / 2;
      world.add(e);
    }
  }
}

function createTreePlaza(plazaMat, snowMat, facades) {
  const grp = new THREE.Group();
  const T = TREE_POS;

  // limestone tower behind the tree and wings
  const tf = facades[2];
  const tw = new THREE.BoxGeometry(46, 140, 16);
  scaleUV(tw, 46 / tf.tile, 140 / tf.tile);
  const towerB = new THREE.Mesh(tw, tf.m);
  towerB.position.set(T.x, 70, T.z + 30);
  grp.add(towerB);
  for (const s of [-1, 1]) {
    const f = facades[s > 0 ? 0 : 1];
    const g = new THREE.BoxGeometry(20, 45, 40);
    scaleUV(g, 40 / f.tile, 45 / f.tile);
    const wing = new THREE.Mesh(g, f.m);
    wing.position.set(s * 26, 22.5, T.z + 6);
    grp.add(wing);
  }
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(36, 0.2, 40), plazaMat);
  plaza.position.set(T.x, 0.1, T.z + 2);
  plaza.receiveShadow = true;
  grp.add(plaza);

  // tree: dark core + thousands of snow-dusted fir branch cards
  const H = 24, R = 7;
  const core = new THREE.Mesh(new THREE.ConeGeometry(R * 0.82, H - 1, 32), new THREE.MeshStandardMaterial({ color: 0x16301c, roughness: 1 }));
  core.position.set(T.x, 1.2 + (H - 1) / 2, T.z);
  grp.add(core);

  const branchMat = new THREE.MeshStandardMaterial({ map: firBranchTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });
  const cardGeo = new THREE.PlaneGeometry(2.4, 1.2);
  cardGeo.translate(1.1, 0, 0); // pivot at the trunk end
  const N = 3000;
  const cards = new THREE.InstancedMesh(cardGeo, branchMat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YZX'), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const f = Math.pow(rand(), 0.75);
    const y = 1.6 + f * (H - 2.2);
    const r = R * (1 - (y - 1.2) / H) * (0.55 + rand() * 0.35);
    const a = rand() * Math.PI * 2;
    pos.set(T.x + Math.cos(a) * r, y, T.z + Math.sin(a) * r);
    e.set(rand() * Math.PI, -a, -0.35 - rand() * 0.25);
    q.setFromEuler(e);
    const s = (0.6 + (1 - f) * 0.9) * (0.8 + rand() * 0.4);
    sc.set(s, s, s);
    m.compose(pos, q, sc);
    cards.setMatrixAt(i, m);
  }
  grp.add(cards);

  // lights
  const LN = 3400;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), LN);
  const col = new THREE.Color();
  const pal = [[4, 2.6, 1.2], [4, 2.6, 1.2], [4, 2.6, 1.2], [4.2, 0.6, 0.35], [0.7, 3.2, 0.9], [0.8, 1.4, 4.2], [4, 3.2, 0.7]];
  for (let i = 0; i < LN; i++) {
    const f = Math.pow(rand(), 0.8);
    const y = 1.8 + f * (H - 2.4);
    const r = R * (1 - (y - 1.2) / H) * (0.95 + rand() * 0.12);
    const a = rand() * Math.PI * 2;
    m.makeTranslation(T.x + Math.cos(a) * r, y, T.z + Math.sin(a) * r);
    bulbs.setMatrixAt(i, m);
    const c = pal[Math.floor(rand() * pal.length)];
    bulbs.setColorAt(i, col.setRGB(c[0], c[1], c[2]));
  }
  grp.add(bulbs);

  // star with halo
  const starShape = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const rr = i % 2 ? 0.35 : 1, a = (i / 16) * Math.PI * 2 + Math.PI / 2;
    i ? starShape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : starShape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, { depth: 0.2, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5, 3), toneMapped: false }));
  star.scale.setScalar(1.1);
  star.position.set(T.x, H + 1.4, T.z - 0.1);
  star.rotation.y = Math.PI;
  grp.add(star);
  const dot = softDotTexture();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: new THREE.Color(1.8, 1.5, 1.0), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.scale.set(10, 10, 1); halo.position.copy(star.position);
  grp.add(halo);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: new THREE.Color(0.35, 0.24, 0.12), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  glow.scale.set(40, 40, 1); glow.position.set(T.x, H * 0.45, T.z - 3);
  grp.add(glow);
  const warm = new THREE.PointLight(0xffc880, 900, 60, 2);
  warm.position.set(T.x, 12, T.z - 12);

  grp.add(warm);

  // snowy hedges + glowing starbursts at the base
  const lump = lumpyGeo(4);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const sh = new THREE.Mesh(lump, snowMat);
    sh.scale.set(1.1, 0.7, 1.1);
    sh.position.set(T.x + Math.cos(a) * 9.5, 0.2, T.z + Math.sin(a) * 9.5);
    grp.add(sh);
  }
  for (const x of [-10, -5.5, 5.5, 10]) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: new THREE.Color(1.6, 1.2, 0.6), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    s.scale.set(3, 3, 1); s.position.set(T.x + x, 1.8, T.z - 10);
    grp.add(s);
  }
  return grp;
}

/** Merge every static mesh that shares a material into one draw call */
function bakeStatic(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    const attrs = Object.keys(o.geometry.attributes).sort().join(',');
    const key = o.material.uuid + '|' + attrs + '|' + (o.geometry.index ? 'i' : 'n');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  });
  let before = 0, after = 0;
  for (const list of groups.values()) {
    before += list.length;
    if (list.length < 2) { after++; continue; }
    const geos = list.map((m) => {
      const g = m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k];
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) { after += list.length; continue; }
    const mesh = new THREE.Mesh(merged, list[0].material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    list.forEach((m) => m.parent.remove(m));
    root.add(mesh);
    after++;
  }
  root.traverse((o) => { o.matrixAutoUpdate = false; });
  root.updateMatrixWorld(true);
  console.info(`[bake] ${before} meshes -> ${after} draw calls`);
}
