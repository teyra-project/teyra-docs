import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { data as snapshot } from './snapshot.mjs';
import { pageLink } from '../../docs/.vitepress/sections.mjs';
import { site } from '../../landing/src/site.mjs';
import { descriptions, groupFor, groups, guideFor } from './groups.mjs';

import { prepare, renderCall, escape, id, codeBlock, sourceLocation, inline } from './render-calls.mjs';
import { explainIssue } from './preview-issues.mjs';
import { readScenarios, language, taskIndex } from './recipes.mjs';
import { kindOf, membersOf, memberId, renderType } from './render-types.mjs';
import { scenario, scenarioIndex, relatedCases, targetTags } from './render-scenarios.mjs';
import { importFor, isFunction, callKey, parameterNames } from './call-examples.mjs';
export { parameterNames };

const base = new URL(site.url);
const langs = ['ru', 'en'];
const assetFolder = 'assets/sdk-reference';
export const href = (locale, ...parts) => base.pathname + pageLink(locale, ...parts).slice(1);
export const apiHref = (locale, ...parts) => href(locale, 'sdk', 'api', ...parts);
const xml = value => escape(value);

const kinds = {
  function: ['Функции', 'Functions'], method: ['Методы', 'Methods'], event: ['События', 'Events'],
  struct: ['Структуры', 'Structs'], entity: ['Сущности', 'Entities'], enum: ['Перечисления', 'Enums'],
  type: ['Типы', 'Types'], interface: ['Интерфейсы', 'Interfaces'], macro: ['Макросы', 'Macros'],
  constant: ['Константы', 'Constants'], variable: ['Переменные', 'Variables'],
  field: ['Поля', 'Fields'], variant: ['Варианты', 'Variants'],
  intrinsic: ['Встроенные объявления', 'Compiler built-ins'],
  unavailable: ['Записи каталога', 'Catalog entries'],
};

const text = {
  ru: {
    title: 'Справочник API', book: 'Книга', guides: 'Гайды SDK', modules: 'Все модули', constants: 'Все константы',
    search: 'Поиск по задаче, функции или типу', placeholder: 'Заголовок окна, Field.bind() или std/net',
    version: 'Версия', allVersions: 'Все версии', allSystems: 'Все цели', overload: 'Вариант',
    onPage: 'В этом модуле', onPagePlaceholder: 'Имя, тип или назначение', toIndex: 'К началу модуля',
    scope: 'Без пометки версии объявление есть и в Preview, и в main. Метка main указывает на версию в разработке. У каждого примера указано, какими компиляторами проверены его типы.',
    compatibility: 'Совместимость с Preview', issue: 'Ошибка проверки в Preview',
    filtered: 'Объявления и модули ·', empty: 'Нет подходящих объявлений и модулей', more: 'Показать ещё', loadFail: 'Индекс поиска недоступен. Откройте модуль из списка ниже.',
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
    search: 'Search by task, name or type', placeholder: 'Try title bar, Field.bind() or std/net',
    version: 'Version', allVersions: 'All versions', allSystems: 'All targets', overload: 'Variant',
    onPage: 'In this module', onPagePlaceholder: 'Name, type or purpose', toIndex: 'Back to module',
    scope: 'Unmarked declarations exist in both Preview and main. The main tag marks a development snapshot. Each example lists the compilers that accepted it.',
    compatibility: 'Preview compatibility', issue: 'Failed check in Preview',
    filtered: 'Declarations and modules ·', empty: 'No matching declarations or modules', more: 'Show more', loadFail: 'The search index is unavailable. Open a module from the list below.',
    import: 'Import', declarations: 'Declarations', section: 'Sections', targets: 'Targets', source: 'Declared in', code: 'Source',
    targetNote: 'Targets describe where a declaration is available. Runtime use can require system libraries, permissions, or an SDK.',
    constantsText: 'Constants from every module with links to declarations and values.',
    noMembers: 'This path is registered in the catalog. It currently has no available exports of its own.',
    guide: 'Practical guide', declarationField: 'Field', reexport: 'Original name',
    catalogOnly: 'Catalog name. Available declaration', previewLabel: 'Preview', mainLabel: 'Main source', localLabel: 'Local SDK', skip: 'Skip to content',
    capabilities: 'SDK capabilities', native: 'Teyra platform APIs', index: 'Modules and exports',
  },
};

export async function readCatalog(directory = snapshot) {
  return JSON.parse(gunzipSync(await readFile(join(directory, 'sdk-api.json.gz'))));
}

function versions(entry, locale, catalog) {
  if (entry.versions === 3) return '';
  const labels = text[locale];
  const current = catalog.revision ? labels.mainLabel + ' ' + catalog.revision.slice(0, 8) : labels.localLabel;
  const edition = entry.versions === 1 ? catalog.version : current;
  return '<span class="api-tag" title="' + escape(edition) + '">' + (entry.versions === 1 ? 'Preview' : 'main') + '</span>';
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
<script>try{const t=localStorage.getItem('vitepress-theme-appearance')||'dark';document.documentElement.classList.toggle('dark',t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches))}catch{document.documentElement.classList.add('dark')}</script>
<link rel="stylesheet" href="${base.pathname}${assetFolder}/cards.css">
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
    <button type="button" data-theme class="appearance" aria-label="${locale === 'ru' ? 'Сменить тему' : 'Toggle color theme'}" hidden></button>
    ${to(other.toUpperCase(), apiHref(other, ...path), ' hreflang="' + other + '" class="language"')}
  </div>
</header>
<main id="content" class="api-content">${content}</main>
<script type="module" src="${base.pathname}${assetFolder}/reference.js"></script>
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
<p class="lead">${escape(status)} <span class="api-tag">${escape(catalog.version)}</span> <span class="api-tag">main ${escape(catalog.revision?.slice(0, 8) ?? 'local')}</span></p>
<form class="api-search" role="search" data-sdk-search data-index="${base.pathname}${assetFolder}/search.json" data-details="${base.pathname}${assetFolder}/descriptions-${locale}.json"
 data-root="${apiHref(locale)}" data-issue="${copy.issue}" data-found="${copy.filtered}" data-empty="${copy.empty}" data-failure="${escape(copy.loadFail)}">
<label for="query">${copy.search}</label>
<div class="search-tools">
<input type="search" id="query" name="q" spellcheck="false" autocomplete="off" placeholder="${escape(copy.placeholder)}">
<select name="kind" aria-label="${copy.declarations}">
  <option value="">${copy.index}</option>
  <option value="module">${copy.modules}</option>
  ${Object.entries(kinds).map(([value, labels]) => '<option value="' + value + '">' + escape(labels[langIndex - 1]) + '</option>').join('')}
</select>
<select name="version" aria-label="${copy.version}">
  <option value="">${copy.allVersions}</option>
  <option value="preview">Preview</option>
  <option value="main">main</option>
</select>
<select name="target" aria-label="${copy.targets}">
  <option value="">${copy.allSystems}</option>
  ${catalog.targets.map(([os, arch, label]) => '<option value="' + os + '-' + arch + '">' + escape(label) + '</option>').join('')}
</select>
</div>
<section hidden data-task-results="${base.pathname}${assetFolder}/tasks.json" aria-live="polite">
<h2></h2><ul></ul><button class="api-button" type="button" hidden>${copy.more}</button>
</section>
<p data-count aria-live="polite"></p>
<ul class="api-results" data-results hidden></ul>
<button class="api-button" type="button" data-more hidden>${copy.more}</button>
</form>
<p class="api-origin">${copy.scope} <a href="${apiHref(locale, 'compatibility')}">${copy.compatibility}</a></p>
<h2>${copy.capabilities}</h2>
<p class="api-links"><a href="${apiHref(locale, 'constants')}">${copy.constants}</a><a href="${href(locale, 'sdk')}">${copy.guides}</a></p>
<div class="families">${groupsHtml}</div>`;
  return shell(locale, [], copy.title, content, status);
}

function importExample(module, item) {
  const variant = item.variants.find(record => record.versions & 1) ?? item.variants[0];
  if (!variant || ['unavailable', 'field', 'variant'].includes(variant.kind)) return '';
  if (variant.kind === 'intrinsic' && !variant.signature || variant.call?.native) return '';
  return importFor(module, item, variant);
}

// Keep overload URLs stable when other overloads are added or reordered.
export function variantId(module, item, variant) {
  return 'variant-' + id(item.name).slice(5) + '-' + callKey(module, item, variant);
}

function renderVariant(locale, item, variant, module, catalog, context, index, link) {
  const copy = text[locale];
  const key = variantId(module, item, variant);
  const shape = parameterNames(variant);
  const hint = shape === null ? '' : ' data-params="' + escape(shape) + '"';
  const chunks = ['<div class="api-variant" id="' + key + '"' + hint + '>'];
  const overloaded = item.variants.length > 1;
  const params = shape === null ? '' : '(' + escape(shape.replaceAll(',', ', ')) + ')';
  const label = '<code>' + escape(item.name) + params + '</code>';
  const anchor = overloaded
    ? '<a class="variant-link" href="#' + key + '">' + label + '<span class="overload">' + copy.overload + ' ' + (index + 1) + '</span></a>'
    : '<a href="#' + id(item.name) + '">' + label + '</a>';
  const tags = versions(variant, locale, catalog) + targetTags(locale, variant.mask, catalog);
  chunks.push('<div class="card-heading"><h3>' + anchor + '</h3><div class="api-tags">' + tags + '</div></div>');
  if (isFunction(variant)) {
    chunks.push(renderCall(locale, module, item, variant, catalog, context, link));
  } else {
    const details = context.scenarios?.contracts.get(module.path)?.types?.[item.name];
    chunks.push(renderType(locale, item, variant, key, details, context.lookup(locale, module, variant), link));
  }

  if (variant.replacement) {
    const [packageName, symbol] = variant.replacement;
    const actual = context.byPath.get(packageName);
    if (actual && actual.api.some(entry => entry.name === symbol)) {
      chunks.push('<p class="api-origin">' + copy.catalogOnly + ' <a href="'
        + apiHref(locale, ...routeOf(actual)) + '#' + id(symbol) + '"><code>' + escape(packageName + ' · ' + symbol) + '</code></a></p>');
    }
  }
  const originParts = [];
  const underlying = context.byPath.get(variant.definingModule);
  if (underlying && underlying !== module) {
    const origin = underlying.api.find(entry => entry.name === (variant.importName ?? item.name));
    let code = '';
    if (origin) code = ' <a href="' + apiHref(locale, ...routeOf(underlying)) + '#' + id(origin.name) + '"><code>' + escape(origin.name) + '</code></a>';
    originParts.push(copy.source + ' ' + moduleLink(locale, underlying) + code);
  }
  const main = variant.versions & 2 ? sourceLocation(variant.source, variant.line) : '';
  const preview = variant.versions & 1
    ? sourceLocation(variant.previewSource ?? variant.source, variant.previewLine ?? variant.line) : '';
  const source = (label, location) => {
    originParts.push(escape(label) + ' · <code>' + escape(location) + '</code>');
  };
  if (main) source(main === preview ? copy.code : 'main', main);
  if (preview && main !== preview) source('Preview', preview);
  if (originParts.length) chunks.push('<div class="api-origin origin-links">' + originParts.map(x => '<span>' + x + '</span>').join('') + '</div>');
  chunks.push('</div>');
  return chunks.join('');
}

export function renderModule(locale, module, catalog, context) {
  const copy = text[locale], ru = locale === 'ru';
  const langIndex = ru ? 0 : 1;
  const contracts = context.scenarios?.contracts.get(module.path);
  const cases = context.scenarios?.byModule.get(module.path) ?? [];
  const kindGroups = new Map(), callbacks = [];
  const names = new Set(module.api.map(item => item.name));
  const link = name => names.has(name) ? '#' + id(name) : undefined;
  for (const item of module.api) {
    const kind = kindOf(item);
    if (!Object.hasOwn(kinds, kind)) throw new Error('Unknown declaration kind ' + kind);
    if (!kindGroups.has(kind)) kindGroups.set(kind, []);
    kindGroups.get(kind).push(item);
    for (const variant of item.variants) {
      for (const member of membersOf(variant)) {
        if (!member.event) continue;
        const key = memberId(variantId(module, item, variant), member.name);
        callbacks.push('<a href="#' + key + '"><code>' + escape(item.name + '.' + member.name) + '</code></a>');
      }
    }
  }
  const groupsHtml = Object.entries(kinds).filter(([kind]) => kindGroups.has(kind));
  const toc = groupsHtml.map(([key, label]) => '<a href="#kind-' + key + '">' +
    escape(label[langIndex]) + ' <span>' + kindGroups.get(key).length + '</span></a>').join('');
  const body = groupsHtml.map(([kind, label]) => `
<section class="api-section" id="kind-${kind}">
<h2><a href="#kind-${kind}">${escape(label[langIndex])}</a></h2>
${kindGroups.get(kind).map(item => `
<article class="declaration" id="${id(item.name)}">
${item.variants.map((v, i) => renderVariant(locale, item, v, module, catalog, context, i, link)).join('')}
${relatedCases(locale, item, cases)}
</article>`).join('')}
</section>`).join('');
  const category = groupFor(module.path);
  const guide = href(locale, ...guideFor(module.path, category));
  const usage = ru ? 'Применение' : 'Usage';
  const symbols = cases[0]?.symbols ?? [];
  const first = symbols.map(name => module.api.find(i => i.name === name)).filter(Boolean);
  const sample = [...first, ...module.api].map(item => importExample(module, item)).find(Boolean);
  const options = groupsHtml.map(([kind, label]) => `
<div class="index-group">
<a href="#kind-${kind}">${escape(label[langIndex])}</a>
${kindGroups.get(kind).map(item => '<a data-jump href="#' + id(item.name) + '"><code>' + escape(item.name) + '</code></a>').join('')}
</div>`).join('');
  const nav = options && `<aside class="local-toc">
<details class="api-nav-tree" open>
<summary>${copy.onPage}<span class="family-count">${module.api.length}</span></summary>
<label class="local-search" hidden><input type="search" data-local data-module="${escape(module.path)}" aria-label="${copy.onPage}" placeholder="${copy.onPagePlaceholder}" spellcheck="false"></label>
<nav aria-label="${copy.declarations}">
${cases.length ? '<div class="case-group"><a href="#usage">' + usage + '</a>' + scenarioIndex(locale, cases) + '</div>' : ''}
${options}
<span class="muted" data-empty hidden>${copy.empty}</span>
</nav>
</details>
<a class="back-top" href="#content">↑ ${copy.toIndex}</a>
</aside>`;
  const intro = language(contracts?.intro, locale);
  const content = `
<div class="module-layout">${nav}<div class="api-entries sdk-cards">
<p class="breadcrumbs"><a href="${apiHref(locale)}">${copy.title}</a> <span aria-hidden="true">/</span>
<a href="${apiHref(locale)}#group-${category[0]}">${escape(category[langIndex + 1])}</a></p>
<h1><code>${escape(module.path)}</code></h1>
${intro ? '<p class="module-intro">' + inline(intro, link) + '</p>' : ''}
<div class="module-jump">
${cases.length ? '<a href="#usage">' + usage + '</a>' : ''}
<a href="#api">API</a><a class="guide-link" href="${guide}">${copy.guide}</a>
</div>
${cases.length ? '<div data-scenarios><h2 id="usage">' + usage + '</h2>' + cases.map(r => scenario(locale, r, link)).join('') + '</div>' : ''}
<div data-declarations>
<h2 id="api">API</h2>
${sample ? '<div class="import-block">' + codeBlock(sample, locale, copy.import) + '</div>' : ''}
<div class="api-links">${toc}</div>
${callbacks.length ? '<details class="callback-list"><summary>' + (ru ? 'Обработчики событий' : 'Event handlers') +
  ' · ' + callbacks.length + '</summary><div>' + callbacks.join('') + '</div></details>' : ''}
<details class="scope-info"><summary>${ru ? 'Как читать версии и платформы' : 'Understanding versions and targets'}</summary><p>${copy.targetNote} ${copy.scope} <a href="${apiHref(locale, 'compatibility')}">${copy.compatibility}</a></p></details>
${body || '<p>' + escape(copy.noMembers) + '</p>'}
</div></div></div>`;
  return shell(locale, routeOf(module), module.path, content, intro?.replaceAll('\x60', '') ?? module.path + ' · ' + copy.title);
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

function checkedPlatform(target) {
  // Android triples also contain "linux". Classify the checked target,
  // including off-platform fallbacks, rather than inferring it from a path.
  const platforms = [
    ['android', 'Android'], ['-ios', 'iOS'], ['macos', 'macOS'], ['windows', 'Windows'],
    ['linux', 'Linux'], ['wasi', 'WASI'], ['wasm', 'WebAssembly'],
  ];
  return platforms.find(([token]) => target.includes(token))?.[1] ?? target;
}

export function compatibilityList(locale, catalog, context) {
  const ru = locale === 'ru';
  const platforms = new Set();
  const groups = [];
  for (const module of catalog.modules) {
    const causes = new Map();
    for (const item of module.api) for (const v of item.variants) {
      const issue = context.data.get(v)?.readers?.preview;
      if (issue?.passed !== false) continue;
      const explanation = explainIssue(issue.ref, issue.location ?? issue.diagnostic)?.[locale];
      if (!explanation) throw new Error('Missing Preview explanation for ' + module.path + '#' + item.name);
      const platform = checkedPlatform(issue.target);
      platforms.add(platform);
      const key = item.variants.length > 1 ? variantId(module, item, v) : id(item.name);
      const url = apiHref(locale, ...routeOf(module)) + '#' + key;
      const symbol = item.name + '(' + (parameterNames(v) ?? '').replaceAll(',', ', ') + ')';
      if (!causes.has(explanation)) causes.set(explanation, []);
      causes.get(explanation).push('<li data-preview-error><a href="' + url + '"><code>' + escape(symbol) +
        '</code></a> <span class="muted" data-platform="' + escape(platform) + '">' + escape(issue.target) +
        (issue.location ? ' · ' + escape(issue.location) : '') + '</span></li>');
    }
    if (!causes.size) continue;
    const items = [...causes].map(([text, list]) =>
      '<div data-cause><p>' + inline(text) + '</p><ul class="checks-list">' + list.join('') + '</ul></div>');
    groups.push('<section data-issue-group><h3>' + moduleLink(locale, module) + '</h3>' + items.join('') + '</section>');
  }
  const options = [...platforms].sort().map(name => '<option>' + escape(name) + '</option>').join('');
  return '<form class="api-search" data-issue-filter hidden role="search">' +
    '<label for="issue-text">' + (ru ? 'Найти модуль, функцию или причину' : 'Find a module, function or cause') +
    '</label><div class="search-tools issue-tools"><input id="issue-text" type="search" autocomplete="off" placeholder="std/ui/router">' +
    '<select aria-label="' + (ru ? 'Платформа проверки' : 'Checked platform') + '"><option value="">' +
    (ru ? 'Все платформы' : 'All platforms') + '</option>' + options + '</select></div>' +
    '<p class="api-origin" role="status" data-found="' + (ru ? 'Найдено' : 'Matches') +
    '" data-empty="' + (ru ? 'Совпадений нет. Измените запрос или выберите другую платформу.' :
      'No matches. Change the search or select another platform.') + '"></p></form>' + groups.join('\n');
}

export function compatibilityPage(locale, catalog, context) {
  const { readers } = context;
  const copy = text[locale];
  const ru = locale === 'ru';
  const edition = escape(catalog.version);
  const revision = escape(catalog.revision?.slice(0, 8) ?? 'local');
  const number = value => value.toLocaleString(locale);
  const details = ru
    ? 'Установщик поставляет Preview. Сборка из исходников может показывать ту же версию в <code>teyra --version</code>. Проверьте нужный вызов командой над полным примером.'
    : 'The installer provides Preview. A build from source may print the same <code>teyra --version</code> output. To check a call locally, use the command above the expanded example.';
  const sections = ['<p class="breadcrumbs"><a href="' + apiHref(locale) + '">' + copy.title + '</a></p>',
    '<h1>' + copy.compatibility + '</h1>', '<p class="lead">' + details + '</p>'];
  if (!readers) {
    sections.push('<p>' + (ru ? 'Для этой версии справочника есть только проверка вызовов на main.' :
      'Only main call checks are available for this edition of the reference.') + '</p>');
  } else {
    const failures = readers.preview.errors.size;
    const row = (name, report) => '<dt><code>' + name + '</code></dt><dd>' + number(report.checked) +
      (ru ? ' из ' : ' of ') + number(report.total) + (ru ? ' примеров прошли проверку типов' : ' examples passed type checking') +
      '</dd>';
    sections.push('<dl class="api-types">' + row(edition, readers.preview) + row('main ' + revision, readers.main) + '</dl>');
    sections.push('<p>' + (ru
      ? 'У каждого примера свой файл с импортами. Компилятор проверяет его для цели, указанной в раскрытом примере. В подсчёт не входят точки входа нативного хоста. Для проверки драйверов, разрешений и работы с оборудованием запустите приложение на устройстве.'
      : 'Each example has its own file and imports. The compiler checks the target shown in the expanded example. Native host callbacks are excluded. Test drivers, permissions and hardware access in a running application on the device.') + '</p>');
    if (failures) {
      sections.push('<h2>' + (ru ? 'Где Preview отклоняет пример' : 'Examples rejected by Preview') + ' · ' + number(failures) + '</h2>');
      sections.push('<p>' + (ru
        ? 'Эти объявления есть в Preview. На указанных целях проверка завершается ошибкой. Те же примеры проходят проверку типов в <code>main ' + revision + '</code>. Ссылка ведёт к конкретной сигнатуре.'
        : 'Preview exports these declarations, but rejects the examples on the targets shown. The same examples pass type checking on <code>main ' + revision + '</code>. Each link opens the exact signature.') + '</p>');
      sections.push(compatibilityList(locale, catalog, context));
    }
  }

  return shell(locale, ['compatibility'], copy.compatibility, sections.join('\n'), copy.compatibility);
}

export function referenceRoutes(catalog) {
  return langs.flatMap(locale => {
    const rows = [[], ['constants'], ['compatibility'], ...catalog.modules.map(routeOf)];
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
  const context = prepare(catalog, apiHref);
  context.scenarios = readScenarios(catalog);
  const output = join(dist, assetFolder);
  await mkdir(output, { recursive: true });
  const assets = join(import.meta.dirname, 'assets');
  await copyFile(join(assets, 'cards.css'), join(output, 'cards.css'));
  await copyFile(join(assets, 'style.css'), join(output, 'style.css'));
  await copyFile(join(assets, 'cards.mjs'), join(output, 'cards.js'));
  await copyFile(join(assets, 'tasks.mjs'), join(output, 'tasks.js'));
  await writeFile(join(output, 'tasks.json'), JSON.stringify(taskIndex(context.scenarios)));
  await copyFile(join(assets, 'search.mjs'), join(output, 'search.js'));
  await copyFile(join(assets, 'reference.mjs'), join(output, 'reference.js'));
  const search = catalog.modules.map(module => [
    module.path,
    module.api.map(item => [item.name, kindOf(item), id(item.name),
      item.variants.map(v => [v.versions, v.mask, item.variants.length > 1 ? variantId(module, item, v) : '',
        ...(v.call ? [parameterNames(v)] : []),
        ...(context.data.get(v)?.readers?.preview?.passed === false ? [1] : [])])]),
  ]);
  await writeFile(join(output, 'search.json'), JSON.stringify(search));
  await Promise.all(langs.map(async locale => {
    const folder = join(dist, apiHref(locale).slice(base.pathname.length));
    // The larger language-specific index is loaded only after a textual query.
    const descriptions = catalog.modules.map(m => m.api.map(i => i.variants.map(v => [
      context.data.get(v)?.note[locale] ?? v.doc ?? '',
      v.signature?.replace(/\s+/g, ' ') ?? '',
    ])));
    await writeFile(join(output, 'descriptions-' + locale + '.json'), JSON.stringify(descriptions));
    await mkdir(join(folder, 'constants'), { recursive: true });
    await mkdir(join(folder, 'compatibility'), { recursive: true });
    await writeFile(join(folder, 'compatibility/index.html'), compatibilityPage(locale, catalog, context));
    await writeFile(join(folder, 'index.html'), createIndex(locale, catalog));
    await writeFile(join(folder, 'constants/index.html'), constantsPage(locale, catalog));
    // Batch writes to stay within file descriptor limits on development machines.
    for (let index = 0; index < catalog.modules.length; index += 32) {
      await Promise.all(catalog.modules.slice(index, index + 32).map(async module => {
        const path = join(folder, ...routeOf(module), 'index.html');
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, renderModule(locale, module, catalog, context));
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
