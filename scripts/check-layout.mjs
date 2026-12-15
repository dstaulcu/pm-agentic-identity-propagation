import { readFileSync } from 'node:fs';
import { layoutRing, VIEW, RADII, center, configure } from '../src/ring-layout.js';
const d = JSON.parse(readFileSync(new URL('../data/components.json', import.meta.url)));
let bad = 0;
const shown = d.rings.filter((r) => r.show !== false);
configure(shown.length);
shown.forEach((r, i) => {
  const n = d.components.filter((c) => c.ring === r.id).length;
  const pos = layoutRing(i, n);
  pos.forEach((p, k) => {
    if (![p.x, p.y, p.w, p.h].every(Number.isFinite)) { bad++; console.log('NaN', r.id, k); }
    if (p.x - p.w / 2 < 0 || p.x + p.w / 2 > VIEW.w || p.y - p.h / 2 < 0 || p.y + p.h / 2 > VIEW.h) { bad++; console.log('off-canvas', r.id, k, p); }
    const c = center(i); // must sit inside ring i, outside ring i-1 (node centre)
    if (Math.hypot(p.x - c.x, p.y - c.y) > RADII[i]) { bad++; console.log('outside ring', r.id, k); }
    if (i > 0) { const q = center(i - 1); if (Math.hypot(p.x - q.x, p.y - q.y) < RADII[i - 1]) { bad++; console.log('inside inner ring', r.id, k); } }
  });
  const ys = pos.map((p) => p.y), minGap = Math.min(...ys.slice(1).map((y, j) => y - ys[j]));
  console.log(r.id, n, 'min vertical gap', Math.round(minGap));
});
console.log(bad ? `${bad} problems` : 'layout ok');
