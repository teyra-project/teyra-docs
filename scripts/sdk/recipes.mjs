import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groupFor, guideFor } from './groups.mjs';
import { mainOnlyModules } from './preview-issues.mjs';
import { isFunction, parameterNames } from './call-examples.mjs';
import { sdk } from '../../docs/.vitepress/sections.mjs';

const defaultRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const guides = new Set(sdk.flatMap(([section, , , pages]) => pages.map(([slug]) => section + '/' + slug)));
export const language = (pair, locale) => pair?.[locale === 'ru' ? 0 : 1];
const object = v => v && typeof v === 'object' && !Array.isArray(v);
const allowed = (record, keys) => object(record) && Object.keys(record).every(k => keys.includes(k));
const unique = values => Array.isArray(values) && values.length && new Set(values).size === values.length;

function requireValue(test, path, message) {
  if (!test) throw new Error(path + ' — ' + message);
}

function translated(pair, path) {
  requireValue(Array.isArray(pair) && pair.length === 2 &&
    pair.every(s => typeof s === 'string' && s.trim() && !s.includes('\n') && s.split('`').length % 2 === 1),
  path, 'expected one RU/EN pair with balanced inline code');
}

function* records(root, folder) {
  const base = join(root, 'data', folder);
  for (const file of readdirSync(base).filter(f => f.endsWith('.json')).sort()) {
    const path = join(folder, file);
    const data = JSON.parse(readFileSync(join(base, file), 'utf8'));
    requireValue(folder === 'recipes' ? Array.isArray(data) : object(data), path, 'invalid data');
    yield [path, data];
  }
}

export function sourceFor(root, file) {
  requireValue(typeof file === 'string' && /^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.te$/.test(file), String(file), 'expected a relative .te file');
  let path = root;
  for (const part of ['examples', ...file.split('/')]) {
    path = join(path, part);
    requireValue(!lstatSync(path).isSymbolicLink(), file, 'links outside the example tree are not supported');
  }
  const code = readFileSync(path, 'utf8').trimEnd().replace(/\r\n/g, '\n');
  requireValue(code.trim() && !code.includes('\0'), file, 'empty or invalid source');
  return code;
}

export function companionFiles(root, file, code) {
  const seen = new Set([file]), files = [];
  function visit(source, content) {
    for (const [, path] of content.matchAll(/\bfrom\s+["']((?:\.\.?\/)[\w./-]+)["']/g)) {
      if (/\.\w+$/.test(path) && !path.endsWith('.te')) continue;
      const name = join(dirname(source), path.endsWith('.te') ? path : path + '.te');
      if (seen.has(name)) continue;
      seen.add(name);
      const text = sourceFor(root, name);
      files.push({ name, code: text });
      visit(name, text);
    }
  }
  visit(file, code);
  return files;
}

export function recipeId(file) {
  return 'use-' + file.replace(/\.te$/, '').replace(/^(?:main\/)?recipe-/, '').replaceAll('/', '-');
}

export function callSelector(item, variant) {
  return item.name + '(' + parameterNames(variant) + ')';
}

function validateContract(m, entry, path) {
  requireValue(allowed(entry, ['intro', 'calls', 'types', 'platforms']), path, 'unexpected property');
  if (entry.intro) translated(entry.intro, path);
  const selectors = new Map();
  for (const item of m.api) for (const v of item.variants.filter(isFunction)) {
    for (const name of [item.name, callSelector(item, v)]) {
      if (!selectors.has(name)) selectors.set(name, []);
      selectors.get(name).push(v);
    }
  }
  for (const [selector, detail] of Object.entries(entry.calls ?? {})) {
    const variants = selectors.get(selector);
    const key = path + ' ' + selector;
    requireValue(variants && allowed(detail, ['returns', 'errors', 'params', 'purpose']), key, 'unknown call or property');
    for (const field of ['returns', 'errors', 'purpose']) if (field in detail) translated(detail[field], key + '.' + field);
    for (const [name, text] of Object.entries(detail.params ?? {})) {
      requireValue(name !== 'self' && variants.some(v => v.call.params.some(p => p.name === name)), key, 'unknown parameter ' + name);
      translated(text, key + '.' + name);
    }
  }
  for (const [name, detail] of Object.entries(entry.types ?? {})) {
    const item = m.api.find(i => i.name === name);
    const key = path + ' ' + name;
    requireValue(item && item.variants.some(v => !isFunction(v)) && allowed(detail, ['description', 'members']), key, 'unknown type or property');
    if (detail.description) translated(detail.description, key);
    for (const [member, text] of Object.entries(detail.members ?? {})) {
      requireValue(/^\w+$/.test(member) && item.variants.some(v => new RegExp('\\b' + member + '\\b').test(v.signature)), key, 'unknown member ' + member);
      translated(text, key + '.' + member);
    }
  }
}

// The same program may use several SDK libraries. Keep one source and record
// each explicit import so every library can link back to the complete workflow.
export function scenarioImports(record) {
  const result = new Map();
  for (const {code} of [record, ...(record.companions ?? [])]) {
    for (const [, list, path] of code.matchAll(/^\s*import\s+\{([^}]+)\}\s+from\s+["']((?:std|native)\/[\w./-]+)["']/gm)) {
      const names = result.get(path) ?? new Set();
      for (const specifier of list.split(',')) {
        const name = specifier.trim().split(/\s+as\s+/)[0];
        if (/^\w+$/.test(name)) names.add(name);
      }
      result.set(path, names);
    }
  }
  return result;
}

// A facade and the module that implements it can export the same declaration.
// Names alone are not unique (many modules declare "open" or "Response").
// Match the compiler's defining source, location and signature, then require
// overlapping targets. A Preview-only item can have a different implementation.
function origin(name, variant) {
  const { source, line, kind, signature, versions } = variant;
  if (!(versions & 2) || !source || !line || !signature) return;
  return [source, line, kind, name, signature].join('\0');
}

function contractOf(entry, item, variant) {
  if (!entry) return;
  if (!isFunction(variant)) return entry.types?.[item.name];
  const base = entry.calls?.[item.name];
  const overload = entry.calls?.[callSelector(item, variant)];
  if (base && overload) return { ...base, ...overload, params: { ...base.params, ...overload.params } };
  return overload ?? base;
}

function indexOrigins(modules, contracts, byModule, targets) {
  const index = new Map();
  for (const path of new Set([...contracts.keys(), ...byModule.keys()])) {
    const records = byModule.get(path) ?? [];
    for (const item of modules.get(path).api) {
      const cases = records.filter(r => r.symbols.includes(item.name));
      for (const v of item.variants) {
        const key = origin(item.name, v);
        if (!key) continue;
        const details = contractOf(contracts.get(path), item, v);
        if (!cases.length && !details) continue;
        if (!index.has(key)) index.set(key, { cases: [], contracts: [] });
        const data = index.get(key);
        if (details) data.contracts.push({ path, mask: v.mask, details });
        for (const record of cases) {
          const mask = record.platforms
            ? targets.reduce((mask, [os], i) => record.platforms.includes(os) ? mask | (1 << i) : mask, 0)
            : v.mask;
          if (mask & v.mask) data.cases.push({ record, mask: mask & v.mask });
        }
      }
    }
  }
  return index;
}

export function memberContract(scenarios, module, item, variant) {
  const local = contractOf(scenarios?.contracts?.get(module.path), item, variant);
  if (local) return local;
  const matches = scenarios?.origins?.get(origin(item.name, variant))?.contracts.filter(c => c.mask & variant.mask);
  return (matches?.find(c => c.path === variant.definingModule) ?? matches?.[0])?.details;
}

export function readScenarios(catalog, root = defaultRoot) {
  const modules = new Map(catalog.modules.map(m => [m.path, m]));
  const mainOnly = mainOnlyModules(catalog);
  const contracts = new Map(), byModule = new Map(), byGuide = new Map(), byImport = new Map(), all = [];
  for (const [file, data] of records(root, 'contracts')) for (const [path, entry] of Object.entries(data)) {
    const m = modules.get(path);
    requireValue(m && !contracts.has(path), file, 'missing or repeated module ' + path);
    validateContract(m, entry, file + ' ' + path);
    contracts.set(path, entry);
  }

  const add = (map, key, record) => {
    if (!map.has(key)) map.set(key, []);
    const entries = map.get(key);
    requireValue(!entries.some(r => r.id === record.id), key, 'duplicate case ' + record.file);
    entries.push(record);
  };
  for (const [file, data] of records(root, 'recipes')) for (const [i, record] of data.entries()) {
    const path = file + ' row ' + (i + 1);
    requireValue(allowed(record, ['module', 'symbols', 'question', 'answer', 'expect', 'guide', 'file', 'platforms']), path, 'unexpected property');
    const m = modules.get(record.module);
    requireValue(m, path, 'unknown module ' + record.module);
    const route = guideFor(m.path, groupFor(m.path)).join('/');
    const guide = record.guide ?? (route.startsWith('sdk/') ? route.slice(4) : undefined);
    if (guide) requireValue(guides.has(guide), path, 'unknown guide ' + guide);
    requireValue(unique(record.symbols), path, 'missing or duplicate symbol');
    for (const name of record.symbols) requireValue(m.api.some(i => i.name === name), path, 'unknown symbol ' + name);
    for (const key of ['question', 'answer', 'expect']) translated(record[key], path + '.' + key);
    if (record.platforms) requireValue(unique(record.platforms) && record.platforms.every(os =>
      catalog.targets.some(target => target[0] === os)), path, 'invalid platform');
    const code = sourceFor(root, record.file);
    const example = { ...record, code, guide, companions: companionFiles(root, record.file, code), id: recipeId(record.file), main: record.file.startsWith('main/') };
    add(byModule, record.module, example);
    if (guide) add(byGuide, guide, example);
    example.imports = scenarioImports(example);
    example.requiresMain = [...example.imports.keys()].filter(path => mainOnly.has(path));
    if (example.requiresMain.length) example.main = true;
    for (const key of example.imports.keys()) {
      if (!byImport.has(key)) byImport.set(key, []);
      byImport.get(key).push(example);
    }
    all.push(example);
  }
  const origins = indexOrigins(modules, contracts, byModule, catalog.targets);
  return { contracts, byModule, byGuide, byImport, all, origins };
}

export function taskIndex(scenarios, catalog) {
  // A qualified query is about an actual SDK path. Include explicit secondary
  // imports, syntax imported from a companion file, and proven re-exports.
  // The task still links to its original page and only appears once.
  const tasks = new Map();
  for (const { module, question, symbols, guide, id, main, platforms, imports } of scenarios.all) {
    const via = [...imports].filter(([path]) => path !== module).map(([path, names]) => [path, [...names]]);
    tasks.set(module + '#' + id, { module, question, symbols, guide, id, main, platforms, via });
  }
  for (const m of catalog.modules) {
    const { primary, related } = moduleCases(scenarios, m);
    for (const task of [...primary, ...related]) if (task.shared) {
      tasks.get(task.module + '#' + task.id).via.push([m.path, task.symbols]);
    }
  }
  return [...tasks.values()];
}

// Keep the original task on its primary page. Pages for additional imports
// can point to it without maintaining several diverging copies of a program.
export function moduleCases(scenarios, module) {
  const direct = scenarios?.byModule.get(module.path) ?? [];
  const names = new Set(module.api.map(i => i.name));
  const ids = new Set(direct.map(r => r.id));
  const linked = [];
  for (const record of scenarios?.byImport?.get(module.path) ?? []) {
    if (record.module === module.path || ids.has(record.id)) continue;
    const symbols = [...record.imports.get(module.path)].filter(name => names.has(name));
    if (!symbols.length) continue;
    linked.push({ ...record, symbols });
    ids.add(record.id);
  }
  const reexports = new Map();
  if (scenarios?.origins) for (const item of module.api) for (const v of item.variants) {
    const data = scenarios.origins.get(origin(item.name, v));
    for (const { record, mask } of data?.cases ?? []) {
      if (!(v.mask & mask) || ids.has(record.id)) continue;
      if (!reexports.has(record)) reexports.set(record, new Set());
      reexports.get(record).add(item.name);
    }
  }
  for (const [record, symbols] of reexports) {
    linked.push({ ...record, symbols: [...symbols], shared: true });
  }
  // Prefer examples that use more than a single incidental import and run
  // on both compilers. The original page keeps its authored reading order.
  linked.sort((a, b) => Number(!!a.shared) - Number(!!b.shared) || Number(a.main) - Number(b.main) || b.symbols.length - a.symbols.length ||
    a.imports.size - b.imports.size || a.code.length - b.code.length);
  const primary = direct.length ? direct : linked.slice(0, 1);
  return { primary, related: linked.slice(direct.length ? 0 : 1) };
}
