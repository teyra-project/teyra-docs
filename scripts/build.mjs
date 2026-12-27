import { cp, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { build as buildLanding } from '../landing/scripts/build.mjs';
import { site } from '../landing/src/site.mjs';
import { renderReference } from './sdk/site-api.mjs';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const docs = spawnSync(process.execPath, ['node_modules/vitepress/bin/vitepress.js', 'build', 'docs'], {
  stdio: 'inherit',
});
if (docs.error) throw docs.error;
if (docs.status !== 0) process.exit(docs.status ?? 1);

await buildLanding();
for (const path of ['index.html', 'en/index.html', 'assets']) {
  await cp(resolve('landing/dist', path), resolve('dist', path), { recursive: true });
}

// VitePress provides the documentation URLs. Its placeholders are replaced by the landing.
const sitemap = resolve('dist/sitemap.xml');
const body = await readFile(sitemap, 'utf8');
const base = site.url;
const missing = [base, base + 'en/'].filter(url => !body.includes('<loc>' + url + '</loc>'));
await writeFile(sitemap, body.replace('</urlset>', missing.map(url => '<url><loc>' + url + '</loc></url>').join('') + '</urlset>'));

await renderReference(resolve("dist"));
