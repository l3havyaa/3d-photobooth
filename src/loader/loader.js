// ASCII Christmas tree preloader host: puts the canvas on the page and drives the tree,
// preferably in a Web Worker (OffscreenCanvas) so it stays smooth while the 3D city loads.
import { runTree } from './ascii-tree.js';
import { LITE } from '../scene/assets.js';

export function startLoader(root) {
  const cv = document.createElement('canvas');
  cv.className = 'ascii-canvas';
  cv.style.touchAction = 'none';
  root.appendChild(cv);
  const size = () => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio || 1 });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = LITE; // phones: a still tree with falling snow (far lighter than the growing animation)

  let api;
  if (cv.transferControlToOffscreen && typeof Worker !== 'undefined') {
    const worker = new Worker(new URL('./loader.worker.js', import.meta.url), { type: 'module' });
    worker.onerror = (e) => console.warn('ASCII loader worker failed:', e.message);
    const off = cv.transferControlToOffscreen();
    worker.postMessage({ type: 'init', canvas: off, ...size(), reduce, still }, [off]);
    let pending = null;
    worker.onmessage = (e) => {  if (e.data.type === 'snapshot' && pending) { pending(e.data.blob); pending = null; } };
    api = {
      resize: (s) => worker.postMessage({ type: 'resize', ...s }),
      drag: (dx) => worker.postMessage({ type: 'drag', dx }),
      snapshot: () => new Promise((r) => { pending = r; worker.postMessage({ type: 'snapshot' }); }),
      stop: () => worker.postMessage({ type: 'stop' }),
    };
  } else {
    const tree = runTree(cv, { ...size(), reduce, still });
    api = { resize: (s) => tree.resize(s.width, s.height, s.dpr), drag: tree.drag, snapshot: tree.snapshot, stop: tree.stop };
  }

  const onResize = () => api.resize(size());
  addEventListener('resize', onResize);
  let dragX = null;
  cv.addEventListener('pointerdown', (e) => { dragX = e.clientX; cv.setPointerCapture(e.pointerId); cv.classList.add('dragging'); });
  cv.addEventListener('pointermove', (e) => { if (dragX !== null) { api.drag(e.clientX - dragX); dragX = e.clientX; } });
  cv.addEventListener('pointerup', () => { dragX = null; cv.classList.remove('dragging'); });

  return {
    canvas: cv,
    /** PNG object URL of the current frame (used for the split reveal) */
    snapshot: async () => URL.createObjectURL(await api.snapshot()),
    stop() { removeEventListener('resize', onResize); api.stop(); },
  };
}
