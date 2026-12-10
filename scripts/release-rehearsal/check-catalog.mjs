import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, sep } from 'node:path';
import { createHash } from 'node:crypto';
const [baselineFile, candidateFile] = process.argv.slice(2);
if (!baselineFile || !candidateFile) throw Error('Usage: node check-catalog.mjs <baseline.json> <built dist/content/catalog.json>');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const baseline = read(baselineFile), candidate = read(candidateFile), issues = [];
const media = x => [x.cover, x.image, ...(x.images ?? []), ...(x.blocks ?? []).filter(b => b.type === 'image').map(b => b.src)].filter(Boolean);
const checkMedia = src => {
  const url = new URL(src, 'https://longday.tw/');
  const root = resolve(dirname(candidateFile), '..');
  if (url.origin !== 'https://longday.tw' || !url.pathname.startsWith('/content/media/')) {issues.push('Unexpected media reference: ' + src); return;}
  const target = resolve(root, '.' + decodeURIComponent(url.pathname));
  if (!target.startsWith(root + sep) || !existsSync(target)) issues.push('Missing built media: ' + src);
};
for (const key of ['articles','products']) {
  if (!Array.isArray(baseline[key]) || !Array.isArray(candidate[key])) throw Error('Invalid ' + key + ' list');
  const published = new Map(candidate[key].map(e => [e.id,e]));
  if (published.size !== candidate[key].length) issues.push('Duplicate candidate IDs: ' + key);
  for (const prior of baseline[key]) {
    const entry = published.get(prior.id);
    if (!entry || entry.kind !== prior.kind) {issues.push('Missing or rerouted: ' + prior.id); continue;}
    const newMedia = new Set(media(entry));
    for (const src of media(prior)) if (!newMedia.has(src)) issues.push('Review removed/replaced media in ' + prior.id + ': ' + src);
    const authorship = key === 'articles' ? ['title','date'] : ['name'];
    for (const field of authorship) {
      if (prior[field] !== undefined && JSON.stringify(entry[field]) !== JSON.stringify(prior[field]))
        issues.push('Review changed ' + field + ': ' + prior.id);
    }
    if (prior.blocksSha256 && (!Array.isArray(entry.blocks) ||
        createHash('sha256').update(JSON.stringify(entry.blocks)).digest('hex') !== prior.blocksSha256))
      issues.push('Review changed article body: ' + prior.id);
  }
  for (const e of candidate[key]) for (const src of media(e)) checkMedia(src);
}
if (baseline.relationship && !candidate.relationship?.src) issues.push('Missing relationship art');
if (candidate.relationship?.src) checkMedia(candidate.relationship.src);
if (issues.length) {console.error(issues.join('\n')); process.exitCode = 1;}
else console.log('Existing entry IDs/routes and media preserved; ' + candidate.articles.length + ' articles, ' + candidate.products.length + ' products.');
