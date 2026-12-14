import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export const manager = new THREE.LoadingManager();
const texLoader = new THREE.TextureLoader(manager);
const gltfLoader = new GLTFLoader(manager);
const rgbeLoader = new RGBELoader(manager);

/** Phones and small tablets: iOS Safari kills a tab that uses too much GPU memory, so textures are
 *  halved (¼ the memory) and the heavier effects are toned down. */
export const LITE = /[?&]lite\b/.test(location.search) || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900);
const LITE_MAX = 512;
function shrink(t) {
  const img = t.image;
  if (!LITE || !img || Math.max(img.width, img.height) <= LITE_MAX) return;
  const s = LITE_MAX / Math.max(img.width, img.height);
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  t.image = c; t.needsUpdate = true;
}

let maxAniso = 8;
export const setAniso = (v) => { maxAniso = v; };

const cache = new Map();
function base(url, srgb) {
  const key = url + srgb;
  if (!cache.has(key)) {
    const t = texLoader.load(url, shrink);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    cache.set(key, t);
  }
  return cache.get(key);
}

/** A texture with its own repeat (shares the image with other users) */
export function tex(url, { srgb = true, repeat = [1, 1] } = {}) {
  const t = base(url, srgb).clone();
  t.repeat.set(...repeat);
  t.anisotropy = maxAniso;
  return t;
}

/** Poly Haven PBR set -> material params */
export function polyhaven(id, repeat = [1, 1], extra = {}) {
  const d = `/assets/tex/${id}/`;
  return {
    map: tex(d + 'Diffuse.jpg', { repeat }),
    normalMap: tex(d + 'nor_gl.jpg', { srgb: false, repeat }),
    roughnessMap: tex(d + 'Rough.jpg', { srgb: false, repeat }),
    ...extra,
  };
}

/** ambientCG facade set -> material params (uses geometry UV scale, repeat 1) */
export function facade(id, hasMetal = true) {
  const d = `/assets/facade/${id}/`;
  const p = {
    map: tex(d + 'Color.jpg'),
    normalMap: tex(d + 'NormalGL.jpg', { srgb: false }),
    roughnessMap: tex(d + 'Roughness.jpg', { srgb: false }),
    emissiveMap: tex(d + 'Emission.jpg'),
    emissive: new THREE.Color(1, 0.93, 0.82),
  };
  if (hasMetal && !LITE) p.metalnessMap = tex(d + 'Metalness.jpg', { srgb: false });
  return p;
}

const models = new Map();
export function model(id) {
  if (!models.has(id)) {
    models.set(id, new Promise((res, rej) => {
      gltfLoader.load(`/assets/models/${id}/${id}_1k.gltf`, (g) => res(g.scene), undefined, rej);
    }));
  }
  return models.get(id).then((s) => s.clone(true));
}

export function hdri(id) {
  return new Promise((res, rej) => rgbeLoader.load(`/assets/hdri/${id}.hdr`, res, undefined, rej));
}
