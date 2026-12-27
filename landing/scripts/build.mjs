import { mkdir, cp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { pageUrl } from '../src/site.mjs';

export const root = path.resolve(import.meta.dirname, '..');

export async function build() {
  const version = Date.now();
  const { content } = await import(`${pathToFileURL(path.join(root, 'src/content.mjs'))}?v=${version}`);
  const { renderPage } = await import(`${pathToFileURL(path.join(root, 'src/template.mjs'))}?v=${version}`);
  await mkdir(path.join(root, 'dist/en'), { recursive: true });
  await cp(path.join(root, 'src/assets'), path.join(root, 'dist/assets'), { recursive: true });
  await writeFile(path.join(root, 'dist/index.html'), renderPage(content.ru));
  await writeFile(path.join(root, 'dist/en/index.html'), renderPage(content.en));
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${pageUrl('ru')}</loc></url>
  <url><loc>${pageUrl('en')}</loc></url>
</urlset>
`;
  await writeFile(path.join(root, 'dist/sitemap.xml'), sitemap);
  console.log('Built Russian and English pages → dist/');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(root, 'scripts/build.mjs')) await build();
