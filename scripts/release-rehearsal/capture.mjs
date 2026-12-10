import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
const digest = data => createHash('sha256').update(data).digest('hex');
const fetchPair = async () => {
  const fetchLive = async path => {
    const response = await fetch('https://longday.tw/' + path + '?' + Date.now(), {
      cache:'no-store', redirect:'error', signal:AbortSignal.timeout(25000)
    });
    if (!response.ok) throw Error('Live baseline HTTP ' + response.status);
    return Buffer.from(await response.arrayBuffer());
  };
  const [rawMarker, bytes] = await Promise.all(['publication-version.json','content/catalog.json'].map(fetchLive));
  const marker = JSON.parse(rawMarker);
  if (!/^[a-f0-9]{40}$/.test(marker.sha) || !/^[a-f0-9]{64}$/.test(marker.catalogHash) || digest(bytes) !== marker.catalogHash)
    throw Error('Live baseline checksums do not agree; rerun the rehearsal.');
  const live = JSON.parse(bytes);
  if (!Array.isArray(live.articles) || live.articles.length === 0 || !Array.isArray(live.products))
    throw Error('Live baseline catalog missing established articles');
  return {marker, live};
};
const [dest] = process.argv.slice(2);
const {marker, live} = await fetchPair();
if (!dest) throw Error('Missing destination');
const articles = live.articles.map(({id,kind,title,date,cover,blocks}) => ({id,kind,title,date,cover,
  blocks:blocks.filter(b=>b.type==='image').map(({type,src})=>({type,src})),
  blocksSha256:digest(JSON.stringify(blocks))}));
const products = live.products.map(({id,name,image,images})=>({id,name,image,images}));
await writeFile(dest, JSON.stringify({sha:marker.sha,catalogHash:marker.catalogHash,articles,products,relationship:live.relationship}), {mode:0o600});
console.log('Checksum-verified live baseline with ' + articles.length + ' articles.');
