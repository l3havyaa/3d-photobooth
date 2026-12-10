// Photo filters applied pixel-by-pixel (works in every browser, unlike canvas ctx.filter on Safari).

export const FILTERS = [
  { id: 'color', name: 'Colour' },
  { id: 'bw', name: 'Black & White' },
  { id: 'grain', name: 'Grainy B&W' },
  { id: 'film', name: 'Booth Film' },
  { id: 'sepia', name: 'Vintage Sepia' },
];

// seeded noise so the grain looks the same every time you re-select a filter
function noise(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5; }
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

function apply(id, img) {
  const d = img.data, w = img.width, h = img.height, n = noise(1234);
  const cx = w / 2, cy = h / 2, maxR = Math.hypot(cx, cy);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (id === 'bw') {
      const v = clamp((lum - 128) * 1.12 + 128);
      r = g = b = v;
    } else if (id === 'grain') {
      const v = clamp((lum - 128) * 1.28 + 122 + n() * 46);
      r = g = b = v;
    } else if (id === 'sepia') {
      // old coffee-paper print: luminance mapped from dark espresso (#2b1d10) to cream (#efd9b0)
      let v = clamp((lum - 128) * 1.08 + 124 + n() * 10) / 255;
      const x = p % w, y = (p / w) | 0; v *= 1 - 0.22 * Math.pow(Math.hypot(x - cx, y - cy) / maxR, 2.4);
      r = 43 + (239 - 43) * v; g = 29 + (217 - 29) * v; b = 16 + (176 - 16) * v;
    } else if (id === 'film') {
      // faded photobooth colour print: lower exposure, lifted blacks, ashy-warm tint, soft grain, vignette
      const sat = 0.62;
      r = lum + (r - lum) * sat; g = lum + (g - lum) * sat; b = lum + (b - lum) * sat;
      r = r * 0.86 + 22; g = g * 0.84 + 20; b = b * 0.8 + 24;      // exposure down + faded blacks
      r += 8; g += 2; b -= 6;                                       // warm/ashy cast
      const x = p % w, y = (p / w) | 0, vig = 1 - 0.32 * Math.pow(Math.hypot(x - cx, y - cy) / maxR, 2.2);
      const gr = n() * 22;
      r = clamp(r * vig + gr); g = clamp(g * vig + gr); b = clamp(b * vig + gr);
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  return img;
}

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

/** Returns a blob URL of `src` with the filter applied. maxSide limits work for thumbnails. */
export async function filterPhoto(src, id, maxSide = 1800) {
  if (id === 'color' && maxSide >= 1800) return src;
  const im = await loadImg(src);
  const s = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, c.width, c.height);
  if (id !== 'color') g.putImageData(apply(id, g.getImageData(0, 0, c.width, c.height)), 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
  return URL.createObjectURL(blob);
}
