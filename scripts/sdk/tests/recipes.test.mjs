import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readScenarios, sourceFor, scenarioImports, moduleCases } from '../recipes.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'teyra-case-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ['data/contracts', 'data/recipes', 'examples/main']) mkdirSync(join(root, dir), { recursive: true });
  const pair = ['Событие', 'Event'];
  const module = 'std/ui/application';
  const func = name => ({ kind: 'method', call: { owner: 'App', params: [
    { name: 'self' }, { name }, { name: 'again', default: 'false' },
  ] } });
  const catalog = { modules: [{ path: module, api: [
    { name: 'App.on', variants: [func('event'), func('key')] },
    { name: 'Event', variants: [{ kind: 'enum', signature: 'enum Event { Active, Closed }' }] },
  ] }] };
  const recipe = { module, symbols: ['App.on'], question: pair, answer: pair, expect: pair, file: 'main/recipe-focus.te' };
  const calls = { 'App.on': { params: { event: pair, key: pair } }, 'App.on(key,again?)': { returns: pair } };
  writeFileSync(join(root, 'examples', recipe.file), 'fn main() {}\n');
  const read = (input = [recipe], contract = { calls }) => {
    writeFileSync(join(root, 'data/recipes/app.json'), JSON.stringify(input));
    writeFileSync(join(root, 'data/contracts/app.json'), JSON.stringify({ [module]: contract }));
    return readScenarios(catalog, root);
  };
  return { root, recipe, read, pair };
}

test('keep one workflow for both overloads and find it by module or guide', t => {
  const { read } = fixture(t);
  const { byGuide, byModule } = read();
  const example = byModule.get('std/ui/application')[0];
  assert.equal(example.id, 'use-focus');
  assert.equal(example.main, true);
  assert.equal(example.code, 'fn main() {}');
  assert.equal(byGuide.get('ui/app')[0], example);
});

test('reject stale symbol, selector, argument and enum member', t => {
  const { read, recipe, pair } = fixture(t);
  assert.throws(() => read([{ ...recipe, symbols: ['App.off'] }]), /unknown symbol/);
  assert.throws(() => read(undefined, { calls: { 'App.on(event)': {} } }), /unknown call/);
  assert.throws(() => read(undefined, { calls: { 'App.on(key,again?)': { params: { event: pair } } } }), /unknown parameter/);
  assert.throws(() => read(undefined, { types: { Event: { members: { Lost: pair } } } }), /unknown member/);
});

test('reject absent translations, repeated links, escaping paths and linked files', t => {
  const { read, root, recipe } = fixture(t);
  assert.throws(() => read([{ ...recipe, answer: ['yes', ''] }]), /RU\/EN/);
  assert.throws(() => read([recipe, recipe]), /duplicate case/);
  for (const bad of ['../.secrets', 'main/../../source.te', 'main\\..\\source.te', '/tmp/file.te']) {
    assert.throws(() => sourceFor(root, bad), /relative/);
  }
  symlinkSync(join(root, 'examples', recipe.file), join(root, 'examples/symlink.te'));
  assert.throws(() => sourceFor(root, 'symlink.te'), /links/);
});

test('associate the imported name through aliases and companion files, including syntax packages', () => {
  const imports = scenarioImports({
    code: 'import { a, b as localName } from "std/demo";\nimport { other } from "./other";',
    companions: [{ code: "import {\n    animation\n} from 'std/ui/styles/animation';" }],
  });
  assert.deepEqual([...imports.keys()], ['std/demo', 'std/ui/styles/animation']);
  assert.deepEqual([...imports.get('std/demo')], ['a', 'b']);
  assert.deepEqual([...imports.get('std/ui/styles/animation')], ['animation']);
});

test('keep one workflow for a secondary module and point to the other source when a task already exists', () => {
  const one = { module: 'std/from', symbols: ['create'], id: 'use-once',
    imports: new Map([['std/to', new Set(['value', 'notAnExport'])]]) };
  const module = { path: 'std/to', api: [{ name: 'value' }] };
  const scenarios = { byImport: new Map([['std/to', [one]]]), byModule: new Map() };
  const { primary, related } = moduleCases(scenarios, module);
  assert.deepEqual(primary[0].symbols, ['value']);
  assert.deepEqual(one.symbols, ['create']);
  assert.equal(related.length, 0);
  const local = { id: 'use-other' };
  scenarios.byModule.set('std/to', [local]);
  const next = moduleCases(scenarios, module);
  assert.deepEqual(next.primary, [local]);
  assert.equal(next.related[0].id, 'use-once');
});
