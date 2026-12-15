// Geometry for the nested, left-tangent circles of the framework diagram.
// configure(k) re-fits the layout to the k visible rings, so hiding rings recovers the space.
const PRESETS = { 3: [300, 425, 545], 4: [210, 340, 460, 580], 5: [150, 275, 410, 545, 680] };
export let RADII = PRESETS[5];
export const X0 = 20;
let CY = 700;
export let VIEW = { w: 1420, h: 1400 };
const rad = (d) => (d * Math.PI) / 180;
export const center = (i) => ({ x: X0 + RADII[i], y: CY });

export function configure(k) {
  RADII = PRESETS[k] || Array.from({ length: k }, (_, j) => Math.round(680 * (0.45 + 0.55 * (k === 1 ? 1 : j / (k - 1)))));
  const R = RADII[RADII.length - 1];
  CY = R + 20;
  VIEW = { w: X0 + 2 * R + 20, h: 2 * R + 40 };
}

// Place n nodes inside the crescent between ring i-1 and ring i (ring 0 = full disc).
export function layoutRing(i, n) {
  const c = center(i), R = RADII[i];
  const nodes = [];
  if (i === 0) {
    const two = n > 8, rows = two ? Math.ceil(n / 2) : n;
    const gap = Math.min(70, (R * 1.55) / Math.max(rows, 1));
    const w = two ? Math.min(180, R * 0.7) : 190, h = Math.max(26, Math.min(52, gap - 5));
    for (let k = 0; k < n; k++) {
      const col = two ? k % 2 : 0, row = two ? Math.floor(k / 2) : k;
      nodes.push({ x: c.x + 5 + (two ? (col ? 1 : -1) * (w / 2 + 3) : 0), y: c.y + (row - (rows - 1) / 2) * gap, w, h });
    }
    return nodes;
  }
  const p = center(i - 1), r = RADII[i - 1];
  const span = Math.sin(rad(i >= 2 && i === RADII.length - 1 ? 78 : 70));
  for (let k = 0; k < n; k++) {
    // even vertical spacing (not even angles) so notes do not bunch up near the top and bottom
    const th = Math.asin(n === 1 ? 0 : -span + (2 * span * k) / (n - 1));
    const dx = Math.cos(th), dy = Math.sin(th);
    const fx = c.x - p.x, fy = c.y - p.y;
    const b = fx * dx + fy * dy, cc = fx * fx + fy * fy - r * r;
    const disc = b * b - cc;
    const tIn = disc > 0 ? -b + Math.sqrt(disc) : 0;
    const tOut = R;
    const thick = tOut - tIn;
    const mid = (tIn + tOut) / 2;
    const w = Math.max(100, Math.min(190, thick - 16));
    nodes.push({ x: c.x + dx * mid, y: c.y + dy * mid, w, h: 46 });
  }
  const gaps = nodes.slice(1).map((p, j) => p.y - nodes[j].y);
  const h = Math.max(26, Math.min(46, Math.min(...gaps, 99) - 4));
  nodes.forEach((p) => { p.h = h; });
  return nodes;
}

export function wrap(label, w) {
  const max = Math.max(10, Math.floor(w / 7.3));
  const words = label.split(' '), lines = [];
  let cur = '';
  for (const wd of words) {
    if ((cur + ' ' + wd).trim().length > max && cur) { lines.push(cur); cur = wd; } else cur = (cur + ' ' + wd).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}
