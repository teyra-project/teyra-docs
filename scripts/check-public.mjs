// Compare the deployed pages with this build. This read-only check is
// intentionally separate from the offline build and never publishes files.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { site } from '../landing/src/site.mjs';

const both = ['', 'book/', 'book/ownership/', 'book/references/', 'sdk/', 'sdk/std/ui/', 'sdk/std/ui/application/', 'sdk/std/system/battery/',
  'sdk/std/app/', 'sdk/std/app/docs/', 'sdk/std/app/docs/assets/', 'sdk/std/mobile/android/',
  'sdk/std/net/http2/frame/', 'sdk/std/router/host/', 'sdk/std/ffi/callback/mailbox/', 'sdk/std/db/mongodb/bson/',
  'sdk/std/ui/styles/', 'sdk/std/net/packets/', 'sdk/std/console/commands/', 'sdk/std/net/tcp/server/windows/',
  'sdk/std/ui/kit/', 'sdk/compatibility/', 'sdk/std/text/', 'sdk/std/forms/', 'sdk/std/reactivity/'];
const resources = ['search.js', 'search.json', 'tasks.json', 'style.css', 'library.js', 'cards.css', 'cards.js', 'descriptions-ru.json', 'descriptions-en.json'];
const pages = [
  ...both, ...both.map(path => 'en/' + path),
  ...resources.map(path => 'assets/sdk/' + path), 'assets/github.svg', 'assets/style.css', 'sitemap.xml',
];
const dist = resolve(import.meta.dirname, '../dist');

export function buildPath(page) {
  // Additional arguments must stay on the configured site, including after
  // path normalization. These are site-relative paths, never arbitrary URLs.
  if (typeof page !== 'string' || !/^(?:[\w.-]+\/)*[\w.-]*$/.test(page) ||
      page.split('/').some(part => part === '.' || part === '..')) {
    throw new Error('Expected a site-relative path');
  }
  return !page || page.endsWith('/') ? page + 'index.html' : page;
}

export async function checkPage(page, read = path => readFile(resolve(dist, path)), request = fetch) {
  const local = await read(buildPath(page));
  const url = new URL(page, site.url);
  const response = await request(url, { redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' for ' + url);
  const publicBody = Buffer.from(await response.arrayBuffer());
  if (!publicBody.equals(local)) throw new Error('Published bytes differ from dist at ' + url);
}

async function verify(extra) {
  const queue = [...new Set([...pages, ...extra])];
  for (const page of queue) buildPath(page);
  const total = queue.length;
  const failures = [];
  async function worker() {
    while (queue.length) {
      const page = queue.shift();
      try {
        await checkPage(page);
      } catch (error) {
        failures.push(page + ' ' + (error.cause?.message || error.message));
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log((total - failures.length) + '/' + total + ' public files match dist at ' + site.url);
  if (failures.length) {
    for (const message of failures.sort()) console.error(message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  await verify(process.argv.slice(2));
}
