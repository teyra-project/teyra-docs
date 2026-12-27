import { basename } from 'node:path';
import { language } from './recipes.mjs';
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

export function scenario(locale, record, link) {
  const ru = locale === 'ru';
  const { file, code, companions, symbols, platforms, main, id: anchor } = record;
  const tags = (main ? '<span class="api-tag">main</span>' : '') +
    (platforms?.length ? platformTags(locale, platforms.map(os => [os])) : '');
  const command = file.endsWith('-test.te') || /^\s*test\s+"/m.test(code) ? 'test' :
    /^(?:export )?(?:async )?fn main\(/m.test(code) ? 'run' : '';
  const usage = command && !record.noCommand ? '<code class="run-line">teyra ' + command + ' ' + escape(basename(file)) + '</code>' : '';
  const related = symbols.map(s => '<a href="#' + id(s) + '"><code>' + escape(s) + '</code></a>').join('');
  const extra = companions?.map(({ name, code: other }) =>
    '<details class="companion"><summary>' + (ru ? 'Связанный файл' : 'Required file') + ' · ' + escape(name) + '</summary>' +
    codeBlock(other, locale, name, '', undefined, { file: basename(name) }) + '</details>').join('') ?? '';
  return `<section id="${escape(anchor)}" class="scenario">
    <div class="scenario-heading"><h3><a href="#${escape(anchor)}">${inline(language(record.question, locale))}</a></h3>${tags && '<div class="api-tags">' + tags + '</div>'}</div>
    <p>${inline(language(record.answer, locale), link)}</p>
    ${codeBlock(code, locale, basename(file), '', undefined, { fold: true, file: basename(file) })}
    ${extra}
    <div class="outcome"><span>${ru ? 'Что получится' : 'What to expect'}</span>${usage}</div>
    <p>${inline(language(record.expect, locale), link)}</p>
    <div class="scenario-links">${related}</div>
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
