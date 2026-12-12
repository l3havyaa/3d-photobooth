// Draws the ASCII tree off the main thread so 3D loading can't make it stutter.
import { runTree } from './ascii-tree.js';

let tree = null;
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') tree = runTree(m.canvas, m);
  else if (m.type === 'resize') tree?.resize(m.width, m.height, m.dpr);
  else if (m.type === 'drag') tree?.drag(m.dx);
  else if (m.type === 'snapshot') self.postMessage({ type: 'snapshot', blob: await tree.snapshot() });
  else if (m.type === 'stop') { tree?.stop(); self.close(); }
};
