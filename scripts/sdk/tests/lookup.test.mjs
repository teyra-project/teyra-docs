import test from 'node:test';
import assert from 'node:assert/strict';
import { callForm, isFunction, typeIndex } from '../call-examples.mjs';
import { probe } from '../probes.mjs';
import { variantId } from '../site-api.mjs';
import { run } from '../lookup.mjs';

function fixture() {
  const base = { mask: 3, versions: 3, source: 'std/demo/index.te', line: 12 };
  const method = {
    ...base, kind: 'method', signature: 'export fn Dial.step(self: &Self): int',
    previewSource: 'std/demo.te', previewLine: 3,
    call: { owner: 'Dial', ownerTypes: [], generics: [], result: 'int',
      params: [{ name: 'self', mode: 'read', type: 'Self' }] },
  };
  const overload = (versions, names, optional = false) => ({
    ...base, kind: 'function', versions, mask: versions,
    signature: 'export fn add(' + names.map(n => n + (optional ? ': int = 0' : ': int')).join(', ') + '): int',
    call: { generics: [], result: 'int',
      params: names.map(name => ({ name, type: 'int', mode: 'value', default: optional ? '0' : undefined })) },
  });
  const catalog = {
    version: 'v1-preview', revision: '1234567890abcdef',
    targets: [['macos', 'aarch64', 'macOS arm64'], ['macos', 'x86_64', 'macOS x64']],
    modules: [
      { path: 'std/demo', api: [
        { name: 'Dial', variants: [{ ...base, kind: 'struct', signature: 'export struct Dial {}' }] },
        { name: 'dial', variants: [{ ...base, kind: 'function', signature: 'export fn dial(): Dial',
          call: { params: [], generics: [], result: 'Dial' } }] },
        { name: 'Dial.step', variants: [method] },
        { name: 'Dial.stepBy', variants: [{ ...method, signature: method.signature.replace('step', 'stepBy') }] },
        { name: 'add', variants: [overload(1, ['x']), overload(3, ['x', 'y'], true), overload(2, ['x', 'y', 'z'])] },
      ] },
      { path: 'std/demo/sub.native', api: [
        { name: 'Dial.step', variants: [{ ...method, versions: 2, source: 'std/other.te' }] },
        { name: 'receive', variants: [{ ...base, kind: 'function', mask: 1, versions: 2,
          signature: 'export native fn receive()', call: { native: true, params: [], generics: [], result: 'void' } }] },
      ] },
    ],
  };
  const data = new WeakMap();
  const typeOf = typeIndex(catalog);
  for (const m of catalog.modules) for (const item of m.api) for (const v of item.variants) {
    if (!isFunction(v)) continue;
    data.set(v, {
      plan: callForm(m, item, v), probe: probe(m, item, v, typeOf), checked: true,
      note: { ru: 'Поворачивает регулятор.', en: 'Turns the dial.' },
      sample: v === method ? { file: 'tests/dial_test.te', line: 17, code: 'dial.step()' } : null,
    });
  }
  return { catalog, context: { data, byPath: new Map(catalog.modules.map(m => [m.path, m])) } };
}

async function cli(args, load = fixture) {
  const stdout = [], stderr = [];
  const status = await run(args, { load, out: text => stdout.push(text), error: text => stderr.push(text) });
  return { status, out: stdout.join('\n'), error: stderr.join('\n') };
}

async function json(args) {
  const result = await cli([...args, '--json']);
  assert.equal(result.status, 0, result.error);
  assert.equal(result.error, '');
  return JSON.parse(result.out);
}

test('an exact qualified name returns one entry with distinct source locations', async () => {
  const report = await json(['std/demo#Dial.step']);
  assert.equal(report.total, 1);
  assert.equal(report.limit, 5);
  assert.equal(report.lang, 'ru');
  const [row] = report.results;
  assert.equal(row.description, 'Поворачивает регулятор.');
  assert.equal(row.signature, 'export fn Dial.step(self: &Self): int');
  assert.equal(row.import, 'import { Dial } from "std/demo";');
  assert.match(row.example, /fn example\(dial: &Dial\)/);
  assert.match(row.example, /\n\nfn main\(\) \{\}$/);
  assert.equal(row.checkCommand, 'teyra check example.te --target ' + row.checkedTarget);
  assert.match(row.call, /dial\.step\(\)/);
  assert.deepEqual(row.versions, ['main', 'preview']);
  assert.deepEqual(row.sources.main, { ref: '1234567890abcdef', file: 'std/demo/index.te', line: 12 });
  assert.deepEqual(row.sources.preview, { ref: 'v1-preview', file: 'std/demo.te', line: 3 });
  assert.match(row.url, /\/sdk\/api\/std\/demo\/#item-Dial\.step$/);
  assert.equal(row.test.ref, row.sources.main.ref);
  assert.equal(row.test.code, 'dial.step()');
  assert.equal(row.test.line, 17);
});

test('only matching editions and test evidence are returned', async () => {
  const { results: [row] } = await json(['--lang', 'en', 'std/demo#Dial.step', '--version', 'preview']);
  assert.deepEqual(row.versions, ['preview']);
  assert.equal(row.sources.main, undefined);
  assert.equal(row.test, null);
  assert.equal(row.checkedRef, '1234567890abcdef');
  assert.equal(row.description, 'Turns the dial.');
  assert.match(row.url, /\/en\/sdk\/api\/std\/demo\/#item-Dial\.step$/);
  const { out, status } = await cli(['std/demo#Dial.step', '--version=main', '--lang=en']);
  assert.equal(status, 0);
  assert.match(out, /std\/demo\/index\.te:12/);
  assert.match(out, /tests\/dial_test\.te:17/);
  assert.doesNotMatch(out, /preview|github\.com/i);
});

test('invalid paths are rejected before emitting a machine-readable result', async () => {
  const data = fixture();
  data.catalog.modules[0].api.find(item => item.name === 'Dial.step').variants[0].source = '/tmp/secret.te';
  const result = await cli(['std/demo#Dial.step', '--json'], () => data);
  assert.equal(result.status, 2);
  assert.equal(result.out, '');
  assert.match(result.error, /source location/);
  assert.doesNotMatch(result.error, /secret/);
});

test('overloads keep their published anchors, arity ranking and platform masks', async () => {
  const { catalog } = fixture();
  const m = catalog.modules[0], item = m.api.find(i => i.name === 'add');
  const anchors = item.variants.map(v => '#' + variantId(m, item, v));
  const all = await json(['std/demo#add']);
  assert.equal(all.total, 3);
  assert.deepEqual(all.results.map(r => new URL(r.url).hash), anchors);
  const main = await json(['std/demo#add(1, 2, 3)', '--version', 'main', '--limit', '1']);
  assert.equal(main.total, 2);
  assert.equal(main.results.length, 1);
  assert.equal(new URL(main.results[0].url).hash, anchors[2]);
  assert.deepEqual(main.results[0].targets, ['macOS x64']);
  const preview = await json(['add', '--version=preview']);
  assert.deepEqual(preview.results.map(r => new URL(r.url).hash), anchors.slice(0, 2));
});

test('an empty call prioritizes valid defaults without modifying the source order', async () => {
  const data = fixture();
  const item = data.catalog.modules[0].api.find(i => i.name === 'add');
  const optional = item.variants[1];
  const result = await cli(['std/demo#add()', '--json'], () => data);
  assert.equal(result.status, 0);
  const report = JSON.parse(result.out);
  assert.equal(report.total, 3);
  assert.equal(report.results[0].signature, optional.signature);
  assert.equal(item.variants[1], optional);
});

test('free search spans modules and localized details, while module names narrow the scope', async () => {
  const free = await json(['step']);
  assert.deepEqual(free.results.slice(0, 2).map(r => r.module), ['std/demo', 'std/demo/sub.native']);
  const scoped = await json(['std/demo']);
  assert.equal(scoped.total, 7);
  assert(scoped.results.every(r => r.module === 'std/demo'));
  const dotted = await json(['std/demo/sub.native']);
  assert.deepEqual(dotted.results.map(r => r.name), ['Dial.step', 'receive']);
  const en = await json(['turns', 'the', 'dial', '--lang', 'en', '--limit=2']);
  assert.equal(en.results.length, 2);
  const item = await json(['std/demo/sub.native#Dial.step']);
  assert.equal(item.results[0].sources.main.file, 'std/other.te');
});

test('case distinguishes a constructor function from a same-spelled type', async () => {
  const factory = await json(['std/demo#dial']);
  assert.deepEqual(factory.results.map(r => r.name), ['dial']);
  assert.equal(factory.results[0].kind, 'function');
  const type = await json(['std/demo#Dial']);
  assert.deepEqual(type.results.map(r => r.name), ['Dial']);
  const free = await json(['dial', '--limit=2']);
  assert.deepEqual(free.results.map(r => r.name), ['dial', 'Dial']);
});

test('data types and native callbacks are never presented as ordinary function calls', async () => {
  const { results: [type] } = await json(['std/demo#Dial']);
  assert.equal(type.import, 'import { Dial } from "std/demo";');
  assert.equal(type.example, null);
  assert.equal(type.call, null);
  const { results: [callback] } = await json(['std/demo/sub.native#receive']);
  assert.equal(callback.nativeCallback, true);
  assert.equal(callback.import, null);
  assert.equal(callback.example, null);
});

test('no results use status 1 and valid empty JSON, including edition mismatches', async () => {
  const miss = await cli(['missing', '--lang', 'en']);
  assert.deepEqual(miss, { status: 1, out: 'No matches.', error: '' });
  const absent = await cli(['std/demo/sub.native#receive', '--version', 'preview', '--json']);
  assert.equal(absent.status, 1);
  assert.deepEqual(JSON.parse(absent.out).results, []);
  assert.equal(JSON.parse(absent.out).total, 0);
  assert.equal(absent.error, '');
});

test('help and usage errors are independent of the catalog, stale data stays fatal', async () => {
  let loads = 0;
  const stale = () => { loads++; throw new Error('Stale SDK data'); };
  assert.match((await cli(['--help', '--lang', 'en'], stale)).out, /Search the local Teyra SDK/);
  for (const args of [[], [' '], ['q', '--limit', '0'], ['q', '--limit', '1.2'], ['q', '--limit', '1e3'],
    ['q', '--lang=de'], ['q', '--version=all'], ['q', '--version'], ['q', '--unrecognized']]) {
    const failure = await cli(args, stale);
    assert.equal(failure.status, 2);
    assert(failure.error);
    assert.equal(failure.out, '');
  }
  assert.equal(loads, 0);
  assert.deepEqual(await cli(['step', '--json'], stale), { status: 2, out: '', error: 'Stale SDK data' });
});

test('a rejected Preview call keeps its declaration and warning without a copyable example', async () => {
  const refs = fixture();
  const variant = refs.catalog.modules[0].api.find(i => i.name === 'Dial.step').variants[0];
  const readers = {
    main: { ref: refs.catalog.revision, target: 'host-a', passed: true, location: null },
    preview: { ref: refs.catalog.version, target: 'host-a', passed: false, location: 'std/demo:10:2' },
  };
  refs.context.data.get(variant).readers = readers;
  const get = async edition => {
    const response = await cli(['std/demo#Dial.step', '--json', '--version', edition], () => refs);
    assert.equal(response.status, 0, response.error);
    return JSON.parse(response.out).results[0];
  };
  const old = await get('preview');
  assert.match(old.warning, /std\/demo:10:2/);
  assert.match(old.signature, /Dial\.step/);
  assert.equal(old.example, null);
  assert.equal(old.checkedRef, null);
  assert.equal(old.checkedTarget, null);
  assert.equal(old.call, null);
  assert.deepEqual(old.exampleChecks, { preview: readers.preview });
  const current = await get('main');
  assert.match(current.example, /dial\.step\(/);
  assert.equal(current.warning, null);
  const plain = await cli(['std/demo#Dial.step', '--version', 'preview', '--lang', 'en'], () => refs);
  assert.match(plain.out, /failed type checking/);
  assert.doesNotMatch(plain.out, /fn example/);

  readers.preview.passed = true;
  readers.preview.location = null;
  const accepted = await get('preview');
  assert.equal(accepted.warning, null);
  assert.equal(accepted.checkedRef, refs.catalog.version);
  assert.match(accepted.example, /dial\.step\(/);
});
