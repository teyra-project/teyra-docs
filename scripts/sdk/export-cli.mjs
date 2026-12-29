// Export the pinned SDK used by the book into the self-hosted compiler.
// The public CLI reads only its own immutable data. No JS runtime, local
// documentation checkout, network service or index build is needed by readers.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { hints, omit } from './assets/tasks.mjs';
import { tasksByRef } from './search-tasks.mjs';
import { site } from '../../landing/src/site.mjs';
import { signatureShape } from './catalog.mjs';
import { checkCommand, checkEntry, exampleCommand } from './example-commands.mjs';
import { describe } from './lookup.mjs';
import { memberContract, moduleCases, readScenarios } from './recipes.mjs';
import { syntaxIntros } from './render-syntax.mjs';
import { libraries, libraryDescriptions } from './libraries.mjs';
import { syntaxFor } from './syntax-index.mjs';
import { id, prepare } from './render-calls.mjs';
import { apiHref, readCatalog, variantId } from './site-api.mjs';

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const main = v => (v.versions & 2) !== 0;
const maskOf = rows => rows.reduce((mask, row) => mask | row.mask, 0);

// Same literal/copy format as compiler/standard/packed_source.te. The 38 KiB
// input bound keeps even incompressible, base64-encoded pages below a Teyra
// string literal's limit. Small independent pages keep lookups random access.
const budget = 38 * 1024;
export function packPage(bytes) {
  if (!bytes.length || bytes.length > budget) throw new Error('invalid SDK page size');
  const output = [], last = new Map();
  function literals(from, to) {
    for (; from < to; from += 128) {
      const end = Math.min(from + 128, to);
      output.push(end - from - 1, ...bytes.subarray(from, end));
    }
  }
  let start = 0, next = 0;
  for (let i = 0; i + 4 <= bytes.length; i++) {
    const key = bytes.readUInt32LE(i);
    const previous = last.get(key);
    last.set(key, i);
    if (i < next || previous === undefined) continue;
    let length = 4;
    while (length < 131 && i + length < bytes.length && bytes[previous + length] === bytes[i + length]) length++;
    const distance = i - previous;
    literals(start, i);
    output.push(128 + length - 4, distance & 255, distance >>> 8);
    start = next = i + length;
  }
  literals(start, bytes.length);
  return Buffer.from(output).toString('base64');
}

function pages() {
  const encoded = [], sizes = [];
  let lines = [], size = 0;
  function flush() {
    if (!size) return;
    const bytes = Buffer.from(lines.join('\n'));
    encoded.push(packPage(bytes));
    sizes.push(bytes.length);
    lines = [];
    size = 0;
  }
  function add(record) {
    const line = JSON.stringify(record);
    const length = Buffer.byteLength(line);
    if (length > budget) throw new Error('SDK record exceeds page budget: ' + line.slice(0, 100));
    if (size + length + 1 > budget || lines.length === 256) flush();
    size += length + (size ? 1 : 0);
    lines.push(line);
    return encoded.length * 256 + lines.length - 1;
  }
  return { add, flush, encoded, sizes };
}

function sdkManifest(root, revision) {
  const path = join(root, 'std/.teyra-standard-bundle.json');
  if (!existsSync(path)) throw new Error('Run tools/generate_std_bundle.te in the compiler checkout first');
  const bytes = readFileSync(path);
  const manifest = JSON.parse(bytes);
  if (manifest.kind !== 'teyra-standard-bundle' || manifest.version !== 1 || !manifest.modules.length) {
    throw new Error('invalid SDK manifest');
  }
  // Comparing just COMPILER_VERSION cannot distinguish two different SDK
  // snapshots between releases. Confirm both tracked inputs and local files.
  execFileSync('git', ['diff', '--quiet', revision, '--', 'std', 'native', 'compiler/standard/sources.te', 'compiler/standard/catalog_data.te', 'compiler/syntax/stock.te', 'extensions/syntax', 'tools/standard_exports.json'], { cwd: root });
  for (const { source, sha256 } of manifest.modules) {
    if (!/^(?:[\w.-]+\/)*[\w.-]+\.te$/.test(source) || source.split('/').includes('..') ||
        sha(readFileSync(join(root, 'std', source))) !== sha256) {
      throw new Error('outdated SDK manifest entry: ' + source);
    }
  }
  return sha(bytes);
}

const words = text => text.toLowerCase().replaceAll('ё', 'е').match(/[\p{L}\p{N}]+/gu) ?? [];
const uniqueWords = parts => [...new Set(parts.flatMap(words))].join(' ');
const translated = pair => pair?.[0] && pair?.[1] ? pair : undefined;

function texts(details, key) {
  if (!details?.[key]) return undefined;
  const entries = Object.entries(details[key]);
  return [0, 1].map(locale => Object.fromEntries(entries.map(([name, value]) => [name, value[locale]])));
}

// Preserve source locations, nullable/borrowed types, overloads and any
// hand-written contracts. Do not manufacture calls to native callbacks.
function variantRecord(catalog, context, scenarios, module, item, variant) {
  const data = context.data.get(variant);
  const anchor = item.variants.length > 1 ? variantId(module, item, variant) : id(item.name);
  const row = describe(catalog, { module, item, variant, data, anchor }, { version: 'main', lang: 'en' });
  const details = memberContract(scenarios, module, item, variant);
  const description = translated(details?.purpose ?? details?.description)
    ?? (data?.note ? [data.note.ru, data.note.en] : variant.doc ? [variant.doc, variant.doc] : undefined);
  const { file, line } = row.sources.main;
  const checked = row.exampleChecks.main;
  const sample = row.example && checked?.passed && checked.ref === catalog.revision
    ? { code: row.example, checkedTarget: checked.target, command: row.checkCommand } : undefined;
  return {
    name: item.name, kind: row.kind, signature: row.signature, import: row.import, anchor,
    description, returns: translated(details?.returns), errors: translated(details?.errors),
    params: texts(details, 'params'), members: texts(details, 'members'),
    source: file ? { file, line } : undefined,
    call: row.call || undefined, nativeCallback: row.nativeCallback || undefined,
    replacement: row.replacement || undefined, sample,
  };
}

export function validateTasks(tasks, allowed) {
  for (const [ref, words] of Object.entries(tasks)) {
    const [path, name, extra] = ref.split('#');
    if (!allowed.get(path)?.get(name) || extra !== undefined || !words.trim()) {
      throw new Error('Invalid SDK search reference ' + ref);
    }
  }
}

function descriptionTerms(info) {
  const terms = info.description ?? [];
  return uniqueWords(terms).split(' ').filter(term => term.length >= 3 && !omit.has(term)).join(' ');
}

// One logical entry per variant, including declarations without an example.
// The line-oriented index has no source code. The original case matters when
// a module exports both a constructor and a type (byteParts vs ByteParts).
function entry(name, mask, address, sample, extra = [], related = [], task = '') {
  if (/[|\t\n]/.test(name) || !mask) throw new Error('invalid SDK entry: ' + name);
  return [name, mask, address, Number(Boolean(sample)), name.toLowerCase(), uniqueWords(extra), uniqueWords(related), uniqueWords([task])].join('\t');
}

function syntaxEntries(catalog) {
  const packages = Object.entries(syntaxFor(catalog));
  const definitions = new Map(packages.map(([, spec]) => [spec.name, spec]));
  return packages.map(([path, declaration]) => ({
    path, kind: 'syntax', api: [declaration.name, ...declaration.exports].map(name => ({
      name, variants: [{ versions: 2, mask: (1 << catalog.targets.length) - 1, syntax: definitions.get(name) }],
    })),
  }));
}

function syntaxRecord(path, name, syntax) {
  return {
    name, kind: 'syntax', import: 'import { ' + name + ' } from "' + path + '";',
    description: syntaxIntros[name], syntax, anchor: 'api',
    source: { file: 'extensions/syntax/' + name + '.tsp', line: 1 },
  };
}

function scenarioRecord(record) {
  const { question, answer, expect, file, code, companions } = record;
  const command = exampleCommand(file, code, file);
  const assets = [...new Set([record, ...companions].flatMap(source =>
    [...source.code.matchAll(/["'](examples\/assets\/(?:one-second\.mp4|two-page-rgb\.pdf))["']/g)].map(m => m[1])))];
  return {
    kind: command ? 'scenario' : 'snippet', question, answer, expect, file, code, companions,
    exampleModule: record.module, command: command || checkCommand(file, file),
    appendForCheck: command ? undefined : checkEntry,
    assets: assets.length ? assets.map(name => ({ name, url: new URL(name, site.url).href })) : undefined,
  };
}

// The pinned snapshot predates the mixed local/re-export resolver. Recover
// an omitted branch only when its actual @cfg export, target declaration
// and full signature agree. Future snapshots already contain those branches.
function bridgeTargets(root, modules, targets) {
  const byPath = new Map(modules.map(m => [m.path, m]));
  const cache = new Map();
  const result = new Map();
  for (const m of modules) for (const item of m.api) for (const v of item.variants.filter(main)) {
    if (!v.source?.startsWith('std/') || v.mask === (1 << targets.length) - 1 || !v.signature) continue;
    const missing = ~maskOf(item.variants.filter(main));
    if (!(missing & ((1 << targets.length) - 1)) ||
        !targets.some(([os]) => byPath.has(v.definingModule + '.' + os))) continue;
    if (!cache.has(v.source)) {
      const src = readFileSync(join(root, v.source), 'utf8');
      const branches = src.matchAll(/@cfg\(os\s*==\s*"(\w+)"\)\s*\{\s*export\s*\{([\s\w,]+)\}\s*from\s*"(std\/[\w./-]+)";\s*\}/g);
      cache.set(v.source, [...branches]);
    }
    for (const [, os, names, from] of cache.get(v.source)) {
      if (!names.split(',').map(s => s.trim()).includes(item.name)) continue;
      const platform = targets.reduce((mask, [key], i) => os === key ? mask | (1 << i) : mask, 0);
      if (!(missing & platform)) continue;
      const candidates = byPath.get(from)?.api.find(i => i.name === item.name)?.variants ?? [];
      const exact = candidates.find(other => main(other) && other.kind === v.kind && (other.mask & platform) &&
        signatureShape(other.signature) === signatureShape(v.signature));
      if (!exact) throw new Error('Unresolved target-specific SDK export ' + from + '#' + item.name);
      if (!result.has(v)) result.set(v, []);
      result.get(v).push({ os, file: exact.source, line: exact.line, mask: platform & exact.mask & missing });
    }
  }
  return result;
}

// Type names rarely occur in examples that use inference. Index the owner of
// a method and the declared return type of a factory, retaining the real
// callable as the example reference. A spelling similarity proves nothing.
export function typeExamples(module, available, scenarios, typed) {
  const types = new Set(module.api.filter(i => i.variants.some(v => main(v) &&
    ['struct', 'enum', 'type', 'interface'].includes(v.kind))).map(i => i.name));
  if (!types.size) return [];
  const direct = new Map();
  for (const { targets, symbols } of scenarios) for (const name of symbols) {
    direct.set(name, (direct.get(name) ?? 0) | targets);
  }
  const links = [];
  for (const item of module.api) for (const v of item.variants.filter(main)) {
    if (!v.call || v.call.native) continue;
    const returns = /^(?:Result<\s*)?(\w+)(?=\s*[,<]|$)/.exec(v.call.result)?.[1];
    const owner = v.kind === 'method' ? item.name.split('.')[0] : undefined;
    for (const name of new Set([returns, owner])) {
      if (!types.has(name)) continue;
      const mask = v.mask & available.get(name) & ~(direct.get(name) ?? 0);
      if (!mask) continue;
      links.push({ name, mask, key: item.name, factory: name === returns, variant: v });
    }
  }
  links.sort((a, b) => Number(b.factory) - Number(a.factory));
  const rows = [], used = new Set();
  const add = (link, address, targets, kind) => {
    const mask = targets & link.mask;
    const id = link.name + ':' + address;
    if (mask && !used.has(id)) {
      rows.push([mask, address, '|' + link.name + '|', link.key, kind].join('\t'));
      used.add(id);
    }
  };
  for (const link of links) {
    for (const example of scenarios) {
      if (example.symbols.includes(link.key)) add(link, example.address, example.targets, 'case');
    }
  }
  for (const link of links) {
    if (typed.has(link.variant)) add(link, typed.get(link.variant), link.mask, 'sample');
  }
  return rows;
}

export function exportCatalog(catalog, manifest, root) {
  const context = prepare(catalog, apiHref);
  const scenarios = readScenarios(catalog);
  const titles = libraryDescriptions(libraries(catalog));
  const blocks = pages();
  const paths = [], index = [], cases = [];
  const metrics = { modules: 0, syntaxPackages: 0, declarations: 0, examples: 0, scenarios: 0 };
  const scenariosById = new Map();
  const allTargets = (1 << catalog.targets.length) - 1;
  const modules = [...catalog.modules, ...syntaxEntries(catalog)].sort((a, b) =>
    a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const branches = bridgeTargets(root, modules, catalog.targets);
  const targetsFor = v => v.mask | maskOf(branches.get(v) ?? []);
  const allowed = new Map(modules.map(m => [m.path,
    new Map(m.api.map(i => [i.name, i.variants.filter(main).reduce((mask, v) => mask | targetsFor(v), 0)]))]));
  validateTasks(tasksByRef, allowed);
  for (const record of scenarios.all) {
    let targets = allTargets;
    if (record.platforms) targets = catalog.targets.reduce((mask, [os], i) =>
      record.platforms.includes(os) ? mask | (1 << i) : mask, 0);
    // Do not derive portability from the host used to check a sample.
    for (const [path, names] of record.imports) {
      for (const name of names) targets &= allowed.get(path)?.get(name) ?? allTargets;
    }
    if (!targets) throw new Error('Scenario without common targets: ' + record.file);
    scenariosById.set(record.id, { address: blocks.add(scenarioRecord(record)), targets });
    metrics.scenarios++;
  }

  for (const module of modules) {
    const { path, kind } = module;
    const available = allowed.get(path);
    const mask = [...available.values()].reduce((a, b) => a | b, 0);
    if (!mask) continue;
    const { primary, related } = moduleCases(scenarios, module);
    const examples = [], topics = new Map(), tasks = [], typed = new Map();
    for (const record of [...primary, ...related]) {
      const { address, targets } = scenariosById.get(record.id);
      const symbols = record.symbols.filter(name => available.get(name) & targets);
      if (!symbols.length) continue;
      tasks.push({ targets, address, symbols });
      examples.push([targets, address, '|' + symbols.join('|') + '|'].join('\t'));
      if (record.module === path || kind === 'syntax') {
        for (const name of symbols) topics.set(name, [...(topics.get(name) ?? []), ...record.question, hints[record.id] ?? '']);
      }
    }
    const title = scenarios.contracts.get(path)?.intro ?? titles[path] ?? (kind === 'syntax' ? syntaxIntros[module.api[0].name] : undefined);
    const moduleInfo = { kind: 'module', description: title, category: kind };
    const rows = [entry(path, mask, blocks.add(moduleInfo), false, [path, ...(title ?? [])])];
    for (const item of module.api) for (const variant of item.variants.filter(main)) {
      const info = kind === 'syntax' ? syntaxRecord(path, item.name, variant.syntax)
        : variantRecord(catalog, context, scenarios, module, item, variant);
      const keywords = topics.get(item.name) ?? [];
      const fields = [descriptionTerms(info)];
      // Field descriptions contain task terms absent from the
      // symbol itself (e.g. setting the title of the application window).
      if (info.members) fields.push(...Object.keys(info.members[0]),
        ...Object.values(info.members[0]), ...Object.values(info.members[1]));
      if (branches.has(variant)) info.platformSources = branches.get(variant).map(({ os, file, line }) => ({ os, file, line }));
      const address = blocks.add(info);
      if (info.sample) typed.set(variant, address);
      const task = tasksByRef[path + '#' + item.name];
      rows.push(entry(item.name, targetsFor(variant), address, info.sample, keywords, fields, task));
      if (kind !== 'syntax') metrics.declarations++;
      if (info.sample) metrics.examples++;
    }
    if (kind === 'syntax') metrics.syntaxPackages++;
    else metrics.modules++;
    paths.push(path);
    index.push(rows.join('\n'));
    examples.push(...typeExamples(module, available, tasks, typed));
    cases.push(examples.join('\n'));
  }
  blocks.flush();
  const literal = value => {
    if (typeof value !== 'string' || value.length <= 32000) return JSON.stringify(value);
    const parts = [];
    // Split only between complete index rows, never inside a Unicode scalar.
    while (value.length > 32000) {
      const at = value.lastIndexOf('\n', 32000);
      if (at < 0) throw new Error('oversized SDK index row');
      parts.push(value.slice(0, at + 1));
      value = value.slice(at + 1);
    }
    return [...parts, value].map(s => JSON.stringify(s)).join(' +\n        ');
  };
  const array = (name, values, type = 'string') => {
    return 'export const ' + name + ': ' + type + '[] = [\n    ' + values.map(literal).join(',\n    ') + '\n];\n';
  };

  // Arrays of long strings create eager global initializers in the compiler.
  // Keep cold commands free of that cost by selecting one literal at a time.
  const lazy = (name, values) => {
    const parts = [], dispatch = [];
    for (let first = 0; first < values.length; first += 32) {
      const part = name + first;
      const arms = values.slice(first, first + 32).map((item, i) =>
        '    ' + (first + i) + ' => ' + literal(item) + ',');
      parts.push('fn ' + part + '(i: int): string => match i {\n' + arms.join('\n') + '\n    _ => ""\n};\n');
      dispatch.push('    ' + first / 32 + ' => ' + part + '(i),');
    }
    return parts.join('\n') + '\nexport fn ' + name + '(i: int): string => match i / 32 {\n' +
      dispatch.join('\n') + '\n    _ => ""\n};\n';
  };
  const source = [
    '// Generated from the SDK book by scripts/sdk/export-cli.mjs in teyra-docs.',
    '// Regenerate the snapshot together with the bundled standard sources.',
    'export const SDK_REVISION = "' + catalog.revision + '";',
    'export const SDK_MANIFEST = "' + manifest + '";',
    'export const SDK_SITE = "' + site.url + '";',
    'export const SDK_OMIT = "|' + [...omit].join('|') + '|";',
    array('SDK_TARGETS', catalog.targets.map(([os, arch]) => os + '-' + arch)),
    array('SDK_PATHS', paths),
    lazy('sdkRows', index),
    lazy('sdkCases', cases),
    array('SDK_SIZES', blocks.sizes, 'int'),
    lazy('sdkPage', blocks.encoded),
  ].join('\n');
  return { source, metrics };
}

async function run() {
  const { values } = parseArgs({ options: { compiler: { type: 'string' }, check: { type: 'boolean' } } });
  if (!values.compiler) throw new Error('Usage: node scripts/sdk/export-cli.mjs --compiler ../teyra [--check]');
  const root = resolve(values.compiler);
  const catalog = await readCatalog();
  const digest = sdkManifest(root, catalog.revision);
  const { source, metrics } = exportCatalog(catalog, digest, root);
  const destination = join(root, 'compiler/sdk/catalog_data.te');
  if (values.check) {
    if (readFileSync(destination, 'utf8') !== source) throw new Error('SDK data differs from the current book');
  } else {
    mkdirSync(join(root, 'compiler/sdk'), { recursive: true });
    writeFileSync(destination, source);
  }
  console.log(JSON.stringify({ ...metrics, bytes: Buffer.byteLength(source), revision: catalog.revision }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run();
