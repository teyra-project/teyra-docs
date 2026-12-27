import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { pageLink } from '../../docs/.vitepress/sections.mjs';
import { site } from '../../landing/src/site.mjs';
import { descriptions, groupFor, groups, guideFor } from './groups.mjs';

const base = new URL(site.url);
const root = resolve(import.meta.dirname, '../..');
const langs = ['ru', 'en'];
const assetFolder = 'assets/sdk-reference';
const repository = 'https://github.com/teyra-project/teyra';
const href = (locale, ...parts) => base.pathname + pageLink(locale, ...parts).slice(1);
const apiHref = (locale, ...parts) => href(locale, 'sdk', 'api', ...parts);
const xml = value => escape(value);
const escape = value => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const id = name => 'item-' + Array.from(name, char => /[A-Za-z0-9_.-]/.test(char) ? char : '~' + char.codePointAt(0).toString(16)).join('');
const kinds = {
  struct: ['Структуры', 'Structs'], entity: ['Сущности', 'Entities'], enum: ['Перечисления', 'Enums'],
  type: ['Типы', 'Types'], interface: ['Интерфейсы', 'Interfaces'], function: ['Функции', 'Functions'],
  method: ['Методы', 'Methods'], macro: ['Макросы', 'Macros'], constant: ['Константы', 'Constants'],
  variable: ['Переменные', 'Variables'], field: ['Поля', 'Fields'], variant: ['Варианты', 'Variants'],
  intrinsic: ['Встроенные объявления', 'Compiler built-ins'],
  unavailable: ['Записи каталога', 'Catalog entries'],
};
const text = {
  ru: {
    title: 'Справочник API', book: 'Книга', guides: 'Гайды SDK', modules: 'Все модули', constants: 'Все константы',
    search: 'Найти модуль или объявление', placeholder: 'Например, std/ui/theme или UiMotion',
    filtered: 'Найдено', empty: 'Совпадений нет', more: 'Показать ещё', loadFail: 'Индекс поиска недоступен. Откройте модуль из списка ниже.',
    import: 'Импорт', declarations: 'Объявления', section: 'Разделы', targets: 'Цели', source: 'Объявлено в', code: 'Исходник',
    targetNote: 'Цели показывают, где доступно объявление. Для запуска могут потребоваться системные библиотеки, разрешения или SDK.',
    constantsText: 'Константы из всех модулей со ссылками на объявления и значения.',
    noMembers: 'Этот путь зарегистрирован в каталоге. Собственных доступных экспортов у него сейчас нет.',
    guide: 'Практическое руководство', declarationField: 'Поле', reexport: 'Исходное имя',
    catalogOnly: 'Имя сохранено в каталоге. Доступное объявление', previewLabel: 'Preview', mainLabel: 'Исходники main', localLabel: 'Локальный SDK', skip: 'Перейти к содержанию',
    capabilities: 'Возможности SDK', native: 'Платформенные API Teyra', index: 'Модули и экспорты',
  },
  en: {
    title: 'API reference', book: 'Book', guides: 'SDK guides', modules: 'All modules', constants: 'All constants',
    search: 'Find a module or declaration', placeholder: 'For example, std/ui/theme or UiMotion',
    filtered: 'Found', empty: 'No matches', more: 'Show more', loadFail: 'The search index is unavailable. Open a module from the list below.',
    import: 'Import', declarations: 'Declarations', section: 'Sections', targets: 'Targets', source: 'Declared in', code: 'Source',
    targetNote: 'Targets describe where a declaration is available. Runtime use can require system libraries, permissions, or an SDK.',
    constantsText: 'Constants from every module with links to declarations and values.',
    noMembers: 'This path is registered in the catalog. It currently has no available exports of its own.',
    guide: 'Practical guide', declarationField: 'Field', reexport: 'Original name',
    catalogOnly: 'Catalog name. Available declaration', previewLabel: 'Preview', mainLabel: 'Main source', localLabel: 'Local SDK', skip: 'Skip to content',
    capabilities: 'SDK capabilities', native: 'Teyra platform APIs', index: 'Modules and exports',
  },
};

export async function readCatalog() {
  return JSON.parse(gunzipSync(await readFile(join(root, 'data/sdk-api.json.gz'))));
}

function versions(entry, locale, catalog) {
  if (entry.versions === 3) return '';
  const labels = text[locale];
  const current = catalog.revision ? labels.mainLabel + ' ' + catalog.revision.slice(0, 8) : labels.localLabel;
  const edition = entry.versions === 1 ? catalog.version : current;
  return '<span class="api-tag">' + escape(edition) + '</span>';
}

function platforms(mask, catalog) {
  if (mask === (1 << catalog.targets.length) - 1) return '';
  const labels = [];
  const systems = new Map();
  catalog.targets.forEach(([os, arch, name], index) => {
    if (!systems.has(os)) systems.set(os, []);
    systems.get(os).push({ name, on: Boolean(mask & (1 << index)) });
  });
  const simple = {
    macos: 'macOS', linux: 'Linux', windows: 'Windows', ios: 'iOS', android: 'Android', wasm: 'WebAssembly', wasi: 'WASI',
  };
  for (const [os, list] of systems) {
    if (list.every(item => item.on)) labels.push(simple[os]);
    else labels.push(...list.filter(item => item.on).map(item => item.name));
  }
  return labels.map(label => '<span class="api-tag">' + escape(label) + '</span>').join('');
}

function shell(locale, path, title, content, description) {
  const copy = text[locale];
  const other = locale === 'ru' ? 'en' : 'ru';
  const pathUrl = part => new URL(apiHref(part, ...path), base).href;
  const to = (label, address, extra = '') => '<a href="' + escape(address) + '"' + extra + '>' + escape(label) + '</a>';
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escape(description)}">
<title>${escape(title)} · Teyra</title>
<link rel="canonical" href="${escape(pathUrl(locale))}">
<link rel="alternate" hreflang="ru" href="${escape(pathUrl('ru'))}">
<link rel="alternate" hreflang="en" href="${escape(pathUrl('en'))}">
<link rel="icon" href="${base.pathname}logo.svg">
<link rel="stylesheet" href="${base.pathname}${assetFolder}/style.css">
</head>
<body>
<a class="skip" href="#content">${copy.skip}</a>
<header class="api-header">
  <div class="api-nav">
    <a class="brand" href="${href(locale)}"><img src="${base.pathname}logo.svg" width="26" height="26" alt=""> Teyra</a>
    <nav aria-label="Teyra">
      ${to(copy.book, href(locale, 'book'))}
      ${to(copy.guides, href(locale, 'sdk'))}
      ${to('API', apiHref(locale))}
    </nav>
    ${to(other.toUpperCase(), apiHref(other, ...path), ' hreflang="' + other + '" class="language"')}
  </div>
</header>
<main id="content" class="api-content">${content}</main>
</body>
</html>`;
}

function routeOf(module) {
  return module.path.split('/');
}

function moduleLink(locale, module) {
  return '<a href="' + apiHref(locale, ...routeOf(module)) + '"><code>' + escape(module.path) + '</code></a>';
}

function createIndex(locale, catalog) {
  const copy = text[locale];
  const langIndex = locale === 'ru' ? 1 : 2;
  const paths = new Map(groups.map(group => [group[0], []]));
  for (const module of catalog.modules) paths.get(groupFor(module.path)[0]).push(module);
  const standard = catalog.modules.filter(item => item.kind === 'standard').length;
  const native = catalog.modules.length - standard;
  const published = catalog.modules.reduce((count, module) => count + module.api.length, 0);
  const status = locale === 'ru'
    ? `${standard} модулей std, ${native} платформенных пакетов и ${published.toLocaleString('ru')} объявлений.`
    : `${standard} std modules, ${native} platform packages, and ${published.toLocaleString('en')} declarations.`;
  const groupsHtml = groups.map(group => {
    const [key] = group;
    const modules = paths.get(key);
    if (!modules.length) return '';
    return `<section class="family" id="group-${key}"><details>
<summary><span>${escape(group[langIndex])}</span><span class="family-count">${modules.length}</span></summary>
<p>${escape(descriptions[key][langIndex - 1])}</p>
<ul>${modules.map(module => '<li>' + moduleLink(locale, module) + '</li>').join('')}</ul>
</details></section>`;
  }).join('');
  const content = `
<h1>${copy.title}</h1>
<p class="lead">${escape(status)} <span class="api-tag">${escape(catalog.version)}</span></p>
<form class="api-search" role="search" data-sdk-search data-index="${base.pathname}${assetFolder}/search.json"
 data-root="${apiHref(locale)}" data-found="${copy.filtered}" data-empty="${copy.empty}" data-failure="${escape(copy.loadFail)}">
<label for="query">${copy.search}</label>
<div class="search-tools">
<input type="search" id="query" name="q" spellcheck="false" autocomplete="off" placeholder="${escape(copy.placeholder)}">
<select name="kind" aria-label="${copy.declarations}">
  <option value="">${copy.index}</option>
  <option value="module">${copy.modules}</option>
  ${Object.entries(kinds).map(([value, labels]) => '<option value="' + value + '">' + escape(labels[langIndex - 1]) + '</option>').join('')}
</select>
</div>
<p data-count aria-live="polite"></p>
<ul class="api-results" data-results hidden></ul>
<button class="api-button" type="button" data-more hidden>${copy.more}</button>
</form>
<h2>${copy.capabilities}</h2>
<p class="api-links"><a href="${apiHref(locale, 'constants')}">${copy.constants}</a><a href="${href(locale, 'sdk')}">${copy.guides}</a></p>
<div class="families">${groupsHtml}</div>
<script type="module" src="${base.pathname}${assetFolder}/search.js"></script>`;
  return shell(locale, [], copy.title, content, status);
}

function importExample(module, item) {
  const variant = item.variants.find(record => record.versions & 1) ?? item.variants[0];
  if (!variant || variant.kind === 'unavailable' || variant.kind === 'intrinsic' && !variant.signature) return '';
  const symbol = item.name.split('.')[0];
  if (!/^[A-Za-z_][A-Za-z_0-9]*$/.test(symbol)) return '';
  return 'import { ' + symbol + ' } from "' + module.path + '";';
}

function renderVariant(locale, variant, module, catalog) {
  const copy = text[locale];
  const chunks = [];
  const tags = versions(variant, locale, catalog) + platforms(variant.mask, catalog);
  if (tags) chunks.push('<p class="api-tags">' + tags + '</p>');
  if (variant.signature) {
    const code = '<pre class="signature"><code>' + escape(variant.signature) + '</code></pre>';
    chunks.push(variant.signature.length > 1800
      ? '<details class="long-signature"><summary>' + (locale === 'ru' ? 'Полное объявление' : 'Full declaration') + '</summary>' + code + '</details>' : code);
  }
  if (variant.doc) chunks.push('<p class="api-doc">' + escape(variant.doc).replaceAll('\n', '<br>') + '</p>');
  if (variant.replacement) {
    const [packageName, symbol] = variant.replacement;
    const actual = catalog.modules.find(item => item.path === packageName && item.api.some(value => value.name === symbol));
    if (actual) chunks.push('<p class="api-origin">' + copy.catalogOnly + ' <a href="'
      + apiHref(locale, ...routeOf(actual)) + '#' + id(symbol) + '"><code>' + escape(packageName + ' · ' + symbol) + '</code></a></p>');
  }
  const underlying = catalog.modules.find(item => item.path === variant.definingModule);
  if (underlying && underlying !== module) {
    let code = '';
    const origin = underlying.api.find(item => item.name === variant.importName);
    if (origin) code = ' <a href="' + apiHref(locale, ...routeOf(underlying)) + '#' + id(origin.name) + '"><code>' + escape(origin.name) + '</code></a>';
    chunks.push('<p class="api-origin">' + copy.source + ' ' + moduleLink(locale, underlying) + code + '</p>');
  }
  const ref = variant.versions & 1 ? catalog.version : catalog.revision;
  if (ref && variant.source && variant.line > 0) {
    const path = variant.source.split('/').map(encodeURIComponent).join('/');
    chunks.push('<p class="api-origin"><a href="' + repository + '/blob/' + ref + '/' + path
      + '#L' + variant.line + '">' + copy.code + '</a></p>');
  }
  return chunks.join('');
}

function renderModule(locale, module, catalog) {
  const copy = text[locale];
  const langIndex = locale === 'ru' ? 0 : 1;
  const kindGroups = new Map();
  for (const item of module.api) {
    const kind = item.variants.find(value => value.versions & 1)?.kind ?? item.variants[0].kind;
    if (!kindGroups.has(kind)) kindGroups.set(kind, []);
    kindGroups.get(kind).push(item);
  }
  const groupsHtml = Object.entries(kinds).filter(([kind]) => kindGroups.has(kind));
  const toc = groupsHtml.map(([key, label]) => '<a href="#kind-' + key + '">' + escape(label[langIndex]) + '</a>').join('');
  const body = groupsHtml.map(([kind, label]) => `
<section class="api-section" id="kind-${kind}">
<h2>${escape(label[langIndex])}</h2>
${kindGroups.get(kind).map(item => `
<article class="declaration" id="${id(item.name)}">
<h3><a href="#${id(item.name)}"><code>${escape(item.name)}</code></a></h3>
${item.variants.map(variant => renderVariant(locale, variant, module, catalog)).join('')}
</article>`).join('')}
</section>`).join('');
  const category = groupFor(module.path);
  const guide = href(locale, ...guideFor(module.path, category));
  const sample = module.api.map(item => importExample(module, item)).find(Boolean);
  const content = `
<p class="breadcrumbs"><a href="${apiHref(locale)}">${copy.title}</a> <span aria-hidden="true">/</span>
<a href="${apiHref(locale)}#group-${category[0]}">${escape(category[langIndex + 1])}</a></p>
<h1><code>${escape(module.path)}</code></h1>
<p class="lead">${copy.targetNote}</p>
<div class="api-links"><a href="${guide}">${copy.guide}</a>${toc}</div>
${sample ? '<section class="import-block"><h2>' + copy.import + '</h2><pre class="signature"><code>' + escape(sample) + '</code></pre></section>' : ''}
${body || '<p>' + escape(copy.noMembers) + '</p>'}`;
  return shell(locale, routeOf(module), module.path, content, module.path + ' · ' + copy.title);
}

function allConstants(catalog) {
  return catalog.modules.flatMap(module => module.api.filter(item =>
    item.variants.some(value => value.kind === 'constant')
  ).map(item => [module, item]));
}

function constantsPage(locale, catalog) {
  const copy = text[locale];
  const constants = allConstants(catalog);
  const lines = constants.map(([module, item]) => `<li><a href="${apiHref(locale, ...routeOf(module))}#${id(item.name)}"><code>${escape(item.name)}</code></a> <span class="muted">${escape(module.path)}</span></li>`);
  const content = `<p class="breadcrumbs"><a href="${apiHref(locale)}">${copy.title}</a></p>
<h1>${copy.constants}</h1><p class="lead">${copy.constantsText}</p>
<ul class="constant-list">${lines.join('')}</ul>`;
  return shell(locale, ['constants'], copy.constants, content, copy.constantsText);
}

export function referenceRoutes(catalog) {
  return langs.flatMap(locale => {
    const rows = [[], ['constants'], ...catalog.modules.map(routeOf)];
    return rows.map(parts => ({
      url: new URL(apiHref(locale, ...parts), base).href,
      path: apiHref(locale, ...parts).slice(base.pathname.length),
      alternate: new URL(apiHref(locale === 'ru' ? 'en' : 'ru', ...parts), base).href,
      locale,
    }));
  });
}

export async function renderReference(dist) {
  const catalog = await readCatalog();
  const output = join(dist, assetFolder);
  await mkdir(output, { recursive: true });
  const assets = join(import.meta.dirname, 'assets');
  await copyFile(join(assets, 'style.css'), join(output, 'style.css'));
  await copyFile(join(assets, 'search.mjs'), join(output, 'search.js'));
  const search = catalog.modules.map(module => [
    module.path,
    module.api.map(item => [item.name, item.variants[0].kind, id(item.name)]),
  ]);
  await writeFile(join(output, 'search.json'), JSON.stringify(search));
  await Promise.all(langs.map(async locale => {
    const folder = join(dist, apiHref(locale).slice(base.pathname.length));
    await mkdir(join(folder, 'constants'), { recursive: true });
    await writeFile(join(folder, 'index.html'), createIndex(locale, catalog));
    await writeFile(join(folder, 'constants/index.html'), constantsPage(locale, catalog));
    // Batch writes to stay within file descriptor limits on development machines.
    for (let index = 0; index < catalog.modules.length; index += 32) {
      await Promise.all(catalog.modules.slice(index, index + 32).map(async module => {
        const path = join(folder, ...routeOf(module), 'index.html');
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, renderModule(locale, module, catalog));
      }));
    }
  }));
  const sitemap = join(dist, 'sitemap.xml');
  const urls = referenceRoutes(catalog).map(route =>
    '<url><loc>' + xml(route.url) + '</loc><xhtml:link rel="alternate" hreflang="' +
    (route.locale === 'ru' ? 'en' : 'ru') + '" href="' + xml(route.alternate) + '"/></url>');
  const body = await readFile(sitemap, 'utf8');
  await writeFile(sitemap, body.replace('</urlset>', urls.join('') + '</urlset>'));
  console.log('SDK reference built for ' + catalog.modules.length + ' modules and ' + allConstants(catalog).length + ' constants.');
}
