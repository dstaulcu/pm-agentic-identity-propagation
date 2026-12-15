// Syncs GitHub issues labelled component:<id> into data/issues.json.
//   node scripts/sync-issues.mjs            # uses `gh issue list` in this repo (needs a GitHub remote + gh auth)
//   node scripts/sync-issues.mjs --fixture  # copies data/issues.sample.json (offline demo)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
const p = (f) => new URL(`../data/${f}`, import.meta.url);
const known = new Set(JSON.parse(readFileSync(p('components.json'))).components.map((c) => c.id));

if (process.argv.includes('--fixture')) {
  copyFileSync(p('issues.sample.json'), p('issues.json'));
  console.log('copied fixture -> data/issues.json');
  process.exit(0);
}
const raw = JSON.parse(execFileSync('gh', ['issue', 'list', '--state', 'all', '--limit', '1000',
  '--json', 'number,title,state,url,labels,assignees,updatedAt,createdAt,closedAt'], { encoding: 'utf8' }));
const issues = [];
for (const i of raw) {
  const ids = i.labels.map((l) => l.name).filter((n) => n.startsWith('component:')).map((n) => n.slice(10));
  if (!ids.length) continue;
  const mat = i.labels.map((l) => /^maturity:([0-3])$/.exec(l.name)).filter(Boolean).map((m) => +m[1]);
  for (const id of ids) if (!known.has(id)) console.warn(`#${i.number}: unknown component label "component:${id}"`);
  issues.push({ number: i.number, title: i.title, state: i.state.toLowerCase(), url: i.url,
    assignees: i.assignees.map((a) => a.login), components: ids.filter((id) => known.has(id)), maturity: mat.length ? Math.max(...mat) : null,
    createdAt: i.createdAt, closedAt: i.closedAt || null, updatedAt: i.updatedAt });
}
writeFileSync(p('issues.json'), JSON.stringify({ generatedAt: new Date().toISOString(), issues }, null, 2) + '\n');
console.log(`wrote ${issues.length} issues`);
