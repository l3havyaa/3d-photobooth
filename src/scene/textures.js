import * as THREE from 'three';
import { liteImage, LITE } from './assets.js';

let seed = 1337;
export const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export const pick = (arr) => arr[Math.floor(rand() * arr.length)];

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function toTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(liteImage(c));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = LITE ? 2 : 8;
  return t;
}

/** Lit shop window: warm interior, shelves, products, people-ish silhouettes, mullions */
export function shopWindowTexture(kind = 0) {
  const W = 1024, H = 512;
  const [c, g] = canvas(W, H);
  const tones = [['#ffd9a0', '#7a4a20'], ['#fff0d8', '#6a5a48'], ['#ffc8a8', '#6a2a20'], ['#e8f4ff', '#3a4a5a'], ['#ffe6b0', '#5a3a10']];
  const [hi, lo] = tones[kind % tones.length];
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, hi); grad.addColorStop(0.7, lo); grad.addColorStop(1, '#1a120a');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // ceiling spot lights
  for (let x = 60; x < W; x += 120) {
    const rg = g.createRadialGradient(x, 10, 0, x, 10, 120);
    rg.addColorStop(0, 'rgba(255,255,240,0.9)'); rg.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = rg; g.fillRect(x - 120, 0, 240, 240);
  }
  // shelves with products
  g.filter = 'blur(3px)';
  for (let s = 0; s < 4; s++) {
    const y = 130 + s * 85;
    g.fillStyle = 'rgba(40,25,15,0.55)'; g.fillRect(0, y, W, 8);
    for (let x = 0; x < W; x += 10 + rand() * 18) {
      const h = 20 + rand() * 45, w = 8 + rand() * 14;
      g.fillStyle = `hsla(${20 + rand() * 40},${10 + rand() * 25}%,${18 + rand() * 30}%,0.7)`;
      g.fillRect(x, y - h, w, h);
    }
  }
  // a few blurred figures
  g.filter = 'blur(6px)';
  for (let i = 0; i < 3; i++) {
    const x = 100 + rand() * (W - 200);
    g.fillStyle = 'rgba(20,12,8,0.6)';
    g.beginPath(); g.ellipse(x, 300, 26, 34, 0, 0, 7); g.fill();
    g.fillRect(x - 40, 330, 80, 200);
  }
  g.filter = 'none';
  // window reflections (diagonal streaks)
  g.globalAlpha = 0.08; g.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) { const x = rand() * W; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 80, 0); g.lineTo(x - 120, H); g.lineTo(x - 200, H); g.fill(); }
  g.globalAlpha = 1;
  // condensation / frost at the bottom
  const fg = g.createLinearGradient(0, H - 90, 0, H);
  fg.addColorStop(0, 'rgba(255,255,255,0)'); fg.addColorStop(1, 'rgba(235,240,255,0.55)');
  g.fillStyle = fg; g.fillRect(0, H - 90, W, 90);
  // mullions + door
  g.fillStyle = '#0d0d0f';
  g.fillRect(0, 0, W, 14); g.fillRect(0, H - 10, W, 10);
  for (const x of [0, 340, 680, W - 12]) g.fillRect(x, 0, 12, H);
  g.fillRect(700, 0, 10, H);
  return toTex(c);
}

const SHOPS = [
  { name: 'Holiday Gifts', bg: '#0f3b26', fg: '#e9c983', font: 'Georgia' },
  { name: 'DELI · BAGELS', bg: '#7a0f16', fg: '#fff4e2', font: 'Helvetica Neue' },
  { name: 'Café Noël', bg: '#1a1a1c', fg: '#f1d9a3', font: 'Georgia' },
  { name: 'PIZZA BY THE SLICE', bg: '#b0181e', fg: '#ffffff', font: 'Helvetica Neue' },
  { name: 'Broadway Books', bg: '#14233f', fg: '#e8dcc0', font: 'Georgia' },
  { name: 'FLOWERS & WREATHS', bg: '#203a1e', fg: '#ffffff', font: 'Helvetica Neue' },
  { name: 'Toys & Games', bg: '#5a1030', fg: '#ffe7f0', font: 'Georgia' },
  { name: 'THEATRE TICKETS', bg: '#111', fg: '#ffcf5a', font: 'Helvetica Neue' },
  { name: 'Hot Chocolate', bg: '#3d2414', fg: '#ffe2bd', font: 'Georgia' },
  { name: 'NYC SOUVENIRS', bg: '#0d2c5c', fg: '#ffffff', font: 'Helvetica Neue' },
];
export const SHOP_COUNT = SHOPS.length;

export function shopSignTexture(i) {
  const s = SHOPS[i % SHOPS.length];
  const [c, g] = canvas(1024, 128);
  g.fillStyle = s.bg; g.fillRect(0, 0, 1024, 128);
  const sh = g.createLinearGradient(0, 0, 0, 128);
  sh.addColorStop(0, 'rgba(255,255,255,0.12)'); sh.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = sh; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = s.fg;
  g.font = `${s.font === 'Georgia' ? 'italic 600' : '700'} 62px "${s.font}", serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = s.fg; g.shadowBlur = 10;
  g.fillText(s.name, 512, 68);
  return toTex(c);
}

const ADS = [
  { bg: ['#b3122a', '#2a0208'], fg: '#fff4e0', text: ['HAPPY', 'HOLIDAYS'], font: 'Georgia', italic: true },
  { bg: ['#0f5a34', '#021208'], fg: '#ffe8a8', text: ['MERRY', 'CHRISTMAS'], font: 'Georgia', italic: true },
  { bg: ['#1b2a6b', '#02040f'], fg: '#d8e6ff', text: ['WINTER', 'NIGHTS'], font: 'Helvetica Neue' },
  { bg: ['#e0a63a', '#3a2002'], fg: '#1e1000', text: ['NOËL'], font: 'Georgia', italic: true },
  { bg: ['#5a1a7a', '#0a0212'], fg: '#ffd0f4', text: ['NEW YEAR’S', 'EVE 2027'], font: 'Helvetica Neue' },
  { bg: ['#ff6a2a', '#3a0a00'], fg: '#fff', text: ['HOT', 'COCOA'], font: 'Helvetica Neue' },
  { bg: ['#0a8f8f', '#011a1a'], fg: '#e8fffb', text: ['ICE', 'SKATING'], font: 'Helvetica Neue' },
  { bg: ['#c21d5a', '#22020e'], fg: '#fff', text: ['GIFTS', 'FOR ALL'], font: 'Helvetica Neue' },
  { bg: ['#151515', '#000'], fg: '#f1d9a3', text: ['HOLIDAY', 'SPECTACULAR'], font: 'Georgia' },
  { bg: ['#2a6df0', '#04103a'], fg: '#fff', text: ['SNOW', 'DAY'], font: 'Helvetica Neue' },
  { bg: ['#f5f0e6', '#b8ad98'], fg: '#7a0f16', text: ['PEACE', '& JOY'], font: 'Georgia', italic: true },
  { bg: ['#00a650', '#002a12'], fg: '#fff', text: ['FRESH', 'GREENS'], font: 'Helvetica Neue' },
];

/** Digital billboard: photographic gradients, bokeh, crisp type and an LED pixel grid */
export function billboardTexture(i, aspect = 0.6) {
  const b = ADS[i % ADS.length];
  const W = aspect >= 1 ? 1024 : 640, H = Math.round(W / aspect);
  const [c, g] = canvas(W, H);
  const grad = g.createRadialGradient(W * 0.3, H * 0.3, 0, W * 0.5, H * 0.5, Math.max(W, H));
  grad.addColorStop(0, b.bg[0]); grad.addColorStop(1, b.bg[1]);
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 40; k++) {
    const x = rand() * W, y = rand() * H, r = 6 + rand() * 40;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(255,${200 + rand() * 55},${150 + rand() * 100},${0.15 + rand() * 0.35})`);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.fillStyle = b.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = b.text;
  const size = Math.min(W / (Math.max(...lines.map((l) => l.length)) * 0.62), H / (lines.length * 1.35));
  g.font = `${b.italic ? 'italic ' : ''}700 ${size}px "${b.font}", serif`;
  g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 20;
  lines.forEach((l, k) => g.fillText(l, W / 2, H / 2 + (k - (lines.length - 1) / 2) * size * 1.1));
  g.shadowBlur = 0;
  // LED pixel grid
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  return toTex(c);
}

/** Fir branch card with alpha: needles + a dusting of snow on top */
export function firBranchTexture() {
  const [c, g] = canvas(512, 256);
  g.clearRect(0, 0, 512, 256);
  g.lineCap = 'round';
  const twig = (x0, y0, x1, y1, w) => { g.strokeStyle = '#3a2a1a'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  twig(10, 128, 500, 128, 6);
  for (let i = 0; i < 9; i++) {
    const x = 60 + i * 50, dir = i % 2 ? -1 : 1;
    twig(x, 128, x + 60, 128 + dir * (50 + rand() * 30), 3);
  }
  for (let i = 0; i < 2600; i++) {
    const t = rand();
    const along = 20 + t * 470;
    const spread = (1 - t * 0.6) * 95;
    const x = along + (rand() - 0.5) * 20;
    const y = 128 + (rand() - 0.5) * 2 * spread;
    const ang = (rand() - 0.5) * 1.6 + (y < 128 ? -0.6 : 0.6);
    const len = 12 + rand() * 14;
    const l = 14 + rand() * 18;
    g.strokeStyle = `hsl(${135 + rand() * 25},${35 + rand() * 25}%,${l}%)`;
    g.lineWidth = 2 + rand() * 1.5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
  }
  // snow dusting on the upper side
  for (let i = 0; i < 500; i++) {
    const x = 20 + rand() * 470, y = 40 + rand() * 80;
    g.fillStyle = `rgba(245,248,255,${0.5 + rand() * 0.5})`;
    g.beginPath(); g.arc(x, y, 1.5 + rand() * 3.5, 0, 7); g.fill();
  }
  return toTex(c);
}

export function softDotTexture() {
  const [c, g] = canvas(64, 64);
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  return toTex(c);
}

export function photosSignTexture() {
  const [c, g] = canvas(1024, 320);
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 1024, 320);
  g.fillStyle = '#16171b';
  g.font = '600 150px "Helvetica Neue", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.letterSpacing = '14px';
  g.fillText('PHOTOS', 512, 170);
  return toTex(c);
}

export function boothScreenTexture() {
  const [c, g] = canvas(512, 768);
  const grad = g.createLinearGradient(0, 0, 0, 768);
  grad.addColorStop(0, '#0d1a2e'); grad.addColorStop(1, '#061020');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 768);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(255,255,255,${0.2 + rand() * 0.6})`;
    g.beginPath(); g.arc(rand() * 512, rand() * 768, 1 + rand() * 2.5, 0, 7); g.fill();
  }
  g.textAlign = 'center';
  g.fillStyle = '#f1d9a3'; g.font = 'italic 64px Georgia, serif';
  g.fillText('Merry', 256, 330); g.fillText('Christmas', 256, 400);
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = '500 26px "Helvetica Neue", Arial';
  g.fillText('STEP INSIDE  →', 256, 520);
  return toTex(c);
}

export function instructionsTexture() {
  const [c, g] = canvas(1024, 256);
  g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(6, 6, 1012, 244);
  ['Choose your frame', 'Sit back, eye level', 'Smile — 4 shots', 'Collect your strip'].forEach((s, i) => {
    const x = i * 253 + 12;
    g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(x, 18, 240, 220);
    g.fillStyle = '#111'; g.font = 'bold 54px Arial'; g.fillText(String(i + 1), x + 14, 72);
    g.font = '22px Arial'; g.fillText(s, x + 14, 220);
    g.strokeStyle = '#555'; g.lineWidth = 3; g.beginPath();
    g.arc(x + 150, 100, 26, 0, 7); g.moveTo(x + 150, 126); g.lineTo(x + 150, 185);
    g.moveTo(x + 115, 150); g.lineTo(x + 185, 150); g.stroke();
  });
  return toTex(c);
}

export function eyeLevelTexture(dir = 1) {
  const [c, g] = canvas(256, 64);
  g.fillStyle = '#f8f8f6'; g.beginPath();
  if (dir > 0) { g.moveTo(4, 14); g.lineTo(196, 14); g.lineTo(196, 2); g.lineTo(252, 32); g.lineTo(196, 62); g.lineTo(196, 50); g.lineTo(4, 50); }
  else { g.moveTo(252, 14); g.lineTo(60, 14); g.lineTo(60, 2); g.lineTo(4, 32); g.lineTo(60, 62); g.lineTo(60, 50); g.lineTo(252, 50); }
  g.closePath(); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#111'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EYE LEVEL', dir > 0 ? 110 : 146, 33);
  return toTex(c);
}
