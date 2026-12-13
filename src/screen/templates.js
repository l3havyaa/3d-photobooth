// Print templates: where they live, how many photos they take, and how to stamp today's date on them.

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ord = (d) => (d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th');
const pad = (n) => String(n).padStart(2, '0');

export function dateParts(now = new Date()) {
  const d = now.getDate(), m = now.getMonth(), y = now.getFullYear();
  return {
    d, y, day: DAYS[now.getDay()], month: MONTHS[m], mon: MONTHS[m].slice(0, 3),
    dd: pad(d), mm: pad(m + 1), ord: ord(d), time: `${pad(now.getHours())}.${pad(now.getMinutes())}`,
  };
}

// photos: how the template's PHOTOS config takes them -> array | { key } for object configs
// dates: [regex, (parts) => replacement] applied to the raw HTML before it runs
const N = '/assets/prints/newspaper/';
const S = '/assets/prints/strips/';
const yearOnly = (re) => [re, (p, m) => m.replace(/20\d\d/, p.y)];

export const TEMPLATES = {
  newspaper: [
    { id: 'bhavz-press', name: 'The Bhavz Press', file: N + 'bhavz-press.html', slots: 1, photos: { key: 'main' },
      dates: [[/\d{2}\.\d{2}\.20\d\d(?=<br>Christmas Edition)/, (p) => `${p.dd}.${p.mm}.${p.y}`], yearOnly(/Christmas 20\d\d/)] },
    { id: 'hyd-vintage', name: 'Merry Christmas Hyderabad', file: N + '01-hyderabad-christmas-vintage.html', slots: 1, filter: 'sepia',
      dates: [yearOnly(/No\. 20\d\d/)] },
    { id: 'girl-gets-it-all', name: 'The Girl Who Gets It All', file: N + '02-the-girl-who-gets-it-all.html', slots: 5,
      dates: [[/HYDERABAD, [A-Z]+, [A-Z]+ \d{1,2}, 20\d\d/, (p) => `HYDERABAD, ${p.day.toUpperCase()}, ${p.month.toUpperCase()} ${p.d}, ${p.y}`],
        yearOnly(/No\. 20\d\d/), yearOnly(/©20\d\d/)] },
    { id: 'partner-in-crime', name: 'Partner in Crime', file: N + '03-partner-in-crime.html', slots: 4,
      dates: [[/[A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}, Issue/, (p) => `${p.day}, ${p.month} ${p.d}, Issue`]] },
    { id: 'bhavz-news', name: 'Bhavz News', file: N + '04-bhavz-news-charminar.html', slots: 5,
      dates: [yearOnly(/class="yr"><span>20\d\d/)] },
    { id: 'love-times', name: 'The Love Times', file: N + '05-the-love-times.html', slots: 3,
      dates: [[/<span>\d{1,2} [A-Z]+ 20\d\d<\/span>/, (p) => `<span>${p.d} ${p.month.toUpperCase()} ${p.y}</span>`]] },
    { id: 'by-the-besties', name: 'By The Besties', file: N + '06-by-the-besties.html', slots: 3,
      dates: [yearOnly(/\* 15\)">20\d\d<\/span>/)] },
    { id: 'certified-real-one', name: 'Certified Real One', file: N + '07-certified-real-one.html', slots: 1,
      dates: [[/class="r">[A-Z][a-z]+day<br>\d{1,2} [A-Z][a-z]+/, (p) => `class="r">${p.day}<br>${p.d} ${p.month}`]] },
    { id: 'music-issue', name: 'The Bhavz Beat', file: N + '09-music-issue-newspaper.html', slots: 2,
      dates: [[/<span>\d{1,2} [A-Z]+ 20\d\d<\/span>/, (p) => `<span>${p.d} ${p.month.toUpperCase()} ${p.y}</span>`]] },
    { id: 'birthday-post', name: 'The Birthday Post', file: N + '12-the-birthday-post.html', slots: 2,
      dates: [[/\d{1,2} [A-Z][a-z]+ 20\d\d/g, (p) => `${p.d} ${p.month} ${p.y}`]] },
    { id: 'moments-made-here', name: 'Moments Made Here', file: N + '18-moments-made-here.html', slots: 1, filter: 'color',
      dates: [[/id="dt">[^<]*</, (p) => `id="dt">${p.d} ${p.mon} ${p.y}<`], [/DECEMBER EDITION/, (p) => `${p.month.toUpperCase()} EDITION`]] },
    { id: 'song-feature', name: 'Your Favourite Song', file: N + '19-song-feature-newspaper.html', slots: 4, filter: 'color', dates: [] },
    { id: 'old-city', name: 'Tales From The Old City', file: N + '20-tales-from-the-old-city.html', slots: 5,
      dates: [[/class="date">[^<]*</, (p) => `class="date">${p.y}/${p.mm}/${p.dd}<`]] },
    { id: 'daily-quote', name: 'Daily Quote', file: N + '21-daily-quote-main-character.html', slots: 3,
      dates: [[/<span>\d{1,2} [A-Z]{3} 20\d\d<\/span>/, (p) => `<span>${p.d} ${p.mon.toUpperCase()} ${p.y}</span>`]] },
  ],
  strips: [
    { id: 'christmas-strip', name: 'Christmas Classic', file: S + 'christmas-photo-strip.html', slots: 3, dates: [] },
    { id: 'red-sleigh-strip', name: 'Red Sleigh', file: S + 'red-sleigh-strip.html', slots: 3, photos: { key: 'strip' }, dates: [] },
    { id: 'gold-gifts-strip', name: 'White & Gold', file: S + 'gold-gifts-strip.html', slots: 3, photos: { key: 'strip' },
      dates: [[/DATE_TEXT = "[^"]*"/, (p) => `DATE_TEXT = "${p.d} ${p.mon.toUpperCase()} ${p.y}"`]] },
    { id: 'movie-ticket', name: 'Movie Ticket', file: S + '13-movie-ticket-strip.html', slots: 4,
      dates: [[/[A-Z][a-z]+day, [A-Z][a-z]{2} \d{1,2}<sup>[a-z]{2}<\/sup>/g, (p) => `${p.day}, ${p.mon} ${p.d}<sup>${p.ord}</sup>`],
        [/TIME="[\d.]+"/, (p) => `TIME="${p.time}"`], [/id="time">[\d.]+</, (p) => `id="time">${p.time}<`]] },
    { id: 'lace-pink', name: 'Lace · Pink Stripes', file: S + '08-lace-strip-pink-stripes.html', slots: 4, dates: [] },
    { id: 'lace-cream', name: 'Lace · Cream Corduroy', file: S + '10-lace-strip-cream-corduroy.html', slots: 4, dates: [] },
    { id: 'capture-story', name: 'Capture Your Story', file: S + '11-capture-your-story-strips.html', slots: 6,
      dates: [yearOnly(/<span>SPECIAL EDITION<\/span><span>20\d\d/g)] },
    { id: 'red-sleigh-portrait', name: 'Red Sleigh · Portrait', file: S + 'red-sleigh-portrait.html', slots: 1, photos: { key: 'single' }, dates: [] },
    { id: 'gold-gifts-landscape', name: 'White & Gold · Landscape', file: S + 'gold-gifts-landscape.html', slots: 1, photos: { key: 'landscape' },
      dates: [[/DATE_TEXT = "[^"]*"/, (p) => `DATE_TEXT = "${p.d} ${p.mon.toUpperCase()} ${p.y}"`]] },
    { id: 'polka-lace-initials', name: 'Polka Lace · Initials', file: S + '14-polka-lace-initials-strip.html', slots: 3, filter: 'bw', dates: [] },
    { id: 'polka-floral-lace', name: 'Polka Floral Lace', file: S + '15-polka-floral-lace-strip.html', slots: 4, filter: 'bw', dates: [] },
    { id: 'brown-polka-doily', name: 'Brown Polka Doily', file: S + '16-brown-polka-doily-strip.html', slots: 3, filter: 'bw', dates: [] },
    { id: 'stripes-star-frames', name: 'Striped Star Frames', file: S + '17-stripes-star-frames.html', slots: 3, filter: 'sepia', dates: [] },
    { id: 'birthday-stickers', name: 'Birthday Letter · Snoopy', file: S + '22-birthday-letter-stickers.html', slots: 1, filter: 'bw', dates: [] },
    { id: 'notebook-wishes', name: 'My Wishes For You', file: S + '24-notebook-wishes-polka.html', slots: 1, filter: 'bw', dates: [] },
    { id: 'birthday-polaroid', name: 'Birthday Letter · Polaroid', file: S + '23-birthday-letter-polaroid.html', slots: 3, filter: 'bw', dates: [] },
    // 8-shot film strip: two columns of 4; every frame is replaced by a guest photo
    { ...pose('two-strips-8', 'Double Film Strip · 8 Shots', '2strips.jpg', [1200, 2133], [0, 408, 1073, 1738].flatMap((y, r) => {
      const y1 = [394, 1059, 1724, 2133][r];
      return [[36, y, 583, y1], [626, y, 1167, y1]];
    })), filter: 'sepia', samples: true },
    // Pose-match strips: a picture print with famous poses in one column; people's photos replace the example
    // photos in the other. size = image pixels, rects = [x0, y0, x1, y1] of each photo slot in those pixels.
    pose('pose-meme-reactions', 'Copy the Pose · Reactions', 'pose-1.jpg', [736, 1308], [[369, 7, 736, 309], [369, 338, 736, 640], [369, 669, 736, 971], [369, 1000, 736, 1302]]),
    pose('pose-animal-friends', 'Copy the Pose · Animal Pals', 'pose-2.jpg', [1152, 2048], [[573, 100, 1097, 560], [573, 562, 1097, 1021], [573, 1023, 1097, 1483], [573, 1485, 1097, 1946]]),
    pose('pose-cat-couple', 'Copy the Pose · Cat Couple', 'pose-3.jpg', [736, 981], [[369, 0, 736, 245], [369, 247, 736, 490], [369, 492, 736, 735], [369, 737, 736, 981]]),
    pose('pose-meme-mirror', 'Copy the Pose · Meme Mirror', 'pose-4.jpg', [736, 1005], [[0, 0, 366, 249], [0, 252, 366, 503], [0, 506, 366, 757], [0, 760, 366, 1005]]),
    pose('pose-fox-bunny', 'Copy the Pose · Fox & Bunny', 'pose-5.jpg', [736, 981], [[369, 0, 736, 244], [369, 247, 736, 490], [369, 492, 736, 735], [369, 737, 736, 981]]),
    pose('pose-fox-bunny-2', 'Copy the Pose · Fox & Bunny II', 'pose-6.jpg', [1086, 1448], [[498, 0, 1086, 360], [498, 363, 1086, 720], [498, 724, 1086, 1083], [498, 1086, 1086, 1448]]),
  ],
};

function pose(id, name, img, size, rects) {
  return { id, name, file: S + img, image: true, size, rects, slots: rects.length, dates: [] };
}

/** Picture templates: the artwork with each photo laid over its slot (an empty slot shows the example underneath) */
function imageTemplate(t, list) {
  const [W, H] = t.size;
  const w = Math.min(700, Math.floor(1080 * W / H));
  const pct = (v, of) => `${(v / of) * 100}%`;
  const slots = t.rects.map(([x0, y0, x1, y1], i) => list[i]
    ? `<div class="slot" style="left:${pct(x0, W)};top:${pct(y0, H)};width:${pct(x1 - x0, W)};height:${pct(y1 - y0, H)}"><img src="${list[i]}" alt=""></div>`
    : '').join('');
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
    .card{position:relative;width:${w}px;aspect-ratio:${W}/${H};background:url("${t.file}") center/100% 100% no-repeat}
    .slot{position:absolute;overflow:hidden}
    .slot img{width:100%;height:100%;object-fit:cover;display:block}
  </style></head><body><div class="card">${slots}</div></body></html>`;
}

const cache = new Map();
async function source(file) {
  if (!cache.has(file)) cache.set(file, fetch(file).then((r) => r.text()));
  return cache.get(file);
}

// Injected into every template: no page chrome, no click-to-upload inside the print itself
const FRAME_CSS = `<style id="booth-frame">
  html,body{background:transparent!important;margin:0!important;padding:0!important;min-height:0!important;overflow:hidden!important}
  body{display:block!important}
  body *{cursor:default!important}
  .placeholder,.ph{opacity:.55}
  /* the booth's own filter step decides the look of the photos */
  .slot img,.photo img{filter:none!important}
</style>`;

/** Build the template's HTML with photos filled in and today's date applied */
export async function buildTemplate(t, photos = [], now = new Date()) {
  const list = Array.from({ length: t.slots }, (_, i) => photos[i] || '');
  if (t.image) return imageTemplate(t, list).replace(/<\/head>/i, FRAME_CSS + '</head>');
  let html = await source(t.file);
  const parts = dateParts(now);
  for (const [re, fn] of t.dates) html = html.replace(re, (m) => fn(parts, m));
  html = html.replace(/const PHOTOS\s*=\s*(\[[^\]]*\]|\{[\s\S]*?\});/, (m, original) => {
    if (!t.photos?.key) return `const PHOTOS = ${JSON.stringify(list)};`;
    // object configs: keep the other layout's arrays so the template's own code still finds them
    const fill = { [t.photos.key]: t.photos.key === 'main' ? list[0] : list };
    return `const PHOTOS = Object.assign(${original}, ${JSON.stringify(fill)});`;
  });
  const dir = t.file.slice(0, t.file.lastIndexOf('/') + 1);
  html = html.replace(/<head>/i, `<head><base href="${dir}">`).replace(/<\/head>/i, FRAME_CSS + '</head>');
  return html;
}

/** Render a template into an iframe and scale its printed page to fit the given box */
export function mountTemplate(box, t, photos, { width = 760, height = 1120, onSize } = {}) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('scrolling', 'no');
  iframe.setAttribute('tabindex', '-1');
  iframe.style.cssText = `position:absolute;left:0;top:0;width:${width}px;height:${height}px;border:0;transform-origin:0 0;pointer-events:none;opacity:0;transition:opacity .4s ease`;
  box.appendChild(iframe);
  const fit = () => {
    const doc = iframe.contentDocument;
    if (!doc?.body) return;
    const els = [...doc.body.children].filter((e) => !/SCRIPT|INPUT|STYLE/.test(e.tagName));
    if (!els.length) return;
    let r = els[0].getBoundingClientRect();
    for (const e of els) { const b = e.getBoundingClientRect(); if (b.width * b.height > r.width * r.height) r = b; }
    if (!r.width || !r.height) return;
    onSize?.(r.width, r.height);
    const bw = box.clientWidth, bh = box.clientHeight;
    const s = Math.min(bw / r.width, bh / r.height);
    const ox = (bw - r.width * s) / 2 - r.left * s, oy = (bh - r.height * s) / 2 - r.top * s;
    iframe.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
    iframe.style.opacity = 1;
  };
  iframe.addEventListener('load', () => {
    const doc = iframe.contentDocument;
    (doc.fonts?.ready || Promise.resolve()).then(() => { fit(); setTimeout(fit, 250); setTimeout(fit, 900); });
  });
  buildTemplate(t, photos).then((html) => { iframe.srcdoc = html; });
  return { iframe, refit: fit };
}
