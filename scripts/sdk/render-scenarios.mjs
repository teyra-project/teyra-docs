import { basename, dirname, relative } from 'node:path';
import { site } from '../../landing/src/site.mjs';
import { language } from './recipes.mjs';
import { checkCommand, checkEntry, exampleCommand } from './example-commands.mjs';
import { escape, codeBlock, inline, id } from './render-calls.mjs';

const platforms = {
  macos: 'macOS', windows: 'Windows', linux: 'Linux', android: 'Android',
  ios: 'iOS', wasm: 'WebAssembly', wasi: 'WASI',
};

export function platformTags(locale, systems) {
  return systems.map(([os, name]) => '<span class="platform" data-os="' + escape(os) + '">' +
    escape(name ?? platforms[os]) + '</span>').join('');
}

export function targetTags(locale, mask, catalog) {
  if (mask === (1 << catalog.targets.length) - 1) {
    return platformTags(locale, [['all', locale === 'ru' ? 'Все цели' : 'All targets']]);
  }
  const systems = new Map();
  catalog.targets.forEach(([os, , label], index) => {
    if (!systems.has(os)) systems.set(os, []);
    systems.get(os).push({ label, on: Boolean(mask & (1 << index)) });
  });
  return platformTags(locale, [...systems].flatMap(([os, targets]) =>
    targets.every(t => t.on) ? [[os]] : targets.filter(t => t.on).map(t => [os, t.label])));
}

export function scenario(locale, record, link, moduleUrl = '', original = '') {
  const ru = locale === 'ru';
  const { file, code, companions, symbols, platforms, main, id: anchor } = record;
  const tags = (main ? '<span class="api-tag">main</span>' : '') +
    (platforms?.length ? platformTags(locale, platforms.map(os => [os])) : '');
  const root = file.split('/')[0];
  const nested = companions?.some(({name}) => relative(dirname(file), name).startsWith('..'));
  const filename = name => (nested && name.startsWith(root + '/')) ? name.slice(root.length + 1) : basename(name);
  const command = exampleCommand(file, code, filename(file));
  const usage = command ? '<code class="run-line">' + escape(command) + '</code>' :
    '<small class="run-line">' + (ru ? 'Фрагмент для проекта' : 'Project snippet') + '</small>';
  const verify = command ? '' : '<details class="standalone-check"><summary>' +
    (ru ? 'Проверить отдельно' : 'Check this file separately') + '</summary><p>' +
    (ru ? 'Для проверки типов добавьте в конец файла ' : 'To type-check this snippet, append ') +
    '<code>' + escape(checkEntry) + '</code>' + (ru ? ' и выполните ' : ' to the file and run ') +
    '<code>' + escape(checkCommand(file, filename(file))) + '</code>.</p></details>';
  const downloads = [...new Set([...code.matchAll(/["'](examples\/assets\/(?:one-second\.mp4|two-page-rgb\.pdf))["']/g)].map(m => m[1]))];
  const assets = downloads.map(asset => '<p class="asset-link">' + (ru ? 'Сохраните ' : 'Save ') +
    '<a href="' + escape(new URL(asset, site.url).pathname) + '" download>' + escape(basename(asset)) +
    '</a>' + (ru ? ' по пути ' : ' at ') + '<code>' + escape(asset) + '</code>.</p>').join('');
  const layout = nested ? '<p>' + (ru ? 'Сохраните файлы по указанным путям относительно одной папки.' :
    'Save the files under the paths shown, relative to a single folder.') + '</p>' : '';
  const related = symbols.map(s => '<a href="' + escape(moduleUrl) + '#' + id(s) + '"><code>' + escape(s) + '</code></a>').join('');
  const shared = original ? '<p class="api-origin">' +
    (ru ? 'В примере те же объявления доступны через ' : 'This example uses the same declarations through ') +
    '<a href="' + escape(original) + '"><code>' + escape(record.module) + '</code></a>.</p>' : '';
  const extra = companions?.map(({ name, code: other }) =>
    '<details class="companion"><summary>' + (ru ? 'Связанный файл' : 'Required file') + ' · ' + escape(filename(name)) + '</summary>' +
    codeBlock(other, locale, filename(name), '', undefined, { file: basename(name) }) + '</details>').join('') ?? '';
  return `<section id="${escape(anchor)}" class="scenario">
    <div class="scenario-heading"><h3><a href="#${escape(anchor)}">${inline(language(record.question, locale))}</a></h3>${tags && '<div class="api-tags">' + tags + '</div>'}</div>
    <p>${inline(language(record.answer, locale), link)}</p>
    ${shared}${assets}${layout}
    ${codeBlock(code, locale, filename(file), '', undefined, { fold: true, file: basename(file) })}
    ${extra}
    <div class="outcome"><span>${ru ? 'Что получится' : 'What to expect'}</span>${usage}</div>
    <p>${inline(language(record.expect, locale), link)}</p>
    ${verify}<div class="scenario-links">${related}</div>
  </section>`;
}

export function scenarioIndex(locale, records) {
  return records.map(r => '<a href="#' + escape(r.id) + '">' +
    inline(language(r.question, locale)) + '</a>').join('');
}

export function relatedCases(locale, item, records) {
  const links = records.filter(r => r.symbols.includes(item.name));
  if (!links.length) return '';
  return '<div class="related"><span>' + (locale === 'ru' ? 'В примерах' : 'Used in') + '</span>' +
    links.map(r => '<a href="#' + escape(r.id) + '">' + inline(language(r.question, locale)) + '</a>').join('') + '</div>';
}
