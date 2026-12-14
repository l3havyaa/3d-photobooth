// Full-screen view of the finished print: it flies from the booth's slot to the centre,
// then offers delivery through Blinkit's print store (which needs the print as a file).
import { toCanvas } from 'html-to-image';
import { mountTemplate } from './screen/templates.js';

// Safari can't paint SVG images nested inside the SVG snapshot html-to-image makes, so it silently
// drops any background that uses one (e.g. the paper-noise texture) and the print comes out black.
// Swap those for PNG copies while exporting; returns a function that puts the originals back.
const pngCache = new Map();
function svgToPng(url) {
  if (!pngCache.has(url)) pngCache.set(url, new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || 300; c.height = img.naturalHeight || 300;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      try { res(c.toDataURL('image/png')); } catch { res('none'); }
    };
    img.onerror = () => res('none');
    img.src = url;
  }));
  return pngCache.get(url);
}
async function flattenSvgBackgrounds(root) {
  const win = root.ownerDocument.defaultView, undo = [];
  for (const el of [root, ...root.querySelectorAll('*')]) {
    const bg = win.getComputedStyle(el).backgroundImage;
    if (!bg.includes('data:image/svg')) continue;
    const urls = [...bg.matchAll(/url\("(data:image\/svg[^"]*)"\)/g)].map((m) => m[1]);
    let out = bg;
    for (const u of urls) { const png = await svgToPng(u); out = out.replace(`url("${u}")`, png === 'none' ? 'none' : `url("${png}")`); }
    undo.push([el, el.style.backgroundImage]);
    el.style.backgroundImage = out;
  }
  return () => undo.forEach(([el, v]) => { el.style.backgroundImage = v; });
}

// html-to-image can't read Google Fonts' cross-origin stylesheets, so the export falls back to
// default fonts (and headlines overflow). Fetch them ourselves and inline the latin font files.
const fontCache = new Map();
const toDataURL = (blob) => new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
function googleFontCSS(href) {
  if (!fontCache.has(href)) fontCache.set(href, (async () => {
    const css = await (await fetch(href)).text();
    const blocks = css.split(/(?=\/\* [\w-]+ \*\/)/).filter((b) => b.startsWith('/* latin */'));
    return (await Promise.all(blocks.map(async (b) => {
      const m = b.match(/url\((https:[^)]+)\)/);
      if (!m) return b;
      const data = await toDataURL(await (await fetch(m[1])).blob());
      return b.replace(m[1], data);
    }))).join('\n');
  })().catch(() => ''));
  return fontCache.get(href);
}
async function embeddedFontCSS(doc) {
  const hrefs = new Set([...doc.documentElement.outerHTML.matchAll(/https:\/\/fonts\.googleapis\.com\/css2?\?[^"')\s]+/g)].map((m) => m[0].replace(/&amp;/g, '&')));
  return (await Promise.all([...hrefs].map(googleFontCSS))).join('\n');
}

/**
 * Draw a mounted print template (its iframe) to a canvas. Phones (iOS Safari especially) cap canvas
 * memory, so the pixel ratio is limited by area and retried smaller if the browser still refuses.
 */
export async function rasterizeTemplate(iframe, maxArea = 12e6, maxRatio = 3) {
  const doc = iframe.contentDocument;
  await doc.fonts?.ready;
  const els = [...doc.body.children].filter((e) => !/SCRIPT|INPUT|STYLE/.test(e.tagName));
  const main = els.reduce((a, e) => { const r = e.getBoundingClientRect(), b = a.getBoundingClientRect(); return r.width * r.height > b.width * b.height ? e : a; });
  const { width, height } = main.getBoundingClientRect();
  const top = Math.min(maxRatio, Math.sqrt(maxArea / (width * height)));
  const [restore, fontEmbedCSS] = await Promise.all([flattenSvgBackgrounds(main), embeddedFontCSS(doc)]);
  try {
    // paper-coloured fallback so a dropped background can never come out black
    const backgroundColor = doc.defaultView.getComputedStyle(doc.body).backgroundColor;
    let lastErr;
    for (const ratio of [top, top * 0.66, top * 0.45]) {
      try {
        const opts = { pixelRatio: ratio, backgroundColor, fontEmbedCSS };
        await toCanvas(main, opts); // first pass warms WebKit's image cache (else images come out blank)
        const canvas = await toCanvas(main, opts);
        if (canvas.width && canvas.height) return canvas;
        lastErr = new Error('empty canvas');
      } catch (err) { lastErr = err; }
    }
    throw lastErr;
  } finally { restore(); }
}

const BLINKIT_PRINT = 'https://blinkit.com/print';

export function openPrintView(job, fromRect, aspect) {
  const strip = job.format === 'strips';
  const ov = document.createElement('div');
  ov.className = 'pv';
  ov.innerHTML = `
    <div class="pv-bg"></div>
    <div class="pv-stage"><div class="pv-sheet"></div></div>
    <div class="pv-panel">
      <p class="pv-title">Your ${strip ? 'photo strip' : 'newspaper'} is ready</p>
      <p class="pv-sub">Get a real copy delivered to your door with Blinkit</p>
      <div class="pv-actions">
        <button class="pv-btn" data-deliver>Get it delivered</button>
        <button class="pv-btn ghost" data-save>Save image</button>
      </div>
      <p class="pv-note" hidden></p>
    </div>
    <div class="pv-guide" hidden>
      <p class="pv-title">Get it delivered with Blinkit</p>
      <p class="pv-sub">Printed on good quality glossy photo paper and brought to your doorstep</p>
      <ol class="pv-steps">
        <li><b>Download your print</b> using the button below.</li>
        <li><b>Open Blinkit</b> and tap <b>Print</b> in the bottom bar.</li>
        <li>In the Print Store, tap <b>Photos</b>. It prints on glossy photo paper and lets you crop and edit.</li>
        <li><b>Upload your image</b> there and get it delivered to your doorstep.</li>
      </ol>
      <div class="pv-actions">
        <button class="pv-btn ghost pv-dl" data-dl><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg><span>Download</span></button>
        <button class="pv-btn pv-go" data-go><span>Blinkit store</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button>
      </div>
      <p class="pv-note pv-gnote" hidden></p>
      <button class="pv-back" data-back>‹ Back</button>
    </div>
    <button class="pv-close" aria-label="Close">×</button>`;
  document.body.appendChild(ov);

  // size the sheet to fit the screen, keeping the print's proportions
  const sheet = ov.querySelector('.pv-sheet');
  const maxH = innerHeight * 0.66, maxW = innerWidth * 0.86;
  let w = maxH / aspect, h = maxH;
  if (w > maxW) { w = maxW; h = w * aspect; }
  sheet.style.width = w + 'px'; sheet.style.height = h + 'px';
  const m = mountTemplate(sheet, job.template, job.photos);

  // FLIP: start exactly where the paper hangs in 3D, then glide to the centre
  const to = sheet.getBoundingClientRect();
  const sx = fromRect.width / to.width, dx = fromRect.left + fromRect.width / 2 - (to.left + to.width / 2), dy = fromRect.top + fromRect.height / 2 - (to.top + to.height / 2);
  sheet.style.transform = `translate(${dx}px, ${dy}px) scale(${sx})`;
  requestAnimationFrame(() => requestAnimationFrame(() => { ov.classList.add('in'); sheet.style.transform = ''; }));

  const note = ov.querySelector('.pv-note');
  const say = (t) => { note.hidden = false; note.textContent = t; };
  // Render the print to a PNG blob (see rasterizeTemplate for the canvas limits)
  let pngJob = null;
  function makePng() {
    pngJob ??= rasterizeTemplate(m.iframe).then((canvas) => new Promise((res, rej) => canvas.toBlob((b) => (b && b.size > 1000 ? res(b) : rej(new Error('empty canvas'))), 'image/png')));
    pngJob.catch(() => { pngJob = null; }); // allow a fresh attempt next time
    return pngJob;
  }
  setTimeout(() => makePng().catch(() => {}), 1200); // start early so the button feels instant

  async function save() {
    const blob = await makePng();
    const name = `bhavz-${strip ? 'photo-strip' : 'newspaper'}.png`;
    const file = new File([blob], name, { type: 'image/png' });
    // Phones: the share sheet offers "Save Image" straight to the photo library
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ files: [file] }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  ov.querySelector('[data-save]').onclick = async (e) => {
    e.target.disabled = true; say('Preparing your image…');
    try { await save(); say('Saved!'); } catch (err) { console.error('print export failed', err); say('Could not save the image, please try again.'); }
    e.target.disabled = false;
  };
  // "Get it delivered" opens the Blinkit guide in place of the panel
  const panel = ov.querySelector('.pv-panel'), guide = ov.querySelector('.pv-guide'), gnote = ov.querySelector('.pv-gnote');
  const showGuide = (on) => { panel.hidden = on; guide.hidden = !on; ov.classList.toggle('guiding', on); };
  ov.querySelector('[data-deliver]').onclick = () => showGuide(true);
  ov.querySelector('[data-back]').onclick = () => showGuide(false);
  ov.querySelector('[data-dl]').onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true;
    gnote.hidden = false; gnote.textContent = 'Preparing your image…';
    try { await save(); gnote.textContent = 'Downloaded! Now upload it in Blinkit → Print → Photos.'; }
    catch (err) { console.error('print export failed', err); gnote.textContent = 'Could not save the image, please try again.'; }
    b.disabled = false;
  };
  ov.querySelector('[data-go]').onclick = () => { if (!window.open(BLINKIT_PRINT, '_blank', 'noopener')) location.href = BLINKIT_PRINT; };
  const close = () => { ov.classList.remove('in'); ov.classList.add('out'); setTimeout(() => ov.remove(), 450); };
  ov.querySelector('.pv-close').onclick = close;
  ov.querySelector('.pv-bg').onclick = close;
}
