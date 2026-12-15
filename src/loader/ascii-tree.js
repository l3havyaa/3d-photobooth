// ASCII Christmas tree — drawing core.
// Ported from https://github.com/m-code1/ascii-christmas-tree (script.js, by m-code1).
// Runs on any 2D canvas: an OffscreenCanvas inside a Web Worker (so the 3D city loading on the
// main thread can never make it stutter), or a regular canvas as a fallback.

// requestAnimationFrame in a worker may never tick on some setups (headless, hidden GPU),
// so a watchdog switches to a timer loop if the first frame doesn't arrive.
let useRaf = !!self.requestAnimationFrame, ticked = false;
if (useRaf) setTimeout(() => { if (!ticked) useRaf = false; }, 300);
const raf = (f) => {
  const g = (t) => { ticked = true; f(t); };
  if (useRaf) { const id = self.requestAnimationFrame(g); setTimeout(() => { if (!ticked && !useRaf) { self.cancelAnimationFrame(id); g(performance.now()); } }, 320); return id; }
  return setTimeout(() => g(performance.now()), 16);
};
const caf = (id) => { self.cancelAnimationFrame?.(id); clearTimeout(id); };

// still: phones draw the grown tree once and only animate the snow (the tree is the heavy part)
export function runTree(cv, { width, height, dpr: dpr0 = 1, reduce = false, still = false, onFrame }) {
  if (still) reduce = true;
  let layer = null, dirty = true;
  const rnd = ((s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(2026);
  const TAU = Math.PI * 2, H = 2.75, Y0 = 0.35;
  const P = []; let G = 0;
  const ST = [1.5, 9, 11.5, 14, 17, 19], DU = [7, 3, 3, 2, 1.5, 2.5];
  // Timeline pace: a gentle first few seconds (the 3D city is loading on the main thread),
  // then the tree builds at full speed. tl() maps real seconds -> animation seconds.
  const EASE_S = 2.5, EASE_RATE = 0.5, SPEED = 1.8;
  const tl = (r) => r < EASE_S ? r * EASE_RATE : EASE_S * EASE_RATE + (r - EASE_S) * SPEED;
  function goff(t, i) { const tt = t - ST[5] - i * .7; if (tt < 0) return 0; const f = .843; return tt < f ? 3.2 - 4.5 * tt * tt : Math.abs(Math.sin((tt - f) * 9)) * .22 * Math.exp(-(tt - f) * 5); }
  function add(x, y, z, nx, ny, nz, c, k, ph, li) { P.push({ x, y, z, nx, ny, nz, r: c[0], g: c[1], b: c[2], k, gp: G, ph: ph ?? rnd() * TAU, li: li ?? 0 }); }
  const R = (y) => { const u = (y - Y0) / (H - Y0); const t = ((y - Y0) * 3.4) % 1; return 1.2 * (1 - u) * (0.7 + 0.3 * (1 - t)); };

  G = 0; // foliage
  for (let i = 0; i < 16000; i++) {
    const y = Y0 + (H - Y0) * (1 - Math.sqrt(rnd())), r = R(y), a = rnd() * TAU, f = 0.3 + 0.7 * Math.sqrt(rnd()), rr = r * f;
    const ca = Math.cos(a), sa = Math.sin(a);
    const ao = 0.35 + 0.65 * f * f, tip = f > 0.85 && rnd() < 0.05;
    const c = tip ? [.85, .92, .95] : [(.06 + rnd() * .12) * ao * 1.6, (.3 + rnd() * .28) * ao * 1.2, (.1 + rnd() * .1) * ao * 1.4];
    add(rr * ca, y, rr * sa, ca, .55, sa, c, 0);
  }
  for (let i = 0; i < 400; i++) { const a = rnd() * TAU, y = rnd() * 0.5; add(.1 * Math.cos(a), y, .1 * Math.sin(a), Math.cos(a), 0, Math.sin(a), [.4, .24, .12], 0); }
  G = 1; // garland
  for (let g = 0; g < 2; g++) for (let i = 0; i < 900; i++) {
    const s = i / 900, y = Y0 + 0.1 + s * (H - Y0 - 0.35), a = s * TAU * 7 + g * Math.PI, r = R(y) * 1.03 + 0.03;
    const j = (rnd() - .5) * 0.04;
    add(r * Math.cos(a) + j, y + j, r * Math.sin(a) + j, Math.cos(a), .4, Math.sin(a), g ? [.85, .12, .12] : [1, .8, .3], 0);
  }
  G = 2; // ornaments
  const pal = [[.9, .12, .12], [1, .78, .25], [.2, .4, .95], [.95, .45, .7], [.85, .85, .9]];
  for (let o = 0; o < 52; o++) {
    const y = Y0 + 0.12 + rnd() * (H - Y0 - 0.5), a = rnd() * TAU, r = R(y) * 0.98, cx = r * Math.cos(a), cz = r * Math.sin(a), c = pal[o % pal.length];
    for (let i = 0; i < 80; i++) {
      let vx = rnd() * 2 - 1, vy = rnd() * 2 - 1, vz = rnd() * 2 - 1; const l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
      add(cx + vx * .085, y + vy * .085, cz + vz * .085, vx, vy, vz, c, 4);
    }
  }
  G = 3; // lights
  const lc = [[1, .85, .45], [1, .3, .3], [.5, .8, 1], [1, .6, .9]];
  for (let n = 0; n < 170; n++) {
    const y = Y0 + 0.1 + rnd() * (H - Y0 - 0.35), a = rnd() * TAU, r = R(y) * 1.04, ph = rnd() * TAU, c = lc[n % 4];
    for (let i = 0; i < 4; i++) add(r * Math.cos(a) + (rnd() - .5) * .03, y + (rnd() - .5) * .03, r * Math.sin(a) + (rnd() - .5) * .03, 0, 1, 0, c, 1, ph, n);
  }
  G = 4; // star
  for (let i = 0; i < 1100; i++) {
    const a = rnd() * TAU, rs = 0.07 + 0.19 * Math.pow(Math.abs(Math.cos(2.5 * (a - Math.PI / 2))), 1.4), rr = rs * Math.sqrt(rnd());
    add(rr * Math.cos(a), H + 0.14 + rr * Math.sin(a), (rnd() - .5) * .05, 0, 0, 1, [1, .82, .3], 2);
  }
  for (let i = 0; i < 600; i++) { const a = (Math.floor(rnd() * 8) + .5) * TAU / 8, l = .1 + rnd() * .6, w = (rnd() - .5) * .02; add(l * Math.cos(a) + w, H + .14 + l * Math.sin(a), 0, 1 - l / .7, 0, 0, [1, .85, .45], 5); }
  G = 5; // gifts
  const gifts = [[-1.25, -.2, .46, .44, .46, [.8, .1, .15], [1, .85, .3]], [1.3, .1, .5, .3, .42, [.15, .35, .8], [.95, .95, .95]], [.2, 1.3, .44, .5, .44, [.1, .55, .3], [.9, .15, .15]], [-.5, -1.2, .4, .32, .4, [.9, .55, .1], [.2, .3, .8]], [.9, -.95, .34, .28, .34, [.6, .2, .7], [1, .85, .3]]];
  for (const [gx, gz, w, h, d, c, rb, gi] of gifts.map((g, i) => [...g, i])) for (let i = 0; i < 700; i++) {
    const ax = Math.floor(rnd() * 3), sg = rnd() < .5 ? -1 : 1; const u = rnd() - .5, v = rnd() - .5, w2 = rnd();
    let p, n;
    if (ax === 0) { p = [sg * .5, w2, u]; n = [sg, 0, 0]; } else if (ax === 1) { p = [u, sg > 0 ? 1 : 0, v]; n = [0, sg, 0]; } else { p = [u, w2, sg * .5]; n = [0, 0, sg]; }
    const rib = Math.abs(p[0]) < .09 || Math.abs(p[2]) < .09;
    add(gx + p[0] * w, p[1] * h, gz + p[2] * d, n[0], n[1], n[2], rib ? rb : c, 0, undefined, gi);
  }
  G = -1; // snowy ground + drifts
  for (let i = 0; i < 8000; i++) { const a = rnd() * TAU, r = 2.1 * Math.sqrt(rnd()), q = 1 - .7 * Math.pow(r / 2.1, 2.2); add(r * Math.cos(a), (rnd() - .5) * .01, r * Math.sin(a), 0, 1, 0, [.78 * q, .87 * q, 1 * q], 3); }
  for (let i = 0; i < 7000; i++) { const a = rnd() * TAU, r = 1.55 + .55 * Math.sqrt(rnd()), e = Math.sin((r - 1.55) / .55 * Math.PI), h = Math.max(0, .05 + .07 * Math.sin(a * 5 + r * 4) + .05 * Math.sin(a * 3 - r * 2)) * (.3 + e), q = 1 - .5 * Math.pow(r / 2.1, 2.2); add(r * Math.cos(a), h, r * Math.sin(a), 0, 1, 0, [.95 * q, .98 * q, q], 6); }

  const ctx = cv.getContext('2d');
  const ramp = ' .,:;+*ox%#@';
  let W, Hh, cw, ch, cols, rows, dpr, db, cb, cr, cg, cbl, flakes = [], sky = [], t0 = performance.now(), last = 0, rafId = 0, running = true;
  function size(w = W, h = Hh, d = dpr) {
    dirty = true;
    dpr = Math.min(d || 1, 2); W = w; Hh = h; cv.width = W * dpr; cv.height = Hh * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ch = W < 600 ? 9 : 11; ctx.font = ch + 'px ui-monospace,Menlo,Consolas,monospace'; cw = ctx.measureText('M').width;
    cols = Math.ceil(W / cw); rows = Math.ceil(Hh / ch); const n = cols * rows;
    db = new Float32Array(n); cb = new Float32Array(n); cr = new Uint8Array(n); cg = new Uint8Array(n); cbl = new Uint8Array(n);
    flakes = Array.from({ length: Math.floor(cols * rows / 60) }, () => ({ x: rnd() * cols, y: rnd() * rows, v: .8 + rnd() * 2, p: rnd() * TAU, s: rnd() < .3 }));
    sky = Array.from({ length: Math.floor(cols * rows / 45) }, () => ({ x: rnd() * cols | 0, y: rnd() * rows * .75 | 0, p: rnd() * TAU }));
  }
  size(width, height, dpr0);
  const L = [-.39, .58, .68];
  let off = 0; const spk = [], orn = [];
  function frame(now) {
    if (!running) return;
    rafId = raf(frame);
    if (now - last < 33) return; const dt = Math.min((now - last) / 1000, .1); onFrame?.(now - last); last = now;
    const real = (now - t0) / 1000, t = still ? 40 : reduce ? 20 : tl(real), ang = (reduce ? .6 : real * .5) + off, c = Math.cos(ang), s = Math.sin(ang), pit = .17, cp = Math.cos(pit), sp = Math.sin(pit);
    const lights = Math.floor(170 * Math.min(1, Math.max(0, (t - 14) / 4)));
    const YM = ST.map((s0, i) => (i === 3 ? 99 : i === 5 ? .6 : H + 1) * Math.min(1, Math.max(0, (t - s0) / DU[i]))); const D = 8, sc = Math.min(Hh * .6 / 3.5, W * .95 / 3.4), cx = W / 2, cy = Hh * .5;
    if (still && !dirty) {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    } else {
    db.fill(1e9); cb.fill(0);
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      if (p.gp < 0) { if (p.k === 3 && t < .3) continue; } else if (p.gp === 5 ? t < ST[5] + p.li * .7 : p.y > YM[p.gp]) continue;
      if (p.k === 1 && p.li >= lights) continue;
      const sw = (p.k === 3 || p.y < .55) ? 0 : Math.sin(t * 1.3 + p.y * 2) * .035 * (p.y / H) + (p.k === 0 ? Math.sin(t * 2.2 + p.ph) * .01 : 0), px = p.x + sw, x1 = px * c + p.z * s, z1 = -px * s + p.z * c, y1 = (p.k === 6 ? p.y * Math.min(1, Math.max(0, (t - 3) / 35)) : p.y) + (p.gp === 5 ? goff(t, p.li) : 0) - 1.3, y2 = y1 * cp - z1 * sp, z2 = y1 * sp + z1 * cp, d = D - z2, k = D / d;
      const ci = Math.floor((cx + x1 * sc * k) / cw), ri = Math.floor((cy - y2 * sc * k) / ch);
      if (ci < 0 || ci >= cols || ri < 0 || ri >= rows) continue;
      const id = ri * cols + ci; if (d >= db[id]) continue;
      let b, m = 1;
      if (p.k === 1) { b = .95; m = .45 + .75 * (.5 + .5 * Math.sin(t * 3 + p.ph)); }
      else if (p.k === 5) { b = Math.max(.05, p.nx * (.65 + .35 * Math.sin(t * 4 + p.ph))); m = 1.1; }
      else if (p.k === 2) { b = 1; m = 1.1; }
      else {
        const nx = p.nx * c + p.nz * s, nz1 = -p.nx * s + p.nz * c, ny = p.ny * cp - nz1 * sp, nz = p.ny * sp + nz1 * cp;
        const lam = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
        b = p.k === 3 ? .28 + .4 * lam : p.k === 4 ? Math.min(1, .2 + .6 * lam + 1.3 * Math.pow(lam, 14)) : .2 + .8 * lam;
      }
      const w = p.gp < 0 ? 0 : p.gp === 5 ? Math.max(0, 1 - Math.max(0, t - ST[5] - p.li * .7 - .84) / .7) : Math.pow(Math.max(0, Math.min(1, 1 - (YM[p.gp] - p.y) / .6)), 1.3); if (w > 0) b = Math.min(1, b + .35 * w);
      db[id] = d; cb[id] = b; const f = (.35 + .9 * b) * m * 255, wh = w * 255 * (.7 + .3 * b);
      cr[id] = Math.min(255, p.r * f * (1 - w) + wh * .95); cg[id] = Math.min(255, p.g * f * (1 - w) + wh * .97); cbl[id] = Math.min(255, p.b * f * (1 - w) + wh);
      if (p.k === 1) for (const o of [-1, 1, -cols, cols]) { const n2 = id + o; if (n2 >= 0 && n2 < cb.length && cb[n2] === 0) { db[n2] = d + .6; cb[n2] = .3; cr[n2] = Math.min(255, p.r * 150 * m); cg[n2] = Math.min(255, p.g * 150 * m); cbl[n2] = Math.min(255, p.b * 150 * m); } }
    }
    ctx.fillStyle = '#060b18'; ctx.fillRect(0, 0, W, Hh);
    ctx.textBaseline = 'top'; ctx.font = ch + 'px ui-monospace,Menlo,Consolas,monospace';
    for (const q of sky) { const a = .25 + .35 * Math.sin(t * 1.5 + q.p); ctx.fillStyle = `rgba(200,215,255,${Math.max(.08, a)})`; ctx.fillText('.', q.x * cw, q.y * ch); }
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      const id = r * cols + q, b = cb[id]; if (b <= 0) continue;
      const hj = ((id * 2654435761) >>> 0) / 4294967296; const ch2 = ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(b * (ramp.length - 1) + (hj - .5) * 1.6)))]; if (ch2 === ' ') continue;
      ctx.fillStyle = `rgb(${cr[id]},${cg[id]},${cbl[id]})`; ctx.fillText(ch2, q * cw, r * ch);
    }
    if (still) {
      layer ??= typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
      layer.width = cv.width; layer.height = cv.height; layer.getContext('2d').drawImage(cv, 0, 0); dirty = false;
    }
    }
    for (const f of flakes) {
      f.y += f.v * dt * 4; f.x += Math.sin(t + f.p) * dt * 1.5; if (f.y > rows) { f.y = -1; f.x = rnd() * cols; }
      const xi = ((f.x % cols) + cols) % cols | 0, yi = f.y | 0;
      if (yi >= 0 && yi < rows && cb[yi * cols + xi] > 0 && db[yi * cols + xi] < D) continue;
      ctx.fillStyle = 'rgba(235,242,255,.8)'; ctx.fillText(f.s ? '*' : '.', xi * cw, yi * ch);
    }
    const proj = (q) => { const x1 = q.x * c + q.z * s, z1 = -q.x * s + q.z * c, y1 = q.y - 1.3, y2 = y1 * cp - z1 * sp, z2 = y1 * sp + z1 * cp, k = D / (D - z2); return [Math.floor((cx + x1 * sc * k) / cw), Math.floor((cy - y2 * sc * k) / ch), D - z2]; };
    if (t > 23 && spk.length < 90 && rnd() < .7) { const g0 = gifts[(rnd() * gifts.length) | 0]; spk.push({ x: g0[0] + (rnd() - .5) * g0[2], y: g0[3], z: g0[1] + (rnd() - .5) * g0[4], l: 0, h: rnd() < .5 }); }
    for (let i = spk.length - 1; i >= 0; i--) {
      const q = spk[i]; q.l += dt; q.y += dt * .35; q.x += Math.sin(q.l * 5 + i) * dt * .1; if (q.l > 1.6) { spk.splice(i, 1); continue; }
      const [xi, yi, dd] = proj(q); if (xi < 0 || xi >= cols || yi < 0 || yi >= rows) continue; const id = yi * cols + xi; if (cb[id] > 0 && db[id] < dd - .05) continue;
      ctx.fillStyle = 'rgba(255,' + (q.h ? 240 : 215) + ',' + (q.h ? 220 : 120) + ',' + Math.max(0, 1 - q.l / 1.6) + ')'; ctx.fillText(q.l < .5 ? '+' : q.l < 1 ? '*' : '.', xi * cw, yi * ch);
    }
    if (t > 22 && rnd() < .025 && orn.length < 14) { const y = Y0 + .5 + rnd() * (H - Y0 - 1), a = rnd() * TAU, r = R(y); orn.push({ x: r * Math.cos(a), y, z: r * Math.sin(a), vy: 0, vx: Math.cos(a) * .25, vz: Math.sin(a) * .25, c: pal[(rnd() * pal.length) | 0], b: 0, l: 0 }); }
    for (let i = orn.length - 1; i >= 0; i--) {
      const q = orn[i];
      if (q.b < 2) { q.vy -= 3.2 * dt; q.y += q.vy * dt; q.x += q.vx * dt; q.z += q.vz * dt; if (q.y <= .08) { q.y = .08; q.vy = -q.vy * .45; q.vx *= .5; q.vz *= .5; q.b++; } }
      else { q.l += dt; if (q.l > 6) { orn.splice(i, 1); continue; } }
      const [xi, yi, dd] = proj(q); if (xi < 1 || xi >= cols - 1 || yi < 0 || yi >= rows) continue; const id = yi * cols + xi; if (cb[id] > 0 && db[id] < dd - .05) continue;
      const al = Math.min(1, 6 - q.l), rc = Math.round(q.c[0] * 255), gc = Math.round(q.c[1] * 255), bc = Math.round(q.c[2] * 255);
      ctx.fillStyle = 'rgba(' + rc + ',' + gc + ',' + bc + ',' + al * .5 + ')'; ctx.fillText('o', (xi - 1) * cw, yi * ch); ctx.fillText('o', (xi + 1) * cw, yi * ch);
      ctx.fillStyle = 'rgba(' + rc + ',' + gc + ',' + bc + ',' + al + ')'; ctx.fillText('@', xi * cw, yi * ch);
    }
  }
  rafId = raf(frame);

  return {
    resize: (w, h, d) => size(w, h, d),
    drag: (dx) => { off += dx * .012; dirty = true; },
    stop() { running = false; caf(rafId); },
    snapshot: () => (cv.convertToBlob ? cv.convertToBlob({ type: 'image/png' }) : new Promise((r) => cv.toBlob(r, 'image/png'))),
  };
}
