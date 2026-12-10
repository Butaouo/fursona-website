import { readFile } from 'node:fs/promises';
import { webkit } from 'playwright';
const baseline = JSON.parse(await readFile(process.argv[2], 'utf8'));
const known = baseline.articles.filter(a=>a.kind==='diary');
if (!known.length) throw Error('No original diary routes to verify');
const browser = await webkit.launch();
try {
  const page = await browser.newPage({ locale:'zh-TW', reducedMotion:'reduce' });
  for (const [index,item] of known.entries()) {
    try {
      const dest = 'http://127.0.0.1:4188/#/archive/' + encodeURIComponent(item.id);
      await page.goto(dest);
      await page.getByRole('heading', { name:item.title['zh-TW'], level:1, exact:true }).waitFor({timeout:8000});
      if (page.url() !== dest) throw Error('Route changed');
    } catch { throw Error('Existing diary route ' + (index+1) + ' did not render'); }
  }
  console.log(known.length + ' original diary routes rendered in WebKit.');
} finally { await browser.close(); }
