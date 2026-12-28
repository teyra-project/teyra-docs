import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { root } from './build.mjs';
import { site, pageUrl } from '../src/site.mjs';

const combined = process.argv[2];
const dist = combined ? path.resolve(combined) : path.join(root, 'dist');
const publicRoot = new URL(site.url);
const decode = text => text.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>');
const requireValue = (condition, message) => { if (!condition) throw new Error(message); };

function localPath(url) {
  requireValue(url.origin === publicRoot.origin && url.pathname.startsWith(publicRoot.pathname), `Unexpected resource: ${url}`);
  const target = path.resolve(dist, decodeURIComponent(url.pathname.slice(publicRoot.pathname.length)));
  requireValue(target === dist || target.startsWith(dist + path.sep), `Invalid resource path: ${url}`);
  return target;
}

async function checkResource(value, current) {
  const url = new URL(decode(value), current);
  let target = localPath(url);
  if ((await stat(target)).isDirectory()) target = path.join(target, 'index.html');
  await stat(target);
  if (url.hash) {
    const body = await readFile(target, 'utf8');
    requireValue(body.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`), `Missing section: ${url}`);
  }
  return target;
}

const requiredMeta = [
  'description', 'author', 'application-name', 'color-scheme', 'robots',
  'og:type', 'og:site_name', 'og:locale', 'og:locale:alternate', 'og:url', 'og:title',
  'og:description', 'og:image', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt',
  'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt',
];
let links = 0;
for (const lang of ['ru', 'en']) {
  const current = pageUrl(lang);
  const html = await readFile(path.join(dist, lang === 'en' ? 'en/index.html' : 'index.html'), 'utf8');
  requireValue(html.includes('RELEASE PREVIEW') && html.includes('id="install"') && html.includes('data-release-version'), `${lang}: missing release preview`);
  for (const command of ['install.sh | sh', 'install.ps1 | iex', 'teyra self-update', 'teyra fmt', 'teyra lint']) {
    requireValue(html.includes(command), `${lang}: missing ${command}`);
  }
  requireValue(!/llvm|экспериментальн\w*\s+язык|experimental\s+(?:programming\s+)?language/i.test(html), `${lang}: invalid language positioning`);
  const metadata = new Map([...html.matchAll(/<meta\s+(?:name|property)="([^"]+)"\s+content="([^"]*)"\s*\/>/g)].map(([, key, value]) => [key, decode(value)]));
  for (const key of requiredMeta) requireValue(metadata.get(key), `${lang}: missing metadata ${key}`);
  requireValue(metadata.get('og:url') === current, `${lang}: incorrect Open Graph URL`);
  requireValue(metadata.get('author') === site.author, `${lang}: incorrect author`);
  requireValue(metadata.get('twitter:card') === 'summary_large_image', `${lang}: incorrect sharing card`);
  requireValue(html.includes(`<link rel="canonical" href="${current}"`), `${lang}: incorrect canonical`);
  for (const alternate of ['ru', 'en', 'x-default']) {
    const expected = pageUrl(alternate === 'en' ? 'en' : 'ru');
    requireValue(html.includes(`hreflang="${alternate}" href="${expected}"`), `${lang}: incorrect alternate ${alternate}`);
  }
  const github = html.match(/<a class="github-button"[^>]+>/g) ?? [];
  requireValue(github.length === 1 && github[0].includes('href="' + site.repository + '"'), lang + ': missing GitHub button');
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const url = new URL(decode(match[1]), current);
    if (match[0] === 'href="' + site.repository + '"') continue;
    if (!combined && /\/(?:en\/)?(?:book|sdk)\//.test(url.pathname)) continue;
    await checkResource(match[1], current);
    links++;
  }
  requireValue(metadata.get('twitter:image') === metadata.get('og:image'), `${lang}: sharing images differ`);
  const image = await readFile(await checkResource(metadata.get('og:image'), current));
  requireValue(image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), `${lang}: sharing image is not PNG`);
  requireValue(image.readUInt32BE(16) === 1200 && image.readUInt32BE(20) === 630, `${lang}: invalid sharing image dimensions`);
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  requireValue(json, `${lang}: missing structured data`);
  const data = JSON.parse(json[1]);
  requireValue(data['@context'] === 'https://schema.org', `${lang}: incorrect schema context`);
  const page = data['@graph']?.find(item => item['@type'] === 'WebPage');
  requireValue(page?.url === current && page?.inLanguage === lang, `${lang}: incorrect structured page data`);
}
const sitemap = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
requireValue((combined || locations.length === 2) && locations.includes(pageUrl('ru')) && locations.includes(pageUrl('en')), 'Invalid sitemap');
console.log(`Checked both languages, ${links} local links/assets, metadata, PNG previews, structured data, and sitemap.`);
