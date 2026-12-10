import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { softDotTexture } from './textures.js';

/** Falling snow: GPU-animated points that wrap around the camera */
export function createSnow(count = 18000, box = new THREE.Vector3(70, 26, 70)) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3), rnd = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = Math.random() * box.x;
    pos[i * 3 + 1] = Math.random() * box.y;
    pos[i * 3 + 2] = Math.random() * box.z;
    rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('rnd', new THREE.BufferAttribute(rnd, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: box },
      uScale: { value: 1 }, uMap: { value: softDotTexture() }, uFog: { value: new THREE.Color(0x2a2636) }, uDensity: { value: 0.02 },
    },
    vertexShader: /* glsl */`
      uniform float uTime, uScale; uniform vec3 uCam, uBox;
      attribute vec4 rnd; varying float vAlpha; varying float vDist;
      void main() {
        vec3 p = position;
        float speed = 0.9 + rnd.x * 0.9;
        p.y -= uTime * speed;
        p.x += sin(uTime * (0.4 + rnd.y) + rnd.z * 6.28) * 0.6 + uTime * 0.35;
        p.z += cos(uTime * (0.3 + rnd.z) + rnd.y * 6.28) * 0.5;
        vec3 o = uCam - vec3(uBox.x * 0.5, 6.0, uBox.z * 0.5);
        p = o + mod(p - o, uBox);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vDist = -mv.z;
        gl_PointSize = uScale * (0.018 + rnd.w * 0.026) / max(vDist, 0.3);
        vAlpha = smoothstep(1.0, 3.5, vDist) * (0.55 + rnd.w * 0.45);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec3 uFog; uniform float uDensity;
      varying float vAlpha; varying float vDist;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
        float f = 1.0 - exp(-pow(uDensity * vDist, 2.0));
        vec3 c = mix(vec3(0.92, 0.94, 1.0), uFog, f * 0.8);
        gl_FragColor = vec4(c, a * (1.0 - f * 0.6));
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 10;
  return {
    points,
    update(t, camPos, viewportH) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uCam.value.copy(camPos);
      mat.uniforms.uScale.value = viewportH * 1.2;
    },
  };
}

/** Floating frosted-glass arrow pointing down, with a soft glow. Click target included. */
export function createGlassArrow() {
  // Navigation-arrow icon (rounded arrowhead with a notched tail), pointing down at the booth
  const pts = [[0.5, 0], [-0.42, 0.44], [-0.2, 0], [-0.42, -0.44]].map(([x, y]) => new THREE.Vector2(x * 0.42, y * 0.42));
  const radii = [0.035, 0.04, 0.03, 0.04];
  const s = new THREE.Shape();
  pts.forEach((p, i) => {
    const prev = pts[(i + pts.length - 1) % pts.length], next = pts[(i + 1) % pts.length];
    const a = p.clone().add(prev.clone().sub(p).setLength(radii[i]));
    const b = p.clone().add(next.clone().sub(p).setLength(radii[i]));
    i === 0 ? s.moveTo(a.x, a.y) : s.lineTo(a.x, a.y);
    s.quadraticCurveTo(p.x, p.y, b.x, b.y);
  });
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 8, curveSegments: 12 });
  geo.rotateZ(-Math.PI / 2);
  geo.center();

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xeaf4ff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.42,
    clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.5, iridescenceIOR: 1.3,
    envMapIntensity: 3.5, specularIntensity: 1, side: THREE.DoubleSide, depthWrite: false,
  });
  const inner = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.82, 0.48), transparent: true, opacity: 0.22, toneMapped: false, depthWrite: false });

  const group = new THREE.Group();
  const outer = new THREE.Mesh(geo, glass);
  const core = new THREE.Mesh(geo, inner);
  core.scale.setScalar(0.72);
  group.add(core, outer);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotTexture(), color: new THREE.Color(0.9, 0.85, 0.7), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.3, transparent: true }));
  glow.scale.set(0.6, 0.6, 1);
  glow.position.z = -0.05;
  group.add(glow);

  // generous invisible hit area
  const hit = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.8, 0.4, 2, 0.1), new THREE.MeshBasicMaterial({ visible: false }));
  group.add(hit);

  const state = { hover: 0, targetHover: 0, visible: 0, targetVisible: 1 };
  return {
    group, hit, state,
    update(t, dt) {
      state.hover += (state.targetHover - state.hover) * (1 - Math.exp(-dt * 12));
      state.visible += (state.targetVisible - state.visible) * (1 - Math.exp(-dt * 6));
      const v = state.visible;
      group.visible = v > 0.01;
      outer.position.y = core.position.y = Math.sin(t * 2.2) * 0.04;
      outer.rotation.y = core.rotation.y = Math.sin(t * 0.9) * 0.35;
      const sc = (0.8 + 0.2 * v) * (1 + state.hover * 0.12);
      group.scale.setScalar(sc);
      glass.opacity = 0.42 * v; inner.opacity = (0.22 + state.hover * 0.25) * v;
      glow.material.opacity = (0.22 + state.hover * 0.25 + Math.sin(t * 2.2) * 0.05) * v;
    },
  };
}
