// Full parity check against a running compiler. This is intentionally separate
// from export-cli --check: a correct data file can still be indexed incorrectly.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { memberContract, moduleCases, readScenarios } from './recipes.mjs';
import { describe } from './lookup.mjs';
import { id, prepare, typedSample } from './render-calls.mjs';
import { readerProgram } from './reader-report.mjs';
import { apiHref, readCatalog, variantId } from './site-api.mjs';
import { syntaxFor } from './syntax-index.mjs';

const { values } = parseArgs({ options: {
  teyra: { type: 'string', default: process.env.TEYRA || 'teyra' },
  lang: { type: 'string', default: 'en' },
} });
const { lang } = values;
assert.ok(['ru', 'en'].includes(lang), 'Expected --lang en or --lang ru');
const locale = lang === 'ru' ? 0 : 1;
const catalog = await readCatalog();
const context = prepare(catalog, apiHref);
const scenarios = readScenarios(catalog);
const grammar = syntaxFor(catalog);
const server = spawn(values.teyra, ['sdk', 'mcp', '--stdio'], { stdio: ['pipe', 'pipe', 'inherit'] });
const closed = new Promise(resolve => server.once('close', resolve));
const started = new Promise((resolve, reject) => {
  server.once('error', reject);
  server.once('spawn', resolve);
});
let pipeError;
server.stdin.on('error', error => { pipeError = error; });
const lines = createInterface({ input: server.stdout, crlfDelay: Infinity })[Symbol.asyncIterator]();
let serial = 0;
const counts = { lang, modules: 0, syntaxPackages: 0, declarations: 0, descriptions: 0, checkedCalls: 0 };
const seen = new Set();

async function send(method, params) {
  const id = ++serial;
  const label = method + ' ' + (params?.arguments?.query ?? '');
  const timeout = setTimeout(() => server.kill(), 30000);
  try {
    server.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, id, params }) + '\n');
    const { value, done } = await lines.next();
    if (pipeError) throw pipeError;
    assert.ok(!done, label + ' closed unexpectedly');
    const reply = JSON.parse(value);
    assert.equal(reply.id, id, label);
    assert.equal(reply.error, undefined, label);
    return reply.result;
  } finally {
    clearTimeout(timeout);
  }
}

async function collect(action, query) {
  const results = [];
  let total;
  for (;;) {
    const limit = action === 'examples' ? 5 : 20;
    const reply = await send('tools/call', {
      name: 'teyra_sdk_' + action, arguments: { query, lang, offset: results.length, limit },
    });
    assert.equal(reply.isError, false, query + ' ' + reply.content[0].text.slice(0, 120));
    const page = JSON.parse(reply.content[0].text);
    assert.equal(page.revision, catalog.revision, query);
    assert.equal(page.lang, lang, query);
    assert.equal(page.offset, results.length, query);
    assert.ok(page.results.length <= limit, query);
    total ??= page.total;
    assert.equal(page.total, total, query);
    results.push(...page.results);
    if (page.nextOffset === null) break;
    assert.ok(page.results.length > 0 && page.nextOffset === results.length && page.nextOffset < total, query);
  }
  assert.equal(results.length, total, query);
  return results;
}

async function verify(module) {
  const { path } = module;
  const overview = await collect('inspect', path);
  const names = [], calls = [];
  for (const item of module.api) {
    const variants = item.variants.filter(v => v.versions & 2);
    if (!variants.length) continue;
    const ref = path + '#' + item.name;
    const rows = await collect('inspect', ref);
    assert.equal(rows.length, variants.length, ref);
    for (const [index, variant] of variants.entries()) {
      const row = rows[index];
      assert.equal(row.ref, ref, ref);
      assert.equal(row.kind, variant.kind, ref);
      assert.equal(row.signature ?? null, variant.signature ?? null, ref);
      for (const [i, [os, arch]] of catalog.targets.entries()) if (variant.mask & (1 << i)) {
        assert.ok(row.targets.includes(os + '-' + arch), ref + ' ' + os + '-' + arch);
      }
      const data = context.data.get(variant);
      const anchor = item.variants.length > 1 ? variantId(module, item, variant) : id(item.name);
      const expected = describe(catalog, { module, item, variant, data, anchor }, { version: 'main', lang });
      assert.equal(row.import ?? null, expected.import, ref + ' import');
      assert.equal(row.call ?? null, expected.call, ref + ' call');
      assert.equal(row.url, expected.url, ref + ' book URL');
      assert.equal(Boolean(row.nativeCallback), expected.nativeCallback, ref + ' native callback');
      const details = memberContract(scenarios, module, item, variant);
      const description = (details?.purpose ?? details?.description)?.[locale] ?? data?.note?.[lang] ?? variant.doc;
      if (description) {
        assert.equal(row.description, description, ref + ' description');
        counts.descriptions++;
      }
      if (variant.call) assert.ok(row.description, ref + ' missing callable description');
      const proof = data?.readers?.main;
      const checked = Boolean(proof?.passed && proof.ref === catalog.revision && !variant.call?.native);
      assert.equal(row.hasTypeCheck, checked, ref);
      if (checked) calls.push([ref, proof.target, readerProgram(typedSample(data.probe))]);
      names.push(ref);
      counts.declarations++;
    }
  }
  assert.deepEqual(overview.map(r => r.ref), names, path + ' pagination');
  const samples = await collect('examples', path);
  assert.deepEqual(samples.filter(r => r.kind === 'typecheck').map(r => [r.ref, r.checkedTarget, r.code]), calls,
    path + ' typed samples');
  counts.checkedCalls += calls.length;
  const { primary, related } = moduleCases(scenarios, module);
  const cases = new Map([...primary, ...related].map(r => [r.file, r]));
  for (const row of samples.filter(r => r.kind !== 'typecheck')) {
    const source = cases.get(row.file);
    assert.ok(source, path + ' unlinked example ' + row.file);
    assert.equal(row.question, source.question[locale], row.file);
    assert.equal(row.code, source.code, row.file);
    assert.deepEqual(row.companions, source.companions, row.file);
    seen.add(row.file);
  }
  counts.modules++;
  if (counts.modules % 100 === 0) console.log(counts.modules + ' modules checked');
}

try {
  await started;
  await send('initialize', {
    protocolVersion: '2025-11-25', clientInfo: { name: 'teyra-docs', version: '1' }, capabilities: {},
  });
  server.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  for (const m of catalog.modules) if (m.api.some(i => i.variants.some(v => v.versions & 2))) await verify(m);
  for (const [path, spec] of Object.entries(grammar)) {
    const [row] = await collect('inspect', path + '#' + spec.name);
    assert.deepEqual(row.syntax, spec, path);
    const examples = await collect('examples', path);
    assert.ok(examples.length > 0, path + ' syntax examples');
    counts.syntaxPackages++;
  }
  assert.deepEqual(scenarios.all.filter(r => !seen.has(r.file)).map(r => r.file), []);
  server.stdin.end();
  assert.equal(await closed, 0);
  console.log(JSON.stringify({ ...counts, scenarios: seen.size, requests: serial }));
} finally {
  if (server.pid && server.exitCode === null) server.kill();
}
