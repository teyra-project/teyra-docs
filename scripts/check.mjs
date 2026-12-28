import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { site } from '../landing/src/site.mjs';
import { book, pageLink, sdk } from '../docs/.vitepress/sections.mjs';
import { apiHref, readCatalog, referenceRoutes, variantId, parameterNames } from './sdk/site-api.mjs';
import { prepare } from './sdk/render-calls.mjs';
import { kindOf } from './sdk/render-types.mjs';
import { libraries } from './sdk/libraries.mjs';
import { moduleCases, readScenarios, taskIndex } from './sdk/recipes.mjs';
import { find } from './sdk/assets/search.mjs';
import { findTasks } from './sdk/assets/tasks.mjs';
import { isFunction } from './sdk/call-examples.mjs';

const base = new URL(site.url);
assert(site.repository === 'https://github.com/teyra-project/teyra', 'Wrong public Teyra repository');
const dist = resolve(import.meta.dirname, '../dist');
const decode = text => text
  .replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'");
const externalRelease = ['install.sh', 'install.ps1', 'releases/preview.txt'].map(path => new URL(path, base).pathname);
const expected = [];
for (const locale of ['ru', 'en']) {
  const route = (...parts) => new URL(pageLink(locale, ...parts).replace(/^\//, ''), base).href;
  expected.push(route(), route('book'), route('sdk'));
  expected.push(...book.map(([slug]) => route('book', slug)));
  expected.push(...sdk.flatMap(([kind, , , topics]) => topics.map(([slug]) => route('sdk', kind, slug))));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const paths = new Map();
const fragments = new Map();
const collectIds = html => [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);

async function verifyLink(value, current) {
  const link = new URL(decode(value), current);
  if (link.origin !== base.origin || externalRelease.includes(link.pathname)) return;
  assert(link.pathname.startsWith(base.pathname), 'Link leaves the site mount at ' + current + ' → ' + link);
  let target = resolve(dist, decodeURIComponent(link.pathname.slice(base.pathname.length)));
  assert(target === dist || target.startsWith(dist + sep), 'Invalid path ' + link);
  if (!paths.has(target)) {
    const file = (await stat(target)).isDirectory() ? resolve(target, 'index.html') : target;
    if (file !== target) await stat(file);
    paths.set(target, file);
  }
  target = paths.get(target);
  if (link.hash) {
    if (!fragments.has(target)) fragments.set(target, new Set(collectIds(await readFile(target, 'utf8'))));
    assert(fragments.get(target).has(decodeURIComponent(link.hash.slice(1))), 'Missing anchor ' + link);
  }
}

const catalog = await readCatalog();
const checks = prepare(catalog, apiHref);
const scenarios = readScenarios(catalog);
const failedPreview = v => checks.data.get(v)?.readers?.preview?.passed === false;
const tree = libraries(catalog);
// Every std section must lead to working usage, including namespaces that
// cannot be imported directly. Verify guide sources in both languages so a
// new walkthrough cannot silently vanish from the library pages or search.
const usage = new Map(catalog.modules.map(m => [m.path, moduleCases(scenarios, m)]));
const indexedTasks = JSON.parse(await readFile(resolve(dist, 'assets/sdk/tasks.json'), 'utf8'));
assert(JSON.stringify(indexedTasks) === JSON.stringify(taskIndex(scenarios, catalog)), 'Outdated SDK task search');
for (const path of Object.keys(tree.syntax)) {
  const actual = findTasks(indexedTasks, path);
  for (const task of scenarios.byImport.get(path) ?? []) {
    assert(actual.some(t => t.module === task.module && t.id === task.id), 'Unsearchable syntax example ' + task.file);
  }
}
const rootsWithUsage = new Set([...usage].filter(([, cases]) => cases.primary.length)
  .map(([path]) => path.split('/').slice(0, 2).join('/')));
for (const path of tree.roots.std) {
  assert(rootsWithUsage.has(path), 'Missing usage under ' + path);
  assert(findTasks(indexedTasks, path).length, 'Unsearchable SDK section ' + path);
}
const exampleNames = new Set();
const recipeFiles = records => new Set(records.flatMap(r => [r.file, ...r.companions.map(c => c.name)]));
const allFiles = recipeFiles(scenarios.all);
const guides = sdk.flatMap(([section, , , topics]) => topics.map(([slug]) => section + '/' + slug));
for (const guide of ['', ...guides]) {
  const files = guide ? recipeFiles(scenarios.byGuide.get(guide) ?? []) : allFiles;
  assert(files.size, 'No library examples for guide ' + guide);
  for (const locale of ['', 'en']) {
    const path = resolve(import.meta.dirname, '../docs', locale, 'sdk', guide, 'index.md');
    const source = await readFile(path, 'utf8');
    for (const [, file] of source.matchAll(/^<<<\s+@\/\.\.\/examples\/([\w./-]+\.te)/gm)) {
      assert(files.has(file), 'Missing SDK scenario for ' + file + ' in ' + path);
      exampleNames.add(file);
    }
  }
}

const apiPaths = referenceRoutes(catalog).map(route => route.url);
const searchIndex = JSON.parse(await readFile(resolve(dist, 'assets/sdk/search.json'), 'utf8'));
const details = new Map(await Promise.all(['ru', 'en'].map(async locale => [
  locale, JSON.parse(await readFile(resolve(dist, 'assets/sdk/descriptions-' + locale + '.json'), 'utf8')),
])));
const symbolsByModule = new Map(searchIndex);
assert(symbolsByModule.size === catalog.modules.length, 'API modules missing from search');
const apiModules = new Map();
let constants = 0;
for (const [mi, module] of catalog.modules.entries()) {
  assert(searchIndex[mi][0] === module.path, 'Index order changed at ' + module.path);
  if (module.kind === 'standard') {
    for (const item of module.api) {
      assert(item.variants.every(variant => variant.versions & 2), 'Retired standard export in reference: ' + module.path + '.' + item.name);
    }
  }
  const search = symbolsByModule.get(module.path) ?? [];
  const entries = new Map(search.map(([name, kind, anchor]) => [name, { kind, anchor }]));
  assert(entries.size === module.api.length && entries.size === search.length, 'Invalid search entries for ' + module.path);
  for (const [ii, item] of module.api.entries()) {
    const indexed = entries.get(item.name);
    assert(search[ii][0] === item.name && search[ii][3].length === item.variants.length, 'Variant list missing in ' + module.path);
    for (const [vi, v] of item.variants.entries()) {
      const [versions, mask, anchor, params, issue] = search[ii][3][vi];
      assert(issue === (failedPreview(v) ? 1 : undefined), 'Wrong Preview status on ' + item.name);
      assert((params ?? null) === parameterNames(v), 'Stale argument list in search for ' + item.name);
      assert(versions === v.versions && mask === v.mask && (!anchor || anchor === variantId(module, item, v)), 'Stale variant ' + item.name);
      for (const [language, descriptions] of details) {
        const [purpose, sig] = descriptions[mi][ii][vi];
        assert(sig === (v.signature?.replace(/\s+/g, ' ') ?? ''), 'Stale ' + language + ' signature for ' + item.name);
        if (isFunction(v)) assert(purpose && sig, 'Missing ' + language + ' search description for ' + item.name);
      }
    }
    assert(indexed?.kind === kindOf(item) && indexed.anchor, 'Missing search entry for ' + module.path + ' ' + item.name);
    if (item.variants.some(variant => variant.kind === 'constant')) constants++;
  }
  for (const locale of ['ru', 'en']) {
    const route = pageLink(locale, 'sdk', ...module.path.split('/')).slice(1);
    apiModules.set(route, { search, module });
  }
}
for (const [language, entries] of details) {
  const first = query => find(searchIndex, entries, { query })[0];
  const split = first('std/text#split(text,separator)');
  const limited = first('std/text#split(text,separator,limit)');
  assert(split?.[0] === 'std/text' && limited?.[0] === 'std/text' && split[2] !== limited[2],
    'Wrong ' + language + ' overload in the SDK walkthrough');
  const bind = first('std/forms#Field.bind()');
  const connect = first('Field.bind(connect)');
  assert(bind?.[0] === 'std/forms' && connect?.[0] === 'std/forms' && bind[2] !== connect[2],
    'Wrong ' + language + ' overload for Field.bind');
  assert(first('std/bytes#byteParts')?.[1] === 'byteParts', 'Wrong case for a function sharing a type name');
  assert(first('std/bytes#ByteParts')?.[1] === 'ByteParts', 'Wrong case for a type sharing a function name');
  assert(first('std/system/documents/platform/native.ios#nativeDocumentAdapter')?.[1] === 'nativeDocumentAdapter',
    'Cannot search a platform module with a dot in its name');
  assert(first('std/text.graphemeCount')?.[1] === 'graphemeCount', 'Cannot search by module and symbol');
  assert(first('std/ui/kit/controls#CheckboxGroup.disabled bool')?.[1] === 'CheckboxGroup.disabled',
    'Cannot search for a typed field');
}
const apiSet = new Set(apiPaths);
const isApi = url => apiSet.has(url);
assert(find(searchIndex, null, { query: '', kind: 'constant' }).length === constants,
  'SDK search must list every exported constant');
const landingPaths = new Set([base.pathname, new URL('en/', base).pathname]);
expected.push(...apiPaths);
const pages = new Set(expected);
assert(pages.size === expected.length, 'A site route is duplicated');

let links = 0;
for (const canonical of expected) {
  const path = canonical.slice(base.href.length);
  const body = await readFile(resolve(dist, path, 'index.html'), 'utf8');
  assert(body.includes('rel="canonical" href="' + canonical + '"'), 'Canonical URL missing for ' + canonical);
  const header = body.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0] ?? '';
  const repository = [...header.matchAll(/<a\s[^>]+>/g)].filter(([tag]) => tag.includes('href="' + site.repository + '"'));
  assert(repository.length === 1, 'Expected one GitHub link in the header at ' + canonical);
  const [github] = repository[0];
  const label = path.startsWith('en/') ? 'Teyra on GitHub' : 'Teyra на GitHub';
  assert(github.includes('aria-label="' + label + '"') && github.includes('target="_blank"') &&
    github.includes('rel="noopener noreferrer"'), 'Incorrect GitHub link at ' + canonical);
  if (/^(?:en\/)?(?:book|sdk)\/$/.test(path) && catalog.revision) {
    assert(body.includes(catalog.revision.slice(0, 8)) && body.includes(catalog.version),
      'Page built against a different SDK snapshot at ' + canonical);
  }
  const locale = path.startsWith('en/') ? 'en' : 'ru';
  if (/^(?:en\/)?sdk\/$/.test(path)) {
    assert(body.includes('data-directory="sdk"'), 'Missing SDK directory at ' + canonical);
    for (const key of [...tree.roots.std, ...tree.roots.native]) {
      assert(body.includes('href="' + apiHref(locale, ...key.split('/')) + '"'), 'Missing library link ' + key);
    }
  }
  const lib = tree.nodes.get(path.replace(/^(?:en\/)?sdk\//, '').replace(/\/$/, ''));
  if (lib) {
    for (const key of lib.children) {
      assert(body.includes('href="' + apiHref(locale, ...key.split('/')) + '"'), 'Missing submodule ' + key);
    }
    assert(lib.package === body.includes('data-declarations'), 'Unexpected import on directory ' + path);
    if (lib.syntax) {
      const cases = scenarios.byImport.get(lib.path);
      assert(cases?.length && body.includes('class="syntax-tag"'), 'Missing grammar or program ' + path);
      const ids = collectIds(body);
      assert(ids.length === new Set(ids).size, 'Duplicate syntax anchor ' + path);
      for (const record of cases) assert(ids.includes(record.id), 'Missing syntax example ' + record.file);
      for (const name of Object.keys(lib.syntax.groups)) assert(ids.includes('item-' + name), 'Missing grammar group ' + name);
    }
  }
  const indexed = apiModules.get(path);
  if (indexed) {
    const { module, search } = indexed;
    assert(body.includes('data-import-main') === Boolean(module.mainOnly),
      'Wrong SDK import availability at ' + canonical);
    const ids = collectIds(body);
    const anchors = new Set(ids);
    fragments.set(resolve(dist, path, 'index.html'), anchors);
    assert(anchors.size === ids.length, 'Duplicate API anchor in ' + canonical);
    assert(search.every(([, , anchor]) => anchors.has(anchor)), 'Missing API anchor in ' + canonical);
    const cases = usage.get(module.path);
    for (const task of cases.related) {
      const url = apiHref(locale, ...task.module.split('/')) + '#' + task.id;
      assert(body.includes('href="' + url + '"'), 'Missing example link ' + url + ' from ' + path);
    }
    for (const task of cases.primary) {
      assert(anchors.has(task.id), 'Missing scenario in ' + canonical + '#' + task.id);
      if (task.shared) {
        const original = apiHref(locale, ...task.module.split('/')) + '#' + task.id;
        assert(body.includes('href="' + original + '"'), 'Missing shared declaration source ' + original);
      }
      assert(body.indexOf('id="' + task.id + '"') < body.indexOf('id="api"'), 'Usage must precede API in ' + canonical);
    }
    assert(body.split('class="declaration"').length - 1 === module.api.length, 'Missing cards in ' + canonical);
    const signatures = module.api.flatMap(it => it.variants.filter(isFunction));
    const calls = signatures.length;
    const typed = signatures.filter(v => !v.call.native).length;
    const errors = signatures.filter(failedPreview).length;
    const preview = signatures.filter(v => checks.data.get(v)?.readers?.preview?.passed === true).length;
    assert(body.split('class="warning preview-error"').length - 1 === errors, 'Preview diagnostics missing in ' + canonical);
    assert(body.split(' · main · Preview</span>').length - 1 === preview, 'Preview checks missing in ' + canonical);
    assert(body.split('class="typed"').length - 1 === typed, 'Incomplete typed examples in ' + canonical);
    assert(body.split('teyra check example.te --target ').length - 1 === typed, 'Missing check command in ' + canonical);
    for (const item of module.api) for (const v of item.variants) {
      assert(anchors.has(variantId(module, item, v)), 'Missing overload in ' + canonical + '#' + item.name);
    }
    const variants = module.api.reduce((count, it) => count + (it.variants.length > 1 ? it.variants.length : 0), 0);
    assert([...body.matchAll(/class="variant-link" href="#[^"]+"><code>[^<]+<\/code>/g)].length === variants,
      'Unnamed overload links in ' + canonical);
    for (const css of ['purpose', 'api-types', 'passed']) {
      assert(body.split('class="' + css + '"').length - 1 === calls, 'Incomplete ' + css + ' in ' + canonical);
    }
  }
  assert(!/href="[^"]*\/sdk\/api\//.test(body), 'Old SDK link at ' + canonical);
  if (/^(?:en\/)?sdk\/compatibility\/$/.test(path) && checks.readers) {
    assert(body.includes(catalog.version) && body.includes(catalog.revision.slice(0, 8)), 'Old SDK editions at ' + canonical);
    assert(body.split('<li data-preview-error>').length - 1 === checks.readers.preview.errors.size,
      'Preview exception list is incomplete at ' + canonical);
    const affected = catalog.modules.filter(m => m.api.some(i => i.variants.some(failedPreview))).length;
    assert(body.split('<section data-issue-group>').length - 1 === affected, 'Missing affected modules at ' + canonical);
    assert(body.includes('data-issue-filter') === Boolean(affected), 'Incorrect compatibility filter at ' + canonical);
    assert(!body.includes('!reference-capture'), 'Internal diagnostic code leaked into ' + canonical);
  }
  if (!isApi(canonical) && /^(?:en\/)?sdk\/[\w-]+\/[\w-]+\/$/.test(path)) {
    assert(body.split('data-guide-api').length === 2 && body.split('id="api"').length === 2 &&
      body.includes('class="guide-jump vp-raw"'), 'Missing guide reference or API shortcut in ' + canonical);
    const count = body.split('class="guide-code sdk-cards"').length - 1;
    assert(count && body.split('data-download=').length - 1 === count, 'Missing guide source downloads in ' + canonical);
  }
  const isLanding = path === '' || path === 'en/';
  if (!isLanding && !isApi(canonical)) {
    for (const [tag] of body.matchAll(/<a\s[^>]+>/g)) {
      const href = tag.match(/\shref="([^"]+)"/)?.[1];
      if (!href) continue;
      const link = new URL(decode(href), canonical);
      if (link.origin === base.origin && landingPaths.has(link.pathname)) {
        assert(/\starget="[^"]+"/.test(tag), 'Landing link must load its own document at ' + canonical + ' → ' + link);
      }
    }
  }
  if (isLanding) {
    for (const value of ['data-pulsar', 'id="install"', 'teyra self-update', 'data-release-index']) {
      assert(body.includes(value), 'Missing landing feature ' + value);
    }
  } else if (!isApi(canonical) && !/^(?:en\/)?(?:book|sdk)\/$/.test(path) && !path.endsWith('book/project/')) {
    assert(body.includes('language-te'), 'Teyra example missing for ' + canonical);
  }
  for (const match of body.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    await verifyLink(match[1], canonical);
    links++;
  }
}

// Previously shared URLs must preserve bookmarks but must never become duplicate pages.
for (const locale of ['ru', 'en']) {
  const paths = ['', 'compatibility', 'constants', ...catalog.modules.map(m => m.path)];
  for (const old of paths) {
    const file = resolve(dist, (locale === 'en' ? 'en/' : '') + 'sdk/api/', old, 'index.html');
    const stub = await readFile(file, 'utf8');
    const target = old === 'constants' ? apiHref(locale) + '?kind=constant' :
      old ? apiHref(locale, ...old.split('/')) : apiHref(locale);
    assert(stub.includes('content="noindex"') && !stub.includes('data-declarations') &&
      stub.includes('location.replace') && stub.includes('location.hash') &&
      stub.includes('rel="canonical" href="' + new URL(target, base).href + '"'), 'Unexpected redirect ' + file);
  }
}

const sitemap = await readFile(resolve(dist, 'sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert(sitemapUrls.length === expected.length && expected.every(url => sitemapUrls.includes(url)), 'Unexpected sitemap coverage');
for (const [, alt] of sitemap.matchAll(/href="([^"]+)"/g)) {
  assert(pages.has(alt), 'Unexpected sitemap alternate ' + alt);
}
const docsAssets = await readdir(resolve(dist, 'assets/chunks'));
assert(['root', 'en'].every(lang => docsAssets.some(name => name.includes('@localSearchIndex' + lang + '.'))), 'Search index missing');

console.log('Checked ' + tree.roots.std.length + ' std sections, ' + scenarios.all.length +
  ' workflows and ' + exampleNames.size + ' guide files in both languages.');
console.log('Checked ' + expected.length + ' pages, ' + links + ' links and assets, search index and sitemap.');
