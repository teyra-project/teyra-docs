import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { site } from '../../landing/src/site.mjs';
import { find } from './assets/search.mjs';
import { importFor } from './call-examples.mjs';
import { readerCommand, readerProgram } from './reader-report.mjs';
import { id, prepare, previewWarning, sourceLocation, typedSample } from './render-calls.mjs';
import { apiHref, parameterNames, readCatalog, variantId } from './site-api.mjs';

const editions = { main: 2, preview: 1 };
const labels = {
  ru: {
    intro: 'Локальный поиск по SDK Teyra. Укажите имя, модуль, текст или модуль#имя.',
    defaults: 'По умолчанию обе версии, русский язык и до 5 результатов.',
    exits: 'Код 0 означает успех, 1 — нет совпадений, 2 — ошибка аргументов или каталога.',
    none: 'Совпадений нет.', count: 'Показано', of: 'из', example: 'Проверка типов',
    test: 'Из тестов SDK', callback: 'Вызывает нативный хост', alternative: 'См. также',
    invalid: 'Проверьте параметры', local: 'локальная сборка',
  },
  en: {
    intro: 'Search the local Teyra SDK by name, module, text or module#name.',
    defaults: 'Defaults to both versions, Russian and up to 5 results.',
    exits: 'Returns 0 for matches, 1 for no matches and 2 for argument or catalog errors.',
    none: 'No matches.', count: 'Showing', of: 'of', example: 'Type check',
    test: 'From SDK tests', callback: 'Called by the native host', alternative: 'See also',
    invalid: 'Check the arguments', local: 'local build',
  },
};

function help(lang) {
  const text = labels[lang];
  return [
    text.intro,
    'node scripts/sdk/lookup.mjs <query> [--version main|preview] [--lang ru|en] [--limit N] [--json] [--help]',
    "node scripts/sdk/lookup.mjs 'std/ui/kit/controls#NumberInput.stepUp' --version main",
    "node scripts/sdk/lookup.mjs 'split' --lang en --limit 3 --json",
    text.defaults, text.exits,
  ].join('\n');
}

function options(args) {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true, options: {
      version: { type: 'string' }, lang: { type: 'string', default: 'ru' },
      limit: { type: 'string', default: '5' }, json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const query = positionals.join(' ').trim();
  const { lang, limit, version } = values;
  if (!Object.hasOwn(labels, lang) || (version !== undefined && !Object.hasOwn(editions, version)) ||
      !/^[1-9]\d*$/.test(limit) || !Number.isSafeInteger(Number(limit)) || (!query && !values.help)) {
    const locale = lang === 'en' ? 'en' : 'ru';
    throw new Error(labels[locale].invalid + '.\n' + help(locale));
  }
  return { ...values, query, limit: Number(limit) };
}

function source(ref, file, line) {
  return sourceLocation(file, line) ? { ref, file, line } : { ref, file: null, line: null };
}

function describe(catalog, { module, item, variant: v, data, anchor, description }, { version, lang }) {
  const sources = {};
  for (const [edition, bit] of Object.entries(editions)) {
    if (!(v.versions & bit) || (version && edition !== version)) continue;
    sources[edition] = edition === 'preview'
      ? source(catalog.version, v.previewSource ?? v.source, v.previewLine ?? v.line)
      : source(catalog.revision, v.source, v.line);
  }
  const url = new URL(apiHref(lang, ...module.path.split('/')), site.url);
  url.hash = anchor;
  const callback = Boolean(v.call?.native);
  const imported = callback || ['field', 'variant', 'unavailable'].includes(v.kind) ||
    (v.kind === 'intrinsic' && !v.signature) ? null : importFor(module, item, v) || null;
  // Call traces always belong to the pinned main revision, even for a shared signature.
  const sample = sources.main && data?.sample;
  const exampleChecks = {};
  for (const key of Object.keys(sources)) {
    if (data?.readers?.[key]) exampleChecks[key] = data.readers[key];
  }
  const failedPreview = exampleChecks.preview?.passed === false;
  const omit = failedPreview && !sources.main;
  const preferred = exampleChecks.main ?? exampleChecks.preview;
  const example = data?.checked && !callback && !omit ? typedSample(data.probe) : null;
  return {
    module: module.path, name: item.name, kind: v.kind, signature: v.signature, description,
    versions: Object.keys(sources), sources, url: url.href,
    targets: catalog.targets.filter((_, index) => v.mask & (1 << index)).map(t => t[2]),
    import: imported, call: omit ? null : data?.plan.code ?? null, nativeCallback: callback,
    example: example ? readerProgram(example) : null,
    checkCommand: example ? readerCommand(data.probe.target) : null,
    exampleChecks, warning: failedPreview ? previewWarning(lang, exampleChecks.preview) : null,
    checkedTarget: data?.checked && !omit ? preferred?.target ?? data.probe.target : null,
    checkedRef: data?.checked && !omit ? preferred?.ref ?? catalog.revision : null,
    test: sample ? { ...sample, ...source(catalog.revision, sample.file, sample.line) } : null,
    replacement: v.replacement?.join('#') ?? null,
  };
}

// The browser resolves empty calls inside each overload group. Preserve that
// preference when each overload has its own row in the terminal.
function acceptsEmpty(variant) {
  const names = parameterNames(variant);
  return names === '' || Boolean(names?.split(',').every(name => name.endsWith('?')));
}

export function lookup(catalog, context, options) {
  const { query, lang, limit, version } = options;
  const qualified = query.match(/^([^#\s]+)#(.+)$/);
  const path = (qualified?.[1] ?? query).toLowerCase();
  const scoped = Boolean(qualified) || catalog.modules.some(m => m.path.toLowerCase() === path);
  // A known module can contain a dot, e.g. std/tcp_server.linux. Keep
  // the path out of the member parser when listing that module's exports.
  const needle = qualified?.[2].replace(/^item-/, '') ?? (scoped ? '' : query);
  const name = needle.replace(/\(.*\)$/u, '').trim();
  const emptyCall = /\(\s*\)$/.test(needle);
  const symbols = [], details = [], records = new Map();
  for (const module of catalog.modules) {
    if (scoped && module.path.toLowerCase() !== path) continue;
    const names = [], info = [];
    // A module can export both a type (ByteParts) and a function (byteParts).
    const exact = qualified && module.api.find(item => item.name === name);
    for (const item of module.api) {
      if (qualified && (exact ? item !== exact : item.name.toLowerCase() !== name.toLowerCase())) continue;
      // The browser picks one overload per symbol. Give each its own row so the
      // same search ranking and version filters can surface every signature.
      const variants = emptyCall && item.variants.length > 1
        ? item.variants.toSorted((a, b) => Number(acceptsEmpty(b)) - Number(acceptsEmpty(a)))
        : item.variants;
      for (const variant of variants) {
        if (version && !(variant.versions & editions[version])) continue;
        const anchor = item.variants.length > 1 ? variantId(module, item, variant) : id(item.name);
        const data = context.data.get(variant);
        const description = data?.note[lang] ?? variant.doc ?? '';
        records.set(module.path + '#' + anchor, { module, item, variant, data, anchor, description });
        names.push([item.name, variant.kind, anchor, [[variant.versions, variant.mask, anchor, parameterNames(variant)]]]);
        info.push([[description, variant.signature?.replace(/\s+/g, ' ') ?? '']]);
      }
    }
    symbols.push([module.path, names]);
    details.push(info);
  }
  const hits = find(symbols, details, { query: needle, version: editions[version] })
    .filter(([, symbol]) => symbol !== null);
  if (!scoped && (name === needle || emptyCall)) {
    hits.sort((a, b) => Number(b[1] === name) - Number(a[1] === name));
  }
  const results = hits.slice(0, limit).map(([path, , anchor]) =>
    describe(catalog, records.get(path + '#' + anchor), options));
  return { query, lang, version: version ?? 'all', limit, total: hits.length, results };
}

function human({ results, total, lang }) {
  const t = labels[lang];
  if (!total) return t.none;
  const blocks = results.map(row => {
    const lines = [row.module + '#' + row.name, row.signature, row.description];
    for (const [name, source] of Object.entries(row.sources)) {
      const ref = name === 'main' ? source.ref?.slice(0, 12) ?? t.local : source.ref;
      const path = source.file ? '  ' + source.file + ':' + source.line : '';
      lines.push(name + ' ' + ref + path);
    }
    if (row.replacement) lines.push(t.alternative + '  ' + row.replacement);
    if (row.nativeCallback) lines.push(t.callback);
    if (row.warning) lines.push(row.warning);
    if (Object.keys(row.exampleChecks).length) {
      for (const [edition, check] of Object.entries(row.exampleChecks)) {
        if (!check.passed) continue;
        const ref = edition === 'preview' ? check.ref : check.ref.slice(0, 12);
        lines.push(t.example + '  ' + edition + ' ' + ref + '  ' + check.target);
      }
    } else if (row.checkedTarget) {
      const ref = row.checkedRef?.slice(0, 12) ?? t.local;
      lines.push(t.example + '  main ' + ref + '  ' + row.checkedTarget);
    }
    if (row.example) lines.push(row.example, row.checkCommand);
    else lines.push(row.import, row.call);
    if (row.test) lines.push(t.test + '  main  ' + row.test.file + ':' + row.test.line, row.test.code);
    lines.push(row.url);
    return lines.filter(Boolean).join('\n');
  });
  if (total > results.length) blocks.push(t.count + ' ' + results.length + ' ' + t.of + ' ' + total + '  (--limit N)');
  return blocks.join('\n\n');
}

async function loadReference() {
  const catalog = await readCatalog();
  return { catalog, context: prepare(catalog, apiHref) };
}

export async function run(args, { load = loadReference, out = console.log, error = console.error } = {}) {
  try {
    const opts = options(args);
    if (opts.help) {
      out(help(opts.lang));
      return 0;
    }
    const { catalog, context } = await load();
    const report = lookup(catalog, context, opts);
    out(opts.json ? JSON.stringify(report) : human(report));
    return report.total ? 0 : 1;
  } catch (cause) {
    error(cause.message);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await run(process.argv.slice(2));
