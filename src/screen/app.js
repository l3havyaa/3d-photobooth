import './screen.css';
import { TEMPLATES, mountTemplate } from './templates.js';
import { FILTERS, filterPhoto } from './filters.js';

// sample photos shown in design previews so people see how a print will look
const SAMPLES = ['/assets/customers/sample-1.jpg', '/assets/customers/sample-3.jpg', '/assets/customers/sample-2.jpg'];
const samplesFor = (t) => Array.from({ length: t.slots }, (_, i) => SAMPLES[i % SAMPLES.length]);
// newspapers default to black & white, strips to colour
// (a design can name its own, e.g. the coffee-toned Hyderabad paper uses sepia)
const defaultFilter = (format, t) => t?.filter || (format === 'newspaper' ? 'bw' : 'color');
const sampleCache = {};
const filteredSamples = (id) => (sampleCache[id] ||= Promise.all(SAMPLES.map((s) => filterPhoto(s, id, 1400))));
async function previewPhotos(t, format) {
  if (t.image && !t.samples) return []; // pose strips preview with their own example photos
  const id = defaultFilter(format, t);
  if (id === 'color') return samplesFor(t);
  const bw = await filteredSamples(id);
  return Array.from({ length: t.slots }, (_, i) => bw[i % bw.length]);
}

export const SCREEN_W = 720, SCREEN_H = 1016;

const icon = {
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.6"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  news: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M7 8h10M7 12h4M7 16h4M14 12h3v4h-3z"/></svg>',
  strip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="8" y="2.5" width="8" height="19" rx="1"/><path d="M9.5 4.5h5v4h-5zM9.5 10h5v4h-5zM9.5 15.5h5v4h-5z"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="1.5"/><path d="M7 14h10v7H7z"/></svg>',
  retake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 3.5v5h5"/></svg>',
};

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

/** Resize + orient a photo and hand back a blob URL (keeps the print iframes light) */
// `aspect` (w/h) centre-crops to match what the viewfinder shows, so the photo is exactly what the guest saw.
async function toPhotoURL(source, { mirror = false, aspect = 0 } = {}) {
  const bmp = source instanceof Blob ? await createImageBitmap(source, { imageOrientation: 'from-image' }) : source;
  const vw = bmp.videoWidth || bmp.width, vh = bmp.videoHeight || bmp.height;
  let sx = 0, sy = 0, sw = vw, sh = vh;
  if (aspect) {
    if (vw / vh > aspect) { sw = Math.round(vh * aspect); sx = Math.round((vw - sw) / 2); }
    else { sh = Math.round(vw / aspect); sy = Math.round((vh - sh) / 2); }
  }
  const s = Math.min(1, 1800 / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.round(sw * s); c.height = Math.round(sh * s);
  const g = c.getContext('2d');
  if (mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
  return URL.createObjectURL(blob);
}

export function createScreenApp({ shots = [], onPrint } = {}) {
  const root = h(`<div class="bz-screen" style="width:${SCREEN_W}px;height:${SCREEN_H}px"><div class="bz-glare"></div></div>`);
  const state = { format: null, template: null, photos: [], stream: null };
  let current = null;

  function go(view) {
    const el = view();
    el.classList.add('bz-view', 'bz-enter');
    root.insertBefore(el, root.querySelector('.bz-glare'));
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('bz-enter')));
    if (current) {
      const old = current;
      old.classList.add('bz-leave');
      setTimeout(() => old.remove(), 450);
    }
    current = el;
  }
  const header = (title, back, sub = '') => `
    <header class="bz-head">
      ${back ? `<button class="bz-back" data-back>${icon.back}<span>Back</span></button>` : '<span></span>'}
      <div class="bz-head-t"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>
      <span class="bz-brand">BHAVZ</span>
    </header>`;
  const wireBack = (el, to) => el.querySelector('[data-back]')?.addEventListener('click', () => { stopCamera(); go(to); });

  // ---------- 1. Welcome ----------
  function welcome() {
    const el = h(`<section class="bz-welcome">
      <div class="bz-wall"></div>
      <div class="bz-card">
        <p class="bz-eyebrow">Welcome to</p>
        <h1 class="bz-logo">BHAVZ</h1>
        <p class="bz-logo-sub">Photo Booth</p>
        <div class="bz-rule"></div>
        <p class="bz-tag">Capture the memories,<br>take home the memories.</p>
        <button class="bz-btn" data-start>${icon.camera}<span>Start</span></button>
      </div>
    </section>`);
    const wall = el.querySelector('.bz-wall');
    const pics = shots.length ? shots : [null];
    const cols = 4, rows = 5;
    let k = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const src = pics[k++ % pics.length];
      const p = h(`<div class="bz-polaroid"><div class="bz-pol-img"></div></div>`);
      if (src) p.firstElementChild.style.backgroundImage = `url(${src})`;
      const rot = ((r * 7 + c * 13) % 11) - 5;
      p.style.cssText += `left:${c * 25 - 4 + (r % 2) * 6}%;top:${r * 20 - 5}%;transform:rotate(${rot}deg)`;
      wall.appendChild(p);
    }
    el.querySelector('[data-start]').onclick = () => go(chooseFormat);
    return el;
  }

  // ---------- 2. Newspaper or strips ----------
  function chooseFormat() {
    const el = h(`<section class="bz-format">
      ${header('Choose your print', true, 'Step 1 of 5')}
      <div class="bz-formats">
        <button class="bz-fcard" data-f="newspaper">
          <div class="bz-fprev"></div>
          <div class="bz-fmeta">${icon.news}<div><b>Newspaper</b><small>Make the front page · ${TEMPLATES.newspaper.length} designs</small></div></div>
        </button>
        <button class="bz-fcard" data-f="strips">
          <div class="bz-fprev"></div>
          <div class="bz-fmeta">${icon.strip}<div><b>Photo Strips</b><small>Classic booth strips · ${TEMPLATES.strips.length} designs</small></div></div>
        </button>
      </div>
    </section>`);
    wireBack(el, welcome);
    el.querySelectorAll('[data-f]').forEach((b) => {
      const f = b.dataset.f;
      { const t = TEMPLATES[f][f === 'newspaper' ? 2 : 0]; previewPhotos(t, f).then((p) => mountTemplate(b.querySelector('.bz-fprev'), t, p)); }
      b.onclick = () => { state.format = f; go(chooseDesign); };
    });
    return el;
  }

  // ---------- 3. Pick a design ----------
  function chooseDesign() {
    const list = TEMPLATES[state.format];
    const el = h(`<section class="bz-designs">
      ${header(state.format === 'newspaper' ? 'Newspaper designs' : 'Photo strip designs', true, 'Step 2 of 5 · scroll & tap to choose')}
      <div class="bz-grid"></div>
    </section>`);
    wireBack(el, chooseFormat);
    const grid = el.querySelector('.bz-grid');
    list.forEach((t) => {
      const card = h(`<button class="bz-dcard"><div class="bz-dprev"></div><div class="bz-dname"><b>${t.name}</b><small>${t.slots} photo${t.slots > 1 ? 's' : ''}</small></div></button>`);
      grid.appendChild(card);
      // mount previews lazily as they scroll into view
      const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); previewPhotos(t, state.format).then((p) => mountTemplate(card.querySelector('.bz-dprev'), t, p)); } }, { root: grid, rootMargin: '200px' });
      io.observe(card);
      card.onclick = () => {
        grid.querySelectorAll('.bz-dcard').forEach((c) => c.classList.remove('sel'));
        card.classList.add('sel');
        state.template = t;
        state.photos = Array(t.slots).fill(null);
        state.filter = defaultFilter(state.format, t);
        setTimeout(() => go(chooseMethod), 380);
      };
    });
    return el;
  }

  // ---------- 4. Camera or upload ----------
  function chooseMethod() {
    const t = state.template;
    const el = h(`<section class="bz-method">
      ${header('Your photos', true, `Step 3 of 5 · ${t.name}`)}
      <div class="bz-mprev"></div>
      <p class="bz-mtext">This design needs <b>${t.slots} photo${t.slots > 1 ? 's' : ''}</b>. How would you like to add ${t.slots > 1 ? 'them' : 'it'}?</p>
      <div class="bz-methods">
        <button class="bz-mbtn" data-m="camera">${icon.camera}<b>Take photos</b><small>Use your camera — we’ll ask for permission</small></button>
        <button class="bz-mbtn" data-m="upload">${icon.upload}<b>Upload photos</b><small>Pick from your phone or computer</small></button>
      </div>
    </section>`);
    wireBack(el, chooseDesign);
    previewPhotos(t, state.format).then((p) => mountTemplate(el.querySelector('.bz-mprev'), t, p));
    el.querySelector('[data-m="camera"]').onclick = () => go(cameraView);
    el.querySelector('[data-m="upload"]').onclick = () => go(uploadView);
    return el;
  }

  // shared tray of photo tiles
  function tray(onTap) {
    const wrap = h(`<div class="bz-tray"></div>`);
    const render = () => {
      wrap.innerHTML = '';
      state.photos.forEach((src, i) => {
        const tile = h(`<button class="bz-tile ${src ? 'has' : ''}"><span>${i + 1}</span></button>`);
        if (src) tile.style.backgroundImage = `url(${src})`;
        tile.onclick = () => onTap(i);
        wrap.appendChild(tile);
      });
    };
    render();
    return { el: wrap, render };
  }
  const filled = () => state.photos.every(Boolean);
  const nextIdx = () => state.photos.findIndex((p) => !p);

  // ---------- 5a. Upload ----------
  function uploadView() {
    const el = h(`<section class="bz-upload">
      ${header('Upload photos', true, 'Step 3 of 5 · tap a frame to add a photo')}
      <div class="bz-ubody"></div>
      <div class="bz-actions">
        <button class="bz-btn ghost" data-all>${icon.upload}<span>Choose all at once</span></button>
        <button class="bz-btn" data-next disabled><span>Next</span></button>
      </div>
      <input type="file" accept="image/*" hidden data-one>
      <input type="file" accept="image/*" multiple hidden data-many>
    </section>`);
    wireBack(el, chooseMethod);
    const one = el.querySelector('[data-one]'), many = el.querySelector('[data-many]'), next = el.querySelector('[data-next]');
    let target = 0;
    const tr = tray((i) => { target = i; one.click(); });
    tr.el.classList.add('big', `n${state.photos.length}`);
    el.querySelector('.bz-ubody').appendChild(tr.el);
    const refresh = () => { tr.render(); next.disabled = !filled(); };
    one.onchange = async () => { const f = one.files[0]; one.value = ''; if (f) { state.photos[target] = await toPhotoURL(f); refresh(); } };
    many.onchange = async () => {
      const files = [...many.files]; many.value = '';
      for (const f of files) { let i = nextIdx(); if (i < 0) break; state.photos[i] = await toPhotoURL(f); }
      refresh();
    };
    el.querySelector('[data-all]').onclick = () => many.click();
    next.onclick = () => go(filterView);
    refresh();
    return el;
  }

  // ---------- 5b. Camera ----------
  function stopCamera() {
    state.stream?.getTracks().forEach((t) => t.stop());
    state.stream = null;
  }
  function cameraView() {
    const el = h(`<section class="bz-camera">
      ${header('Strike a pose', true, 'Step 3 of 5')}
      <div class="bz-cam">
        <video playsinline muted autoplay></video>
        <canvas class="bz-cam-cv"></canvas>
        <div class="bz-count"></div>
        <div class="bz-flash"></div>
        <div class="bz-cam-msg">Allow camera access to start…</div>
        <div class="bz-guide"></div>
      </div>
      <div class="bz-cam-foot">
        <div class="bz-trayslot"></div>
        <div class="bz-actions">
          <button class="bz-shutter" data-shoot aria-label="Take photo"><span></span></button>
          <button class="bz-btn" data-next disabled><span>Next</span></button>
        </div>
      </div>
    </section>`);
    wireBack(el, chooseMethod);
    const video = el.querySelector('video'), msg = el.querySelector('.bz-cam-msg'), count = el.querySelector('.bz-count'), flash = el.querySelector('.bz-flash');
    const shoot = el.querySelector('[data-shoot]'), next = el.querySelector('[data-next]');
    let target = nextIdx() < 0 ? 0 : nextIdx(), busy = false;
    const tr = tray((i) => { target = i; tr.render(); markTarget(); });
    el.querySelector('.bz-trayslot').appendChild(tr.el);
    const markTarget = () => tr.el.querySelectorAll('.bz-tile').forEach((t, i) => t.classList.toggle('target', i === target));
    markTarget();

    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => { state.stream = s; video.srcObject = s; video.play().catch(() => {}); msg.remove(); mirrorToCanvas(); })
      .catch(() => {
        msg.innerHTML = `Camera unavailable or permission denied.<br><button class="bz-btn ghost small" data-up>${icon.upload}<span>Upload photos instead</span></button>`;
        msg.querySelector('[data-up]').onclick = () => go(uploadView);
      });

    // iOS Safari paints a <video> inside a CSS-3D transform as black, so the live preview is
    // copied onto a canvas every frame (canvases render fine there). The video stays as the source.
    const cv = el.querySelector('.bz-cam-cv'), cg = cv.getContext('2d');
    function mirrorToCanvas() {
      const cam = cv.parentElement;
      const draw = () => {
        if (!el.isConnected || !state.stream) return;
        requestAnimationFrame(draw);
        const vw = video.videoWidth, vh = video.videoHeight;
        if (!vw) return;
        const W = Math.round(cam.clientWidth * 1.5), H = Math.round(cam.clientHeight * 1.5);
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s;
        cg.drawImage(video, (W - dw) / 2, (H - dh) / 2, dw, dh);
      };
      requestAnimationFrame(draw);
    }

    async function countdown() {
      for (const n of [3, 2, 1]) {
        count.textContent = n; count.classList.remove('pop'); void count.offsetWidth; count.classList.add('pop');
        await new Promise((r) => setTimeout(r, 850));
      }
      count.textContent = '';
    }
    shoot.onclick = async () => {
      if (busy || !state.stream || !video.videoWidth) return;
      busy = true; shoot.disabled = true;
      // shoot every empty frame in a row, like a real booth (or just the selected one when retaking)
      const retake = !!state.photos[target];
      do {
        await countdown();
        flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
        const cam = video.parentElement, aspect = cam.clientWidth / cam.clientHeight;
        tr.el.style.setProperty('--tile-ar', aspect);
        state.photos[target] = await toPhotoURL(video, { mirror: true, aspect });
        tr.render();
        tr.el.children[target]?.classList.add('just');
        const n = nextIdx();
        if (retake || n < 0) break;
        target = n; markTarget();
        await new Promise((r) => setTimeout(r, 700));
      } while (true);
      if (nextIdx() >= 0) target = nextIdx();
      markTarget();
      next.disabled = !filled();
      busy = false; shoot.disabled = false;
    };
    next.onclick = () => { stopCamera(); go(filterView); };
    next.disabled = !filled();
    return el;
  }

  // ---------- 6. Filters (+ retake) ----------
  const filterCache = new Map();
  function filtered(id) {
    const key = id + '|' + state.photos.join('|');
    if (!filterCache.has(key)) filterCache.set(key, Promise.all(state.photos.map((p) => filterPhoto(p, id))));
    return filterCache.get(key);
  }
  function filterView() {
    const t = state.template;
    state.filter = state.filter || defaultFilter(state.format, t);
    const el = h(`<section class="bz-filter">
      ${header('Pick a filter', true, 'Step 4 of 5')}
      <div class="bz-pbox"></div>
      <div class="bz-filters"></div>
      <div class="bz-actions">
        <button class="bz-btn ghost" data-retake>${icon.retake}<span>Retake</span></button>
        <button class="bz-btn" data-next><span>Next</span></button>
      </div>
    </section>`);
    wireBack(el, chooseMethod);
    const box = el.querySelector('.bz-pbox'), row = el.querySelector('.bz-filters');
    let mounted = null, token = 0;
    const show = async (id) => {
      const my = ++token;
      const photos = await filtered(id);
      if (my !== token) return;
      const old = mounted;
      mounted = mountTemplate(box, t, photos);
      if (old) setTimeout(() => old.iframe.remove(), 500);
    };
    FILTERS.forEach((f) => {
      const chip = h(`<button class="bz-chip ${f.id === state.filter ? 'sel' : ''}"><div class="bz-chip-img"></div><span>${f.name}</span></button>`);
      filterPhoto(state.photos[0], f.id, 260).then((u) => { chip.firstElementChild.style.backgroundImage = `url(${u})`; });
      chip.onclick = () => {
        if (state.filter === f.id) return;
        state.filter = f.id;
        row.querySelectorAll('.bz-chip').forEach((c) => c.classList.toggle('sel', c === chip));
        show(f.id);
      };
      row.appendChild(chip);
    });
    show(state.filter);
    el.querySelector('[data-retake]').onclick = () => go(chooseMethod);
    el.querySelector('[data-next]').onclick = () => go(preview);
    return el;
  }

  // ---------- 7. Print ----------
  function preview() {
    const t = state.template;
    const el = h(`<section class="bz-preview">
      ${header('Your print', true, 'Step 5 of 5 · looking good!')}
      <div class="bz-pbox"></div>
      <div class="bz-actions">
        <button class="bz-btn ghost" data-backf>${icon.back}<span>Back</span></button>
        <button class="bz-btn" data-print>${icon.print}<span>Print</span></button>
      </div>
    </section>`);
    wireBack(el, filterView);
    let photos = [];
    filtered(state.filter).then((p) => { photos = p; mountTemplate(el.querySelector('.bz-pbox'), t, p); });
    el.querySelector('[data-backf]').onclick = () => go(filterView);
    el.querySelector('[data-print]').onclick = () => { go(printing); onPrint?.({ template: t, photos, filter: state.filter, format: state.format }); };
    return el;
  }

  // ---------- 8. Printing (the print animation comes next) ----------
  function printing() {
    const el = h(`<section class="bz-printing">
      <div class="bz-spinner"></div>
      <h2>Printing your memories…</h2>
      <p>Your ${state.format === 'newspaper' ? 'newspaper' : 'photo strip'} will slide out of the booth in a moment.</p>
      <button class="bz-btn ghost" data-again>${icon.camera}<span>Start over</span></button>
    </section>`);
    el.querySelector('[data-again]').onclick = () => { state.photos = []; go(welcome); };
    return el;
  }

  go(welcome);
  // debug: ?view=inside&step=format|designs|method|upload|preview[&f=strips&t=0]
  const q = new URLSearchParams(location.search), step = q.get('step');
  if (step) {
    state.format = q.get('f') || 'newspaper';
    state.template = TEMPLATES[state.format][+(q.get('t') || 0)];
    state.photos = Array(state.template.slots).fill(null);
    if (step === 'preview' || step === 'filter') state.photos = samplesFor(state.template);
    if (q.get('fl')) state.filter = q.get('fl');
    go({ format: chooseFormat, designs: chooseDesign, method: chooseMethod, upload: uploadView, preview, filter: filterView, camera: cameraView }[step] || welcome);
  }
  return { element: root, reset: () => { stopCamera(); go(welcome); }, stop: stopCamera };
}
