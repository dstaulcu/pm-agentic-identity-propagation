// Board code from dstaulcu/pm-agentic-ai-framework. Changes here: section order from data.groups, stacked Wall rings from rings[].stack, own localStorage keys.
import { RADII, VIEW, center, layoutRing, wrap, configure } from './ring-layout.js';

const [data, issueData, journey, survey, surveySum] = await Promise.all([
  fetch('data/components.json').then((r) => r.json()),
  fetch('data/issues.json').then((r) => r.json()).catch(() => ({ issues: [] })),
  fetch('data/journey.json').then((r) => r.json()).catch(() => ({ stages: [] })),
  fetch('data/survey.json').then((r) => r.json()).catch(() => null),
  fetch('data/survey-summary.json').then((r) => r.json()).catch(() => null),
]);
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
};
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === 'class' ? (e.className = v) : e.setAttribute(k, v);
  kids.flat().forEach((k) => e.append(k));
  return e;
};

const MATURITY = ['Unassessed', 'Idea / prototype', 'Pilot / partial', 'Production'];
const MCOL = ['#64748b', '#ffb020', '#5b8cff', '#4ade80']; // status stamp: unassessed, prototype, pilot, production
const WCOL = ['#64748b', '#ffb020', '#ff7a3d', '#ff3d71'];
const GCOL = ['#4ade80', '#ffb020', '#ff7a3d', '#ff3d71']; // gap = target - maturity
const saved = (() => { try { return JSON.parse(localStorage.getItem('aip') || '{}'); } catch { return {}; } })();
const persist = () => { try { localStorage.setItem('aip', JSON.stringify({ view: state.view, mode: state.mode })); } catch { /* storage blocked */ } };
const state = { view: ['diagram', 'glossary'].includes(saved.view) ? saved.view : 'wall', mode: ['maturity', 'gap', 'work'].includes(saved.mode) ? saved.mode : 'maturity', ring: '', group: '', q: '', sel: null, step: 0, stage: null };

const issuesBy = {};
for (const i of issueData.issues) for (const id of i.components) (issuesBy[id] ||= []).push(i);
const openCount = (id) => (issuesBy[id] || []).filter((i) => i.state === 'open').length;
// Maturity is derived: the highest maturity:N label among a component's CLOSED issues, or its baseline in components.json if higher.
// c.next = the open issue that would take it to the next level (lowest N above the current level).
for (const c of data.components) {
  const mine = issuesBy[c.id] || [], done = mine.filter((i) => i.state === 'closed' && i.maturity != null);
  c.base = c.maturity;
  c.maturity = Math.max(c.base, ...done.map((i) => i.maturity));
  c.evidence = done.filter((i) => i.maturity > c.base).sort((a, b) => b.maturity - a.maturity);
  c.next = mine.filter((i) => i.state === 'open' && i.maturity != null && i.maturity > c.maturity).sort((a, b) => a.maturity - b.maturity)[0] || null;
}
const ringOf = Object.fromEntries(data.rings.map((r) => [r.id, r]));
const isShown = (r) => r.show !== false;
const live = data.components.filter((c) => isShown(ringOf[c.ring]));
const targetOf = (c) => c.target ?? 3;
const gapOf = (c) => Math.max(0, targetOf(c) - c.maturity);
const compById = Object.fromEntries(data.components.map((c) => [c.id, c]));
// repo base for "new issue" links, taken from the synced issue URLs (works for github.com and GHES)
const repoBase = issueData.repo || (issueData.issues[0]?.url.match(/^(.*?)(?:\/-)?\/issues\/\d+/) || [])[1] || '';
// every repo link goes through here: GitLab puts /-/ before blob, tree and issues
const provider = /\/-\/issues\/\d+/.test(issueData.issues[0]?.url || '') ? 'gitlab' : 'github';
const fileUrl = (p, tree) => `${repoBase}${provider === 'gitlab' ? '/-' : ''}/${tree ? 'tree' : 'blob'}/HEAD/${p}`;
const surveyUrl = (scope) => provider === 'gitlab' ? `${repoBase}/-/issues/new?issuable_template=survey-${scope}` : `${repoBase}/issues/new?template=survey-${scope}.yml`;
const newIssueUrl = (c) => {
  if (!repoBase) return '';
  const labels = ['component:' + c.id, ...(c.maturity < 3 ? ['maturity:' + (c.maturity + 1)] : [])];
  return provider === 'gitlab' ? `${repoBase}/-/issues/new?issue%5Btitle%5D=${encodeURIComponent(c.label + ': ')}&issue%5Bdescription%5D=${encodeURIComponent('/label ' + labels.map((l) => `~"${l}"`).join(' ') + '\n')}`
    : `${repoBase}/issues/new?labels=${encodeURIComponent(labels.join(','))}&title=${encodeURIComponent(c.label + ': ')}`;
};

// ---- journey readiness: which stage are we in, and what should we do next
const stages = journey.stages.map((st) => {
  const need = st.need ?? 2, cs = (st.components || []).map((id) => compById[id]).filter(Boolean);
  const pct = cs.length ? cs.reduce((s, c) => s + Math.min(c.maturity, need) / need, 0) / cs.length : 1;
  return { st, cs, need, pct, done: pct >= 1 };
});
const firstOpen = stages.findIndex((s) => !s.done), curIdx = firstOpen < 0 ? stages.length - 1 : firstOpen, cur = stages[curIdx];
const scored = stages.filter((s) => s.cs.length);
const overall = scored.length ? Math.round((scored.reduce((s, x) => s + x.pct, 0) / scored.length) * 100) : 0;
function bets() {
  const inCur = new Set(cur ? cur.cs.filter((c) => c.maturity < cur.need).map((c) => c.id) : []);
  const next = new Set(stages[curIdx + 1]?.cs.map((c) => c.id) || []);
  return live.filter((c) => gapOf(c) > 0).map((c) => {
    const why = [`${gapOf(c)} step${gapOf(c) > 1 ? 's' : ''} to target`];
    let s = gapOf(c) * 2;
    if (!c.next && !openCount(c.id)) { s += 1; why.push('no open work'); } else if (!c.next) { s += 1; why.push('open work does not advance maturity'); }
    if (inCur.has(c.id)) { s += 4; why.push('holds up the current stage'); } else if (next.has(c.id)) { s += 1; why.push('next stage'); }
    return { c, s, why: why.join(', ') };
  }).sort((x, y) => y.s - x.s || x.c.label.localeCompare(y.c.label)).slice(0, 3);
}

function fillFor(c) {
  if (state.mode === 'gap') return GCOL[Math.min(3, gapOf(c))];
  if (state.mode === 'maturity') return MCOL[c.maturity] ?? MCOL[0];
  return WCOL[Math.min(3, openCount(c.id))];
}
// Text a search matches: label, id, description and tags (with or without the #).
const searchText = (c) => `${c.label} ${c.id} ${c.description || ''} ${(c.tags || []).map((t) => `${t} #${t}`).join(' ')}`.toLowerCase();
function visible(c) {
  if (state.ring && c.ring !== state.ring) return false;
  if (state.group && c.group !== state.group) return false;
  if (state.q && !searchText(c).includes(state.q)) return false;
  if (state.stage != null && !stages[state.stage].cs.includes(c)) return false;
  return true;
}

// ---- diagram
const rings = data.rings.filter(isShown);
configure(rings.length);
const svg = el('svg', { viewBox: `0 0 ${VIEW.w} ${VIEW.h}`, role: 'img', preserveAspectRatio: 'xMidYMid meet' });
const ringBounds = {};
[...rings].reverse().forEach((r, ri) => {
  const i = rings.length - 1 - ri, c = center(i);
  svg.append(el('circle', { cx: c.x, cy: c.y, r: RADII[i], class: 'ring', style: `--c:${r.color}`, 'data-ring': r.id }));
});
rings.forEach((r, i) => { // ring titles along the tangent point at the top of each crescent
  const c = center(i);
  const t = el('text', { x: c.x + RADII[i] * 0.02, y: c.y - RADII[i] + 22, class: 'ringlabel', fill: r.color, 'text-anchor': 'middle' }, r.label);
  svg.append(t);
});
const nodeEls = {};
let ni = 0, gi = 0;
rings.forEach((r, i) => {
  const comps = data.components.filter((c) => c.ring === r.id);
  const pos = layoutRing(i, comps.length);
  ringBounds[r.id] = pos.reduce((b, p) => ({ x0: Math.min(b.x0, p.x - p.w / 2), y0: Math.min(b.y0, p.y - p.h / 2), x1: Math.max(b.x1, p.x + p.w / 2), y1: Math.max(b.y1, p.y + p.h / 2) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
  comps.forEach((c, k) => {
    const p = pos[k];
    const g = el('g', { class: 'node', tabindex: 0, role: 'button', 'aria-label': c.label, 'data-id': c.id, style: `--c:${r.color};--i:${ni++}`, transform: `translate(${p.x - p.w / 2},${p.y - p.h / 2})` });
    g.append(el('rect', { width: p.w, height: p.h, rx: 6, class: 'tile' }));
    g.append(el('circle', { class: 'stamp', cx: 9, cy: p.h - 8, r: 5.5 }));
    const lines = wrap(c.label, p.w).slice(0, p.h < 40 ? 2 : 3), lh = 15.5, y0 = p.h / 2 - ((lines.length - 1) * lh) / 2 + 4;
    lines.forEach((ln, li) => g.append(el('text', { x: p.w / 2, y: y0 + li * lh, 'text-anchor': 'middle' }, ln)));
    const badge = el('g', { class: 'badge' });
    badge.append(el('circle', { cx: p.w - 4, cy: 4, r: 9 }), el('text', { x: p.w - 4, y: 8, 'text-anchor': 'middle' }, '0'));
    g.append(badge);
    g.addEventListener('click', () => select(c.id));
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(c.id); } });
    svg.append(g); nodeEls[c.id] = g;
  });
});
document.getElementById('diagram').append(svg);

// ---- zoom / pan (readable on small screens and projectors)
const dia = document.getElementById('diagram');
let vb = { x: 0, y: 0, w: VIEW.w, h: VIEW.h };
const applyVB = () => svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
let lastFit = [{ x0: 0, y0: 0, x1: VIEW.w, y1: VIEW.h }, 0];
function fitBox(b, pad = 30) { // expand box to the container's aspect ratio, centred
  lastFit = [b, pad];
  const r = dia.getBoundingClientRect(); if (!r.width || !r.height) return;
  const asp = r.width / r.height;
  let w = b.x1 - b.x0 + pad * 2, hh = b.y1 - b.y0 + pad * 2;
  if (w / hh < asp) w = hh * asp; else hh = w / asp;
  vb = { x: (b.x0 + b.x1) / 2 - w / 2, y: (b.y0 + b.y1) / 2 - hh / 2, w, h: hh }; applyVB();
}
const fitAll = () => fitBox({ x0: 0, y0: 0, x1: VIEW.w, y1: VIEW.h }, 0);
function zoomBy(f, cx, cy) {
  const r = dia.getBoundingClientRect();
  const px = cx == null ? 0.5 : (cx - r.left) / r.width, py = cy == null ? 0.5 : (cy - r.top) / r.height;
  const w = Math.min(VIEW.w * 1.2, Math.max(260, vb.w * f)), k = w / vb.w;
  vb = { x: vb.x + (vb.w - w) * px, y: vb.y + (vb.h - vb.h * k) * py, w, h: vb.h * k }; applyVB();
}
document.getElementById('zin').addEventListener('click', () => zoomBy(0.7));
document.getElementById('zout').addEventListener('click', () => zoomBy(1 / 0.7));
document.getElementById('zfit').addEventListener('click', () => { state.ring = ''; state.step = 0; syncChips(); paint(); fitAll(); });
dia.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(e.deltaY > 0 ? 1.15 : 0.87, e.clientX, e.clientY); }, { passive: false });
let drag = null, moved = false;
dia.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y }; moved = false; });
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const r = dia.getBoundingClientRect(), s = vb.w / r.width, dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (Math.abs(dx) + Math.abs(dy) > 5) { moved = true; dia.classList.add('grab'); }
  if (moved) { vb.x = drag.vx - dx * s; vb.y = drag.vy - dy * s; applyVB(); }
});
window.addEventListener('pointerup', () => { drag = null; dia.classList.remove('grab'); });
dia.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
window.addEventListener('resize', () => fitBox(...lastFit));

function paint() {
  const qp = document.getElementById('qpill'); if (qp) { qp.hidden = !state.q; qp.textContent = `Filter: ${state.q} \u2715`; }
  for (const c of live) {
    const g = nodeEls[c.id], n = openCount(c.id);
    g.querySelector('.stamp').setAttribute('fill', fillFor(c));
    g.classList.toggle('dim', !visible(c));
    g.classList.toggle('sel', state.sel === c.id);
    const b = g.querySelector('.badge');
    b.style.display = n ? '' : 'none';
    b.querySelector('text').textContent = n;
  }
  for (const c of live) {
    const w = wallEls[c.id], n = openCount(c.id);
    w.querySelector('.stamp').style.background = fillFor(c);
    w.classList.toggle('dim', !visible(c));
    w.classList.toggle('sel', state.sel === c.id);
    const b = w.querySelector('.cnt'); b.hidden = !n; b.textContent = n;
  }
  for (const [rid, ids] of Object.entries(wallOrig)) { // Gap mode floats the biggest gaps to the top of each column
    const list = wallEl.querySelector(`.wcol[data-ring="${rid}"] .wlist`);
    const arr = state.mode === 'gap' ? ids.map((id, k) => [id, k]).sort((a, b) => gapOf(compById[b[0]]) - gapOf(compById[a[0]]) || a[1] - b[1]).map((x) => x[0]) : ids;
    if ([...list.children].map((n) => n.dataset.id).join() !== arr.join()) arr.forEach((id) => list.append(wallEls[id])); // reordering drops focus, so only when needed
  }
  paintGlossary();
  wallEl.classList.toggle('solo', !!state.ring);
  wallEl.querySelectorAll('.wcol').forEach((col) => {
    col.hidden = !!state.ring && col.dataset.ring !== state.ring;
    const k = col.querySelectorAll('.note').length;
    col.style.setProperty('--n', state.ring ? Math.min(4, Math.max(2, Math.ceil(k / 6))) : (k > 8 ? 2 : 1));
  });
  wallEl.querySelectorAll('.wstack').forEach((st) => { st.hidden = ![...st.children].some((c2) => !c2.hidden); });
  fitSoon();
  document.querySelectorAll('#ready .rp').forEach((b, i) => b.classList.toggle('on', state.stage === i));
  const L = document.getElementById('legend'); L.replaceChildren();
  const items = state.mode === 'maturity'
    ? MATURITY.map((m, i) => [MCOL[i], m]) : state.mode === 'gap' ? [[GCOL[0], 'at target'], [GCOL[1], '1 step to go'], [GCOL[2], '2 steps'], [GCOL[3], '3 steps']] : [[WCOL[0], '0 open issues'], [WCOL[1], '1 open'], [WCOL[2], '2 open'], [WCOL[3], '3+ open']];
  items.forEach(([c, t]) => L.append(h('span', { class: 'lg' }, h('i', { style: `background:${c}` }), t)));
  const gaps = live.filter((c) => c.expressions.length === 0).length;
  L.append(h('span', { class: 'lg stat' }, `${live.length} components · ${gaps} with no operational expression · ${issueData.issues.filter((i) => i.state === 'open' && i.components.some((id) => ringOf[data.components.find((c) => c.id === id)?.ring] && isShown(ringOf[data.components.find((c) => c.id === id).ring]))).length} open issues`));
}


// ---- wall view: the same post-its as a board, one column per ring (big, readable text)
const wallEl = document.getElementById('wall'), wallEls = {}, wallOrig = {};
const gOrder = Object.keys(data.groups); // section order = the order of data.groups
const INNER = data.rings.filter((r) => r.stack).map((r) => r.id), innerShown = INNER.length > 0 && INNER.every((id) => isShown(ringOf[id]));
let stack = null; // the two foundation rings share one column so five rings still fit a projector
data.rings.filter(isShown).forEach((r, ri) => {
  const comps = data.components.filter((c) => c.ring === r.id).sort((x, y) => gOrder.indexOf(x.group) - gOrder.indexOf(y.group));
  const col = h('section', { class: 'wcol', 'data-ring': r.id, style: `--ring:${r.color}; --n:${comps.length > 8 ? 2 : 1}` },
    h('header', {}, h('small', {}, `0${ri + 1} // RING`), h('b', {}, r.label), h('span', {}, r.tagline)));
  const list = h('div', { class: 'wlist' });
  comps.forEach((c) => {
    const n = h('button', { class: 'note', style: `--c:${r.color};--i:${gi++}`, 'data-id': c.id },
      h('i', { class: 'stamp' }), c.label, c.tags?.length ? h('small', { class: 'tg' }, `#${c.tags[0]}`) : '', h('em', { class: 'cnt', hidden: '' }));
    n.addEventListener('click', () => select(c.id));
    list.append(n); wallEls[c.id] = n;
  });
  wallOrig[r.id] = comps.map((c) => c.id);
  col.firstChild.addEventListener('click', () => { if (document.body.classList.contains('phone')) col.classList.toggle('collapsed'); else if (col.parentElement.classList.contains('wstack')) { foundPref = col.parentElement.classList.contains('folded') ? 'open' : 'closed'; fitSoon(); } });
  col.append(list);
  if (innerShown && INNER.includes(r.id)) { if (!stack) { stack = h('div', { class: 'wstack' }); wallEl.append(stack); } stack.append(col); } else wallEl.append(col);
});
const colsTpl = () => [...wallEl.children].map((el) => el.classList.contains('wstack') ? (el.classList.contains('folded') ? '.8fr' : '1.3fr') : (el.querySelectorAll('.note').length > 8 ? 2 : 1) + 'fr').join(' ');
const wallCols = colsTpl();
// Fit the Wall's text to the screen: the largest font that needs no scrolling (room layout only). If the foundation rings would
// force the text below MIN_FS, fold them into a header rail until the user opens them.
const MIN_FS = 11.5; let foundPref = 'auto'; // 'auto' | 'open' | 'closed'
function fitWall() {
  if (!wallEl || wallEl.hidden || document.body.classList.contains('phone')) { if (wallEl) wallEl.style.fontSize = ''; return; }
  wallEl.classList.add('fitting'); // transitions off, or each measurement sees the previous size
  try { fitWallNow(); void wallEl.scrollHeight; } finally { wallEl.classList.remove('fitting'); }
}
function fitWallNow() {
  const fits = (px) => { wallEl.style.fontSize = px + 'px'; return wallEl.scrollHeight <= wallEl.clientHeight + 1; };
  const best = () => { let lo = 8, hi = 26; if (fits(hi)) return hi; for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; } wallEl.style.fontSize = lo + 'px'; return lo; };
  const st = stack, inner = st && !st.hidden && !state.ring; // folding only matters when the foundation column is on screen with the others
  const setFold = (f) => { st.classList.toggle('folded', f); wallEl.style.gridTemplateColumns = state.ring ? '1fr' : colsTpl(); };
  if (!inner) { if (st) st.classList.remove('folded'); wallEl.style.gridTemplateColumns = state.ring ? '1fr' : colsTpl(); best(); return; }
  if (foundPref === 'open') { setFold(false); best(); return; }
  if (foundPref === 'closed') { setFold(true); best(); return; }
  setFold(false); if (best() < MIN_FS) { setFold(true); best(); }
}
let fitTimer = 0; const fitSoon = () => { fitWall(); clearTimeout(fitTimer); fitTimer = setTimeout(fitWall, 240); }; // again after the drawer's slide settles
window.addEventListener('resize', fitSoon);
new ResizeObserver(fitSoon).observe(wallEl); // the banner, drawer and window all change the room the Wall has
wallEl.style.gridTemplateColumns = wallCols;
// ---- glossary view: a flat A-Z list of every tag, the card it belongs to, and its state
const glossEl = document.getElementById('glossary'), glossRows = [];
const FACETS = data.tagFacets || {};
{
  const entries = live.flatMap((c) => (c.tags || []).map((t) => ({ t, c }))).sort((a, b) => a.t.localeCompare(b.t) || a.c.label.localeCompare(b.c.label));
  const head = h('div', { class: 'ghead' }, h('span', {}, 'Tag'), h('span', {}, 'Card'), h('span', {}, 'Status'), h('span', {}, 'Open work'));
  const list = h('div', { class: 'glist' });
  let facet = '';
  for (const { t, c } of entries) {
    if (t.split('/')[0] !== facet) { facet = t.split('/')[0]; list.append(h('h4', { class: 'gfacet' }, facet, h('small', {}, FACETS[facet] || ''))); }
    const row = h('button', { class: 'grow', style: `--c:${ringOf[c.ring].color}`, 'data-id': c.id },
      h('span', { class: 'gtag' }, `#${t}`), h('span', { class: 'gcard' }, c.label, h('small', {}, ringOf[c.ring].label)), h('span', { class: 'gstat' }, h('i', { class: 'stamp' }), h('b', {}, '')), h('span', { class: 'gwork' }, ''));
    row.addEventListener('click', () => select(c.id));
    row.append(h('span', { class: 'gcopy', title: 'Copy the tag', role: 'button' }, '\u29c9'));
    row.querySelector('.gcopy').addEventListener('click', (e) => { e.stopPropagation(); const b = e.currentTarget; navigator.clipboard?.writeText(`#${t}`).then(() => { b.textContent = '\u2713'; setTimeout(() => { b.textContent = '\u29c9'; }, 1200); }, () => {}); });
    list.append(row); glossRows.push({ row, c });
  }
  glossEl.append(head, list);
}
function paintGlossary() {
  for (const { row, c } of glossRows) {
    row.hidden = !visible(c); row.classList.toggle('sel', state.sel === c.id);
    row.querySelector('.stamp').style.background = fillFor(c);
    row.querySelector('.gstat b').textContent = state.mode === 'gap' ? (gapOf(c) ? `${gapOf(c)} to target` : 'on target') : MATURITY[c.maturity];
    const n = openCount(c.id); row.querySelector('.gwork').textContent = n ? `${n} open` : '';
  }
  glossEl.querySelectorAll('.gfacet').forEach((f) => { let el = f.nextElementSibling, any = false; while (el && !el.classList.contains('gfacet')) { if (!el.hidden) any = true; el = el.nextElementSibling; } f.hidden = !any; });
}
function setView(v) {
  if (document.body.classList.contains('phone') && v === 'diagram') v = 'wall'; // the Map needs a bigger screen
  state.view = v; persist();
  document.getElementById('diagram').hidden = v !== 'diagram';
  wallEl.hidden = v !== 'wall'; glossEl.hidden = v !== 'glossary';
  document.querySelector('.zoom').style.display = v === 'diagram' ? '' : 'none';
  document.querySelectorAll('.viewseg button').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  if (v === 'diagram') requestAnimationFrame(() => fitBox(...lastFit));
}
document.querySelectorAll('.viewseg button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

// ---- panel
function select(id) { state.sel = id; history.replaceState(null, '', '#' + id); renderPanel(); paint(); }
function closePanel() { state.sel = null; history.replaceState(null, '', location.pathname + location.search); renderPanel(); paint(); }
function setSearch(q) { state.q = q.trim().toLowerCase(); document.getElementById('search').value = q; paint(); }
function tagRow(c) {
  if (!c.tags?.length) return '';
  const all = [...c.tags, data.projectTag].filter(Boolean).map((t) => `#${t}`).join(' ');
  const copyAll = h('button', { class: 'pcopyall', title: `Copy ${all}` }, 'Copy tags for an email, Jira or Confluence');
  copyAll.addEventListener('click', () => navigator.clipboard?.writeText(all).then(() => { copyAll.textContent = 'Copied \u2713'; setTimeout(() => { copyAll.textContent = 'Copy tags for an email, Jira or Confluence'; }, 1400); }, () => {}));
  return h('div', { class: 'ptagbox' }, h('div', { class: 'ptags' }, c.tags.map((t) => {
    const f = h('button', { class: 'ptag', title: 'Show only cards with this tag' }, `#${t}`);
    f.addEventListener('click', () => setSearch(`#${t}`));
    const cp = h('button', { class: 'pcopy', title: 'Copy the tag for a note or issue', 'aria-label': `Copy #${t}` }, '\u29c9');
    cp.addEventListener('click', () => navigator.clipboard?.writeText(`#${t}`).then(() => { cp.textContent = '\u2713'; setTimeout(() => { cp.textContent = '\u29c9'; }, 1200); }, () => {}));
    return h('span', { class: 'ptg' }, f, cp);
  })), h('p', { class: 'ptip' }, 'Add this tag to an email, Jira or Confluence page about this work so it rolls up to this card.'), copyAll);
}
function renderPanel() {
  const P = document.getElementById('panel'); P.replaceChildren();
  const c = data.components.find((x) => x.id === state.sel);
  document.body.classList.toggle('panel-open', !!c);
  if (!c) { P.append(h('p', { class: 'hint' }, 'Click a component to see its operational expressions and linked work.')); return; }
  const r = ringOf[c.ring];
  const x = h('button', { class: 'pclose', 'aria-label': 'Close details' }, '\u00d7'); x.addEventListener('click', closePanel);
  const pv = h('button', { title: 'Previous (K)' }, '\u2039'), nx = h('button', { title: 'Next (J)' }, '\u203a');
  pv.addEventListener('click', () => stepSel(-1)); nx.addEventListener('click', () => stepSel(1));
  P.append(x, h('div', { class: 'pnav' }, pv, nx, h('span', {}, 'J / K')),
    h('div', { class: 'tag', style: `color:${r.color}` }, `${r.label} · ${data.groups[c.group]}`),
    h('h2', {}, c.label),
    tagRow(c),
    h('p', { class: 'mat' }, `Maturity: ${MATURITY[c.maturity]}`, gapOf(c) ? ` \u2192 target ${MATURITY[targetOf(c)]}` : ' (on target)'),
    h('div', { class: 'steps', title: 'filled = current maturity, ring = target' }, MATURITY.map((m, i) => h('span', { class: `s${i <= c.maturity && i > 0 ? ' on' : ''}${i === targetOf(c) ? ' tg' : ''}`, title: m }, String(i)))),
  );
  if (c.description) P.append(h('p', {}, c.description));
  if (c.requires?.length || c.success?.length) {
    P.append(h('h3', {}, 'What good looks like'));
    if (c.requires?.length) P.append(h('p', { class: 'crit' }, h('b', {}, 'Requires')), h('ul', { class: 'crit' }, c.requires.map((x) => h('li', {}, x))));
    if (c.success?.length) P.append(h('p', { class: 'crit' }, h('b', {}, 'Success looks like (production)')), h('ul', { class: 'crit ok' }, c.success.map((x) => h('li', {}, x))));
    P.append(h('p', { class: 'ladder' }, 'Prototype: works on a sample, by hand. Pilot: one team uses it on real work and someone owns it. Production: the success criteria above are met and monitored.'));
  }
  P.append(h('h3', {}, 'Operational expressions'));
  P.append(c.expressions.length
    ? h('ul', {}, c.expressions.map((x) => h('li', {}, x.url ? h('a', { href: x.url, target: '_blank', rel: 'noopener' }, x.name) : x.name, x.owner ? ` — ${x.owner}` : '', x.note ? h('div', { class: 'sub' }, x.note) : '')))
    : h('p', { class: 'gap' }, 'None recorded yet — a gap. Add to data/components.json.'));
  P.append(h('h3', {}, 'Path to the next level'));
  const lnk = (i) => h('a', { href: i.url, target: '_blank', rel: 'noopener' }, `#${i.number} ${i.title}`);
  P.append(
    c.evidence.length ? h('p', { class: 'path done' }, h('span', {}, 'Reached via '), lnk(c.evidence[0]), c.evidence.length > 1 ? ` (+${c.evidence.length - 1} more)` : '') : '',
    c.maturity >= 3 ? h('p', { class: 'path' }, 'In production. Nothing further to unlock.')
      : c.next ? h('p', { class: 'path next' }, h('span', {}, `Next: ${MATURITY[c.next.maturity]}, blocked on `), lnk(c.next))
      : h('p', { class: 'gap' }, `No open issue is labelled maturity:${c.maturity + 1}, so nothing is moving this forward.`));
  const iss = issuesBy[c.id] || [];
  P.append(h('h3', {}, `Linked issues (${iss.length})`));
  P.append(iss.length
    ? h('ul', {}, iss.map((i) => h('li', {}, h('span', { class: `st ${i.state}` }, i.state), ' ', h('a', { href: i.url, target: '_blank', rel: 'noopener' }, `#${i.number} ${i.title}`))))
    : h('p', { class: 'gap' }, `No issues labelled component:${c.id}.`));
  const nu = newIssueUrl(c);
  if (nu) P.append(h('a', { class: 'newissue', href: nu, target: '_blank', rel: 'noopener' }, '+ New issue for this component'));
}

// ---- controls
document.getElementById('search').addEventListener('input', (e) => { state.q = e.target.value.trim().toLowerCase(); paint(); });
function setMode(m) { state.mode = m; document.querySelectorAll('.seg:not(.viewseg) button').forEach((x) => x.classList.toggle('on', x.dataset.mode === m)); persist(); paint(); }
document.querySelectorAll('.seg:not(.viewseg) button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
document.querySelectorAll('.seg:not(.viewseg) button').forEach((x) => x.classList.toggle('on', x.dataset.mode === state.mode));
const gs = document.getElementById('group');
const liveGroups = new Set(live.map((c) => c.group));
Object.entries(data.groups).filter(([k]) => liveGroups.has(k)).sort((x, y) => gOrder.indexOf(x[0]) - gOrder.indexOf(y[0])).forEach(([k, v]) => gs.append(h('option', { value: k }, v)));
gs.addEventListener('change', () => { state.group = gs.value; paint(); });
const chips = document.getElementById('rings');
const syncChips = () => chips.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', (x.dataset.ring || '') === state.ring));
const allChip = h('button', { class: 'chip on', style: '--c:#9fb4c8', 'data-ring': '', title: 'Show every ring' }, 'All');
allChip.addEventListener('click', () => { state.ring = ''; state.step = 0; syncChips(); paint(); if (state.view === 'diagram') fitAll(); });
chips.append(allChip);
data.rings.filter(isShown).forEach((r) => {
  const b = h('button', { class: 'chip', style: `--c:${r.color}`, title: r.tagline, 'data-ring': r.id }, r.label);
  b.addEventListener('click', () => {
    const same = state.ring === r.id;
    if (state.view === 'wall') { state.ring = same ? '' : r.id; state.step = 0; syncChips(); paint(); return; } // simple toggle
    const bb = ringBounds[r.id], tall = bb.y1 - bb.y0 > 480;
    const steps = tall ? 3 : 2; // Map: tall rings: top half -> bottom half -> reset; short rings: zoom -> reset
    state.step = same ? (state.step + 1) % steps : 0;
    state.ring = same && state.step === 0 ? '' : r.id;
    syncChips(); paint();
    if (!state.ring) return fitAll();
    if (!tall) return fitBox(bb, 40);
    const m = bb.y0 + (bb.y1 - bb.y0) * 0.5;
    fitBox(state.step === 0 ? { ...bb, y1: m + 20 } : { ...bb, y0: m - 20 }, 30);
  });
  chips.append(b);
});
if (location.hash.length > 1) state.sel = location.hash.slice(1);
window.addEventListener('hashchange', () => { state.sel = location.hash.slice(1); renderPanel(); paint(); });
renderPanel(); paint();

// ---- journey strip (human perspective, from docs/journey.jpg)
const J = document.getElementById('journey');
journey.stages.forEach((st, i) => J.append(h('div', { class: 'stage' },
  h('div', { class: 'n' }, String(i + 1)), h('b', {}, st.label), h('p', {}, st.summary),
  st.components?.length ? h('div', { class: 'links' }, st.components.map((id) => { const b = h('button', {}, ringLabel(id)); b.addEventListener('click', () => select(id)); return b; })) : '')));
const why = h('button', { class: 'whybtn', title: 'The human side of the journey' }, 'What we\u2019re playing for \u2192');
why.addEventListener('click', () => document.getElementById('why').showModal());
J.append(why);
document.getElementById('why').addEventListener('click', (e) => { if (e.target.id === 'why') e.target.close(); });
function ringLabel(id) { return data.components.find((c) => c.id === id)?.label ?? id; }

const R = document.getElementById('ready');
const GC = 2 * Math.PI * 17, gauge = el('svg', { class: 'gauge', viewBox: '0 0 44 44', role: 'img', 'aria-label': `${overall}% ready` });
gauge.append(el('title', {}, `${overall}% of the way to ${stages[stages.length - 1].st.label}`));
gauge.append(el('circle', { cx: 22, cy: 22, r: 17, class: 'gt' }), el('circle', { cx: 22, cy: 22, r: 17, class: 'gv', 'stroke-dasharray': GC }), el('text', { x: 22, y: 26, 'text-anchor': 'middle' }, '0'));
gauge.querySelector('.gv').style.strokeDashoffset = GC;
R.append(gauge);
requestAnimationFrame(() => requestAnimationFrame(() => { gauge.querySelector('.gv').style.strokeDashoffset = GC * (1 - overall / 100); }));
const gt0 = performance.now();
(function tick(t) { const k = Math.min(1, (t - gt0) / 1000); gauge.querySelector('text').textContent = Math.round(overall * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(tick); })(gt0);
R.append(h('div', { class: 'rtxt' }, h('b', {}, `Stage ${curIdx + 1} of ${stages.length}`), ` \u00b7 ${cur.st.label}`, h('span', {}, `${overall}% of the way to ${stages[stages.length - 1].st.label}`)));
const pills = h('div', { class: 'rpills' }, h('span', { class: 'gl' }, 'Stage'));
stages.forEach((s, i) => {
  const b = h('button', { class: `rp ${s.done ? 'done' : i === curIdx ? 'cur' : ''}`, style: `--p:${Math.round(s.pct * 100)}%`, title: `${s.st.label}: ${Math.round(s.pct * 100)}%. Click to show its components` }, s.st.label);
  b.addEventListener('click', () => { state.stage = state.stage === i ? null : i; paint(); });
  pills.append(b);
});
R.append(pills);
const bs = bets();
if (bs.length) {
  const bw = h('div', { class: 'bets' }, h('span', {}, 'Next best bets'));
  bs.forEach(({ c, why }) => { const b = h('button', { title: why }, c.label); b.addEventListener('click', () => select(c.id)); bw.append(b); });
  R.append(bw);
}
const jt = document.getElementById('jtoggle');
jt.addEventListener('click', () => { const on = J.classList.toggle('show'); if (on) document.body.classList.remove('hide-ready'); jt.setAttribute('aria-expanded', on); jt.classList.toggle('on', on); requestAnimationFrame(fitAll); });
requestAnimationFrame(fitAll);

// ---- rich tooltip: requirements and success for whatever the pointer or keyboard focus is on
const tip = h('div', { id: 'tip', role: 'tooltip', hidden: '' });
document.body.append(tip);
let tipTimer = 0, tipFor = null;
function tipHTML(c) {
  const g = gapOf(c), kids = [h('b', { class: 'tn' }, c.label),
    h('div', { class: 'tm' }, `${MATURITY[c.maturity]}${g ? ' \u2192 target ' + MATURITY[targetOf(c)] : ' (on target)'} \u00b7 ${openCount(c.id)} open`)];
  if (c.requires?.length) kids.push(h('div', { class: 'ts' }, 'Requires'), h('ul', {}, c.requires.map((x) => h('li', {}, x))));
  if (c.success?.length) kids.push(h('div', { class: 'ts ok' }, 'Success looks like'), h('ul', {}, c.success.map((x) => h('li', {}, x))));
  if (c.next) kids.push(h('div', { class: 'tx' }, `Next: #${c.next.number} ${c.next.title}`));
  if (!c.requires?.length && !c.success?.length) kids.push(h('div', { class: 'tx' }, 'No criteria defined yet. Add requires and success to this component in data/components.json.'));
  kids.push(h('div', { class: 'tx' }, 'Click for details'));
  return kids;
}
function showTip(el2, x, y) {
  const c = compById[el2.dataset.id]; if (!c) return;
  tip.replaceChildren(...tipHTML(c)); tip.hidden = false; tipFor = el2;
  const r = tip.getBoundingClientRect(), pad = 12;
  let left = x + 16, top = y + 16;
  if (left + r.width > innerWidth - pad) left = Math.max(pad, x - r.width - 16);
  if (top + r.height > innerHeight - pad) top = Math.max(pad, innerHeight - r.height - pad);
  tip.style.left = left + 'px'; tip.style.top = top + 'px';
}
const hideTip = () => { clearTimeout(tipTimer); tip.hidden = true; tipFor = null; };
const tipTarget = (e) => !document.body.classList.contains('phone') && e.target.closest?.('.note[data-id], .node[data-id], .grow[data-id]');
document.addEventListener('mouseover', (e) => {
  const t = tipTarget(e); if (!t || t === tipFor) return;
  clearTimeout(tipTimer); const x = e.clientX, y = e.clientY;
  tipTimer = setTimeout(() => showTip(t, x, y), 220);
});
document.addEventListener('mouseout', (e) => { const t = tipTarget(e); if (t && !t.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('focusin', (e) => { const t = tipTarget(e); if (!t) return; const r = t.getBoundingClientRect(); showTip(t, r.left + r.width / 2, r.bottom - 6); });
document.addEventListener('focusout', hideTip);
document.addEventListener('click', hideTip, true);
document.addEventListener('scroll', hideTip, true);
window.addEventListener('wheel', hideTip, { passive: true });

// ---- Skill pill: how to install and use the project's Claude Code plugin
const pop = document.getElementById('skillpop'), skillBtn = document.getElementById('skillbtn');
function marketplaceSpec() { const m = repoBase.match(/^https?:\/\/([^/]+)\/([^/]+)\/([^/]+)$/); return m && m[1] === 'github.com' ? `${m[2]}/${m[3]}` : `${repoBase}.git`; }
function codeRow(text) {
  const b = h('button', { class: 'cpy', title: 'Copy', 'aria-label': 'Copy command' }, '\u29c9');
  b.addEventListener('click', () => navigator.clipboard?.writeText(text).then(() => { b.textContent = '\u2713'; setTimeout(() => { b.textContent = '\u29c9'; }, 1200); }, () => {}));
  return h('div', { class: 'codeRow' }, h('code', {}, text), b);
}
function buildPop() {
  const k = data.skill;
  pop.replaceChildren(
    h('h4', {}, 'Claude Code skills for this board'), h('p', {}, k.blurb || ''),
    h('ul', {}, (k.skills || []).map(([n, d]) => h('li', {}, h('b', {}, `/${k.plugin}:${n}`), h('span', {}, d)))),
    h('div', { class: 'ps' }, '1. Add the marketplace'), codeRow(`/plugin marketplace add ${marketplaceSpec()}`),
    h('div', { class: 'ps' }, '2. Install the plugin'), codeRow(`/plugin install ${k.plugin}@${k.marketplace}`),
    h('p', { class: 'pn' }, 'Needs the GitHub CLI signed in to this repo\u2019s host (gh auth login).'),
    h('div', { class: 'pl' }, h('a', { href: fileUrl(k.path), target: '_blank', rel: 'noopener' }, 'Read SKILL.md'), h('a', { href: fileUrl(k.dir, true), target: '_blank', rel: 'noopener' }, 'Browse the plugin')));
}
function togglePop(force) {
  const open = force ?? pop.hidden; if (open && !pop.childElementCount) buildPop();
  pop.hidden = !open; skillBtn.setAttribute('aria-expanded', open); skillBtn.classList.toggle('on', open);
  if (open) { const r = skillBtn.getBoundingClientRect(), w = pop.offsetWidth; pop.style.left = Math.max(12, Math.min(r.left, innerWidth - w - 12)) + 'px'; pop.style.top = r.bottom + 8 + 'px'; }
}
skillBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePop(); });
document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target)) togglePop(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { e.stopImmediatePropagation(); togglePop(false); skillBtn.focus(); } }, true);

// ---- Survey: a diagnosis for individuals, teams and the whole organisation. Results set self-reported maturity beside the board's evidence.
const svDlg = document.getElementById('survey'), svBtn = document.getElementById('surveybtn');
const stageName = (id) => journey.stages.find((x) => x.id === id)?.label || id;
const sbar = (v, max, cls = '') => h('span', { class: 'sbar ' + cls }, h('i', { style: `width:${Math.round(Math.max(0, Math.min(1, v / max)) * 100)}%` }));
const sec = (t) => h('h3', {}, t);
function buildSurvey() {
  const S = surveySum, k = survey, kids = [h('form', { method: 'dialog' }, h('button', { class: 'x', 'aria-label': 'Close' }, '\u00d7')), h('h2', {}, 'Diagnose your area'),
    h('p', { class: 'lead' }, 'Ten statements about how work really goes, a maturity question per area, and your dependencies. An individual takes about 5 minutes; a team takes 15 together. The results set what people report beside what the board derives from closed issues, and show where they disagree.')];
  const take = h('div', { class: 'stake' });
  if (k.enabled && repoBase) take.append(h('a', { class: 'sbtn', href: surveyUrl('individual'), target: '_blank', rel: 'noopener' }, 'Take it: just me'), h('a', { class: 'sbtn', href: surveyUrl('team'), target: '_blank', rel: 'noopener' }, 'Take it: my team'));
  else take.append(h('span', { class: 'snote' }, 'The survey is not switched on in this repository. The questions and forms are in survey/; the handbook explains how to enable them.'));
  if (repoBase) take.append(h('a', { class: 'slink', href: fileUrl('data/survey.json'), target: '_blank', rel: 'noopener' }, 'Read the questions'));
  kids.push(take);
  if (S?.demo) kids.push(h('p', { class: 'sdemo' }, 'DEMO DATA \u00b7 invented responses, to show what the results look like.'));
  if (!S) kids.push(h('p', { class: 'snote' }, 'No results yet.'));
  else if (S.insufficient) kids.push(h('p', { class: 'snote' }, `${S.counts.total} response${S.counts.total === 1 ? '' : 's'} so far. Numbers appear once at least ${S.minResponses} people have answered, so no one can be picked out.`));
  else {
    kids.push(h('p', { class: 'smeta' }, `${S.counts.total} responses (${S.counts.team} team, ${S.counts.individual} individual). A number is shown only when at least ${S.minResponses} people stand behind it.`));
    kids.push(sec('Where people say we are'), h('p', { class: 'sline' }, h('span', {}, 'Board, from closed issues: ', h('b', {}, cur.st.label)), h('span', {}, 'Survey, as reported: ', h('b', {}, stageName(S.stage)))));
    kids.push(h('div', { class: 'sgrid' }, S.stages.map((st) => h('div', { class: 'srow' + (st.id === S.stage ? ' on' : '') }, h('span', {}, st.label), st.avg == null ? h('em', {}, 'not enough answers') : h('span', { class: 'bars' }, sbar(st.avg, 5, 'stg'), h('b', {}, st.avg.toFixed(1)))))));
    kids.push(h('p', { class: 'snote' }, 'Each stage is scored 1 to 5 from its statements; 3.5 or more counts as reached.'));
    kids.push(sec('Self-reported maturity vs. the board'));
    kids.push(h('div', { class: 'sgrid' }, S.areas.map((a) => {
      const cs = live.filter((c) => c.group === a.id); if (!cs.length || a.mean == null) return null;
      const ev = cs.reduce((x, c) => x + c.maturity, 0) / cs.length, d = a.mean - ev, flag = Math.abs(d) >= 0.75;
      return h('div', { class: 'srow two' + (flag ? ' warn' : '') }, h('span', {}, a.label), h('span', { class: 'bars' }, h('span', { class: 'bl' }, 'said'), sbar(a.mean, 3, 'self'), h('b', {}, a.mean.toFixed(1)), h('span', { class: 'bl' }, 'board'), sbar(ev, 3, 'ev'), h('b', {}, ev.toFixed(1))), flag ? h('em', {}, d > 0 ? 'people rate higher than the issues show' : 'issues show more than people say') : '');
    }).filter(Boolean)));
    const chips = (rows) => h('div', { class: 'schips' }, rows.map((r) => r.component && compById[r.component] && isShown(ringOf[compById[r.component].ring])
      ? h('button', { class: 'schip', title: r.label }, `#${r.tag} \u00d7${r.n}`.replace('#', ''), ) : h('span', { class: 'schip' }, `${r.tag} \u00d7${r.n}`)));
    const dep = (title, rows) => { if (!rows.length) return; const c = chips(rows); [...c.children].forEach((b, i) => { if (b.tagName === 'BUTTON') b.addEventListener('click', () => { svDlg.close(); select(rows[i].component); }); }); kids.push(sec(title), c); };
    dep('Most common dependencies (we rely on)', S.dependsOn); dep('Most relied on (others rely on us)', S.offers);
    if (S.blockers.length) kids.push(sec('What blocks progress'), h('div', { class: 'schips' }, S.blockers.map((b) => h('span', { class: 'schip' }, `${b.text} \u00d7${b.n}`))));
    if (S.teams.length) kids.push(sec('Teams with enough responses'), h('div', { class: 'sgrid' }, S.teams.map((t) => h('div', { class: 'srow' }, h('span', {}, t.team), h('em', {}, `${t.n} responses \u00b7 ${stageName(t.stage)}`)))));
  }
  kids.push(h('p', { class: 'snote' }, 'Responses are issues, so anyone with access to the repository can read them. Use a private repository for real surveys. Only these aggregates are published.'));
  svDlg.replaceChildren(...kids);
}
svBtn.addEventListener('click', () => { buildSurvey(); svDlg.showModal(); });

// ---- phone: the banner slides away while you scroll down a list and returns when you scroll up, so the list gets the screen
{
  const last = new WeakMap(); let busy = false;
  const onScroll = (e) => {
    if (!document.body.classList.contains('phone')) return;
    const el = e.currentTarget, y = el.scrollTop, d = y - (last.get(el) ?? 0);
    if (Math.abs(d) < 10 && y > 60) return; last.set(el, y);
    if (busy) return; const hide = y > 60 && d > 0;
    if (document.body.classList.contains('hide-ready') === hide) return;
    busy = true; document.body.classList.toggle('hide-ready', hide); setTimeout(() => { busy = false; }, 250); // ignore the scroll shift the resize itself causes
  };
  for (const id of ['wall', 'glossary']) document.getElementById(id).addEventListener('scroll', onScroll, { passive: true });
}

// ---- keyboard, command palette, present mode
const pal = document.getElementById('pal'), pin = pal.querySelector('input'), plist = pal.querySelector('ul'), help = document.getElementById('help');
function reveal(c) {
  if (!visible(c)) { state.ring = ''; state.group = ''; state.q = ''; state.stage = null; state.step = 0; gs.value = ''; document.getElementById('search').value = ''; syncChips(); }
  select(c.id); wallEls[c.id]?.scrollIntoView({ block: 'nearest' });
}
function stepSel(d) {
  const ids = [...wallEl.querySelectorAll('.note:not(.dim)')].map((n) => n.dataset.id); if (!ids.length) return;
  const i = ids.indexOf(state.sel), id = ids[i < 0 ? (d > 0 ? 0 : ids.length - 1) : (i + d + ids.length) % ids.length];
  select(id); wallEls[id].scrollIntoView({ block: 'nearest' });
}
function moveFocus(dx, dy) {
  const notes = [...wallEl.querySelectorAll('.note:not(.dim)')].filter((n) => n.offsetParent);
  const cur = document.activeElement.classList?.contains('note') ? document.activeElement : wallEls[state.sel];
  if (!cur || !cur.offsetParent) return void notes[0]?.focus();
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bs = 1e9;
  for (const n of notes) {
    if (n === cur) continue;
    const b = n.getBoundingClientRect(), ddx = b.left + b.width / 2 - ax, ddy = b.top + b.height / 2 - ay;
    const along = dx ? ddx * dx : ddy * dy; if (along <= 4) continue;
    const s = along + (dx ? Math.abs(ddy) : Math.abs(ddx)) * 2.2; if (s < bs) { bs = s; best = n; }
  }
  if (!best) return;
  best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (document.body.classList.contains('panel-open')) select(best.dataset.id); // browse with the drawer open
}
function setPresent(on) { document.body.classList.toggle('present', on); document.getElementById('presentbtn').classList.toggle('on', on); requestAnimationFrame(() => fitBox(...lastFit)); }
function setTags(on, save = true) { document.body.classList.toggle('showtags', on); const b = document.getElementById('tagsbtn'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); if (save) try { localStorage.setItem('aip-tags', on ? '1' : '0'); } catch { /* storage blocked */ } }
const togglePresent = () => setPresent(!document.body.classList.contains('present'));
// ---- layouts: 'room' (conference-room screens) and 'phone' (touch, narrow). Auto by width; ?layout= or the L key overrides.
const isPhone = () => document.body.classList.contains('phone');
const layoutQ = new URLSearchParams(location.search).get('layout');
const phoneMQ = matchMedia('(max-width: 720px)');
// a phone is a narrow viewport OR a device whose screen is narrow (some mobile browsers report a wider viewport than the screen; no desktop screen is 720px wide)
const narrow = () => phoneMQ.matches || (screen.width || 9999) <= 720;
// a saved choice only counts at the size class it was made in, so a 'room' choice can never lock a phone out of the phone layout
const storedLayout = () => { try { const [l, w] = (localStorage.getItem('aip-layout') || '').split('@'); return (l === 'phone' || l === 'room') && w === (narrow() ? 'n' : 'w') ? l : null; } catch { return null; } };
function setLayout(l, save = true) {
  document.body.classList.toggle('phone', l === 'phone'); document.body.classList.remove('menu-open');
  document.getElementById('menubtn').setAttribute('aria-expanded', 'false');
  if (save) try { localStorage.setItem('aip-layout', l + '@' + (narrow() ? 'n' : 'w')); } catch { /* storage blocked */ }
  if (l === 'phone') { if (state.view === 'diagram') setView('wall'); setPresent(false); hideTip(); } else setPresent(true);
  document.getElementById('layoutbtn').textContent = l === 'phone' ? 'Room layout' : 'Phone layout';
  wallEl.querySelectorAll('.wstack .wcol').forEach((c) => c.classList.toggle('collapsed', l === 'phone')); // foundations start folded on a phone so the first screen is the working rings
  requestAnimationFrame(() => fitBox(...lastFit));
}
document.getElementById('menubtn').addEventListener('click', (e) => { e.stopPropagation(); const o = document.body.classList.toggle('menu-open'); e.currentTarget.setAttribute('aria-expanded', o); });
document.addEventListener('click', (e) => { if (document.body.classList.contains('menu-open') && !e.target.closest('.controls, #menubtn')) document.body.classList.remove('menu-open'); });
// on a phone, buttons that act on the page close the menu so you can see what they did (filters stay open so you can set several)
document.getElementById('controls').addEventListener('click', (e) => { if (isPhone() && e.target.closest('#jtoggle, #presentbtn, #resetbtn, #layoutbtn, #skillbtn, #surveybtn, #kbd, #repolink, #handbookbtn')) { document.body.classList.remove('menu-open'); document.getElementById('menubtn').setAttribute('aria-expanded', 'false'); } });
document.getElementById('layoutbtn').addEventListener('click', () => setLayout(isPhone() ? 'room' : 'phone'));
phoneMQ.addEventListener?.('change', () => { if (!layoutQ && !storedLayout()) setLayout(narrow() ? 'phone' : 'room', false); });
function resetView() { // back to the default: Wall, Present, nothing filtered, nothing selected
  Object.assign(state, { ring: '', group: '', q: '', stage: null, step: 0 });
  gs.value = ''; document.getElementById('search').value = '';
  const J2 = document.getElementById('journey'); J2.classList.remove('show'); jt.classList.remove('on'); jt.setAttribute('aria-expanded', false);
  closePanel(); syncChips(); setMode('maturity'); setView('wall'); setPresent(!isPhone()); fitAll();
}
{ const rl = document.getElementById('repolink'); if (repoBase) { rl.href = repoBase; rl.hidden = false; document.getElementById('resgrp').hidden = false; if (data.skill?.path) document.getElementById('skillbtn').hidden = false;
  if (survey) document.getElementById('surveybtn').hidden = false;
  if (data.handbook) { const hb = document.getElementById('handbookbtn'); hb.href = fileUrl(data.handbook); hb.hidden = false; } } } // from the synced issue URLs, so it follows the repo to GHES
document.getElementById('resetbtn').addEventListener('click', resetView);
const cmds = [
  ['View: Wall', () => setView('wall')], ['View: Map', () => setView('diagram')], ['View: Glossary (tags A-Z)', () => setView('glossary')],
  ['Color by maturity', () => setMode('maturity')], ['Color by gap to target', () => setMode('gap')], ['Color by open work', () => setMode('work')],
  ['Present mode', togglePresent], ['Layout: switch phone / room', () => setLayout(isPhone() ? 'room' : 'phone')], ['Show or hide tags on notes', () => setTags(!document.body.classList.contains('showtags'))], ['Reset view', resetView], ['Survey: diagnose your area', () => { if (!svBtn.hidden) svBtn.click(); }], ['Claude Code skills: install and use', () => { if (!skillBtn.hidden) togglePop(true); }], ['Show all rings', () => allChip.click()], ['Keyboard shortcuts', () => help.showModal()],
];
let pitems = [], psel = 0;
function renderPal() {
  const q = pin.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
  const hit = (s) => words.every((w) => s.includes(w));
  const comps = q ? live.filter((c) => hit(searchText(c))).sort((a, b) => (b.label.toLowerCase().startsWith(q) - a.label.toLowerCase().startsWith(q)) || a.label.localeCompare(b.label)).slice(0, 7) : [];
  pitems = [...comps.map((c) => ({ label: c.label, meta: `${ringOf[c.ring].label} \u00b7 ${MATURITY[c.maturity]}${gapOf(c) ? ' \u2192 ' + MATURITY[targetOf(c)] : ''}`, color: ringOf[c.ring].color, run: () => reveal(c) })),
    ...cmds.filter(([l]) => !q || hit(l.toLowerCase())).map(([l, fn]) => ({ label: l, meta: 'command', run: fn }))];
  psel = Math.min(psel, Math.max(0, pitems.length - 1));
  plist.replaceChildren(...(pitems.length ? pitems.map((it, i) => { const li = h('li', { class: i === psel ? 'on' : '', style: it.color ? `--c:${it.color}` : '' }, h('b', {}, it.label), h('small', {}, it.meta)); li.addEventListener('click', () => { pal.close(); it.run(); }); return li; }) : [h('li', { class: 'none' }, 'Nothing matches')]));
}
const openPal = () => { pin.value = ''; psel = 0; renderPal(); pal.showModal(); pin.focus(); };
pin.addEventListener('input', () => { psel = 0; renderPal(); });
pin.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); psel = (psel + (e.key === 'ArrowDown' ? 1 : -1) + pitems.length) % Math.max(1, pitems.length); renderPal(); plist.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'Enter' && pitems[psel]) { e.preventDefault(); const it = pitems[psel]; pal.close(); it.run(); }
});
for (const d of [pal, help, document.getElementById('why')]) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
document.getElementById('kbd').addEventListener('click', openPal);
document.getElementById('presentbtn').addEventListener('click', togglePresent);
document.getElementById('tagsbtn').addEventListener('click', () => setTags(!document.body.classList.contains('showtags')));
document.getElementById('qpill').addEventListener('click', () => setSearch(''));
document.addEventListener('keydown', (e) => {
  const typing = e.target.matches?.('input,select,textarea');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!pal.open) openPal(); return; }
  if (document.querySelector('dialog[open]')) return; // dialogs close themselves on Esc
  if (e.key === 'Escape') { if (typing) return e.target.blur(); if (document.body.classList.contains('present')) togglePresent(); else if (state.sel) closePanel(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key, arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (arrows[k] && state.view === 'wall') { e.preventDefault(); moveFocus(...arrows[k]); }
  else if (k === '/') { e.preventDefault(); openPal(); }
  else if (k === '?') help.showModal();
  else if (k === 'j') stepSel(1); else if (k === 'k') stepSel(-1);
  else if (k === 'w') setView('wall'); else if (k === 'm') setView('diagram'); else if (k === 'g') setView('glossary');
  else if (k === 'c') setMode(['maturity', 'gap', 'work'][(['maturity', 'gap', 'work'].indexOf(state.mode) + 1) % 3]);
  else if (k === 'l') setLayout(isPhone() ? 'room' : 'phone'); else if (k === 'p') togglePresent(); else if (k === 't') setTags(!document.body.classList.contains('showtags')); else if (k === 'r') resetView();
  else if (/^[0-9]$/.test(k)) chips.querySelectorAll('.chip')[+k]?.click();
});

setView(state.view);
setTags((() => { try { return localStorage.getItem('aip-tags') !== '0'; } catch { return true; } })(), false); // tags on notes: on by default; remembered only once the user toggles it
setLayout(layoutQ === 'phone' || layoutQ === 'room' ? layoutQ : storedLayout() || (narrow() ? 'phone' : 'room'), false); // room layout opens in Present mode; phone does not
