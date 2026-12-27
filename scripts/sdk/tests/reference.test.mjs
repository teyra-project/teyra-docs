import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { noteFor, readNotes } from '../annotations.mjs';
import { apiHref, readCatalog, variantId } from '../site-api.mjs';
import { typeIndex, typeList, callForm, importFor } from '../call-examples.mjs';
import { probe, probeSource } from '../probes.mjs';
import { highlight, inline, sourceUrl, typedSample } from '../render-calls.mjs';
import { readable } from '../test-examples.mjs';
import { find } from '../assets/search.mjs';

const catalog = await readCatalog();
const typeOf = typeIndex(catalog);
function call(module, name, predicate = () => true) {
  const m = catalog.modules.find(x => x.path === module);
  const i = m.api.find(x => x.name === name);
  const v = i.variants.find(predicate);
  assert(v?.call, module + '#' + name);
  return { m, i, v, plan: callForm(m, i, v), probe: probe(m, i, v, typeOf) };
}

test('nested callback, tuple and record types retain their inner commas', () => {
  assert.deepEqual(typeList('fn(int, string): Result<int, E>, (A, B), Record<"a,b", C>'), [
    'fn(int, string): Result<int, E>', '(A, B)', 'Record<"a,b", C>',
  ]);
  assert.deepEqual(typeList('fn(A, B) -> T, E'), ['fn(A, B) -> T', 'E']);
});

test('overloads keep different anchors and arity', () => {
  const a = call('std/text', 'split', v => v.call.params.length === 2);
  const b = call('std/text', 'split', v => v.call.params.length === 3);
  assert.notEqual(variantId(a.m, a.i, a.v), variantId(b.m, b.i, b.v));
  assert.match(a.plan.code, /split\(text, separator\);$/);
  assert.match(b.plan.code, /split\(text, separator, limit\);$/);
  assert.match(apiHref('ru', 'std', 'text'), /\/sdk\/api\/std\/text\/$/);
});

test('ownership, static constructors, references and mutating calls', () => {
  const get = call('std/maps', 'Map.get');
  assert.equal(get.plan.inputs[0].type, 'Map<K, V>');
  assert.equal(get.plan.inputs[0].receiver, true);
  assert.match(get.plan.code, /map\.get\(key\)/);
  const set = call('std/maps', 'Map.setMove');
  assert.deepEqual(set.plan.inputs.map(p => p.mode), ['write', 'move', 'move']);
  assert.match(set.plan.code, /^map\.setMove\(key, value\);$/);
  const constructor = call('std/maps', 'Map.make');
  assert.match(constructor.plan.code, /Map<K, V>\.make\(\)/);
  assert.match(typedSample(constructor.probe), /Map<string, int>\.make\(\)/);
  assert.match(call('std/memory', 'ownedRefMut').plan.code, /let owner = value;/);
});

test('arrays, promises, fallible calls, properties and unsafe calls use distinct syntax', () => {
  const a = call('std/collections', 'push');
  assert.equal(importFor(a.m, a.i, a.v), '');
  assert.match(a.plan.code, /^items\.push\(value\);$/);
  const promise = call('std/query', 'InfiniteQuery.call');
  assert.match(promise.plan.code, /\bawait /);
  assert.match(promise.plan.returned, /^EffectResult</);
  const decode = call('std/text', 'fromUtf8');
  assert.equal(decode.plan.ok, 'string');
  assert.match(decode.plan.code, /fromUtf8\(bytes\)\?;/);
  const property = call('std/reactivity', 'Store.get_value');
  assert.match(property.plan.code, /store\.value;/);
  const alloc = call('std/raw', 'allocate');
  assert.match(alloc.plan.code, /\bunsafe allocate\(/);
});

test('specialized type probes and imports follow the public API', () => {
  const entry = call('std/text', 'graphemeCount');
  assert.match(probeSource([entry.probe]), /import \{ graphemeCount \} from "std\/text";/);
  assert.match(probeSource([entry.probe]), /fn main\(\) \{\}/);
  assert.equal(typedSample(call('std/types', 'mapRecord').probe), undefined);
  assert.equal(typeOf(entry.m, entry.v, 'TextBuilder')[0], 'std/text');
  assert.equal(typeOf(entry.m, entry.v, 'NotAnExport'), null);
});

test('references to facade methods use their original purpose, with scoped overrides', () => {
  const dir = mkdtempSync(join(tmpdir(), 'teyra-reference-'));
  const file = join(dir, 'scope.txt');
  try {
    writeFileSync(file, '[std/net/*]\n*.close | Общий | General\n[std/net/socket]\nSocket.close | Закрыть {owner} | Close {owner}\n');
    const rules = readNotes(dir);
    const row = noteFor(rules, { path: 'std/http' }, { name: 'Channel.close' },
      { definingModule: 'std/net/socket', importName: 'Socket.close' });
    assert.equal(row.en, 'Close `Channel`');
    assert.equal(noteFor(rules, { path: 'std/net/client' }, { name: 'Client.close' }, {}).en, 'General');
    assert.equal(noteFor(rules, { path: 'std/net/client' }, { name: 'open' }, {}), undefined);
    writeFileSync(file, '[std/app]\nx | Первая | First\nx | Вторая | Second\n');
    assert.throws(() => readNotes(dir), /Duplicate/);
    writeFileSync(file, '[std/app]\n* | Все | All\n');
    assert.throws(() => readNotes(dir), /Invalid selector/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('rendering keeps markup, links and private fixtures out of snippets', () => {
  assert.equal(inline('`<a>` & `x`'), '<code>&lt;a&gt;</code> &amp; <code>x</code>');
  assert.doesNotMatch(highlight('fn f(x: &T): string => "<script>"; // <b>'), /<script>|<b>/);
  assert.match(highlight('Box<T>', x => x === 'Box' ? '#item-Box' : null), /href="#item-Box"/);
  assert.equal(sourceUrl('dev/demo', 'std/a b.te', 43).split('/blob/')[1], 'dev%2Fdemo/std/a%20b.te#L43');
  assert(readable('name.graphemeAt(1)'));
  for (const example of ['open("/home/u/file")', 'test("PRIVATE KEY")', 'check(a); close(b)', 'call("127.0.0.1")']) {
    assert(!readable(example));
  }
});

test('search joins purpose with module and applies release and platform to the same overload', () => {
  const modules = [['std/text', [['words','function','item-words',[[1,1,'one'],[2,2,'two']]]]]];
  const details = [[[['Считает знаки', 'text: &string'],['Считает графемы','input: &string']]]];
  const search = (query, version, target) => find(modules, details, { query, version, target });
  assert.equal(search('std/text графем', 2, 2)[0][2], 'two');
  assert.equal(search('words', 1, 2).length, 0);
  assert.equal(search('string', 1, 1)[0][2], 'one');
  assert.equal(search('words')[0][1], 'words');
});
