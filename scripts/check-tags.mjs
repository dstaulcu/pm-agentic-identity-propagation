// Checks every card's tags. Self-contained: no registry needed.
//   node scripts/check-tags.mjs                        # local rules only
//   node scripts/check-tags.mjs --registry <url|path>  # also require each tag to exist in a tag registry's registry.json (optional)
// Local rules: every card has at least one tag; each tag is <facet>/<name> (lowercase, hyphenated); the facet is one of the keys of
// "tagFacets" in data/components.json (the convention comes from a tag registry's core facets; this repo does not depend on one).
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../data/components.json', import.meta.url), 'utf8'));
const facets = Object.keys(data.tagFacets || {});
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const errors = [], seen = new Map();
for (const c of data.components) {
  if (!Array.isArray(c.tags) || !c.tags.length) { errors.push(`${c.id}: no tags`); continue; }
  for (const t of c.tags) {
    const [facet, name, ...more] = String(t).split('/');
    if (more.length || !name || !NAME.test(name)) errors.push(`${c.id}: "${t}" is not <facet>/<name> (lowercase, hyphenated)`);
    else if (!facets.includes(facet)) errors.push(`${c.id}: "${t}" uses facet "${facet}"; known facets: ${facets.join(', ')}`);
    (seen.get(t) || seen.set(t, []).get(t)).push(c.id);
  }
}
for (const [t, ids] of seen) if (ids.length > 1) console.log(`note: ${t} is shared by ${ids.join(', ')}`);

const i = process.argv.indexOf('--registry');
if (i > 0) { // optional: check against a registry manifest
  const src = process.argv[i + 1];
  const reg = /^https?:\/\//.test(src) ? await (await fetch(src)).json() : JSON.parse(readFileSync(src, 'utf8'));
  const known = new Map(reg.tags.map((t) => [t.tag, t]));
  for (const [t, ids] of seen) {
    if (!known.has(t)) errors.push(`${ids[0]}: "${t}" is not in the registry ${src}`);
    else if (known.get(t).status === 'deprecated') errors.push(`${ids[0]}: "${t}" is deprecated; use ${known.get(t).replaced_by}`);
  }
}
if (errors.length) { console.error(errors.join('\n')); console.error(`${errors.length} problem(s)`); process.exit(1); }
console.log(`${data.components.length} cards, ${seen.size} distinct tags, all valid${i > 0 ? ' and present in the registry' : ''}`);
