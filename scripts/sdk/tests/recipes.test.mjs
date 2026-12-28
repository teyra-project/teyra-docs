import test from 'node:test';
import { checkCommand, checkEntry, exampleTarget, exampleCommand } from '../example-commands.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readScenarios, sourceFor, scenarioImports, moduleCases, memberContract } from '../recipes.mjs';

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
  return { root, recipe, read, pair, catalog };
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
  const module = { path: 'std/to', api: [{ name: 'value', variants: [] }] };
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

test('share tasks and contracts through the same definition, preserving overloads and avoiding homonyms', t => {
  const { read, pair, recipe, catalog } = fixture(t);
  catalog.targets = [['macos'], ['linux'], ['windows']];
  const [app, event] = catalog.modules[0].api;
  for (const [index, v] of [...app.variants, ...event.variants].entries()) {
    Object.assign(v, { versions: 3, source: 'std/ui/app.te', line: 4 + index, mask: 3 });
    v.signature ??= 'fn on(self, ' + v.call.params[1].name + ', again = false)';
  }
  const scenes = read([{ ...recipe, platforms: ['linux', 'macos'] }], {
    calls: { 'App.on': { params: { again: pair, event: pair } }, 'App.on(key,again?)': { params: { key: pair }, returns: pair } },
    types: { Event: { members: { Active: pair } } },
  });
  const library = structuredClone(catalog.modules[0]);
  library.path = 'std/ui';
  const [alias, state] = library.api;
  const [first, second] = alias.variants;
  const { primary, related } = moduleCases(scenes, library);
  assert.equal(related.length, 0);
  assert.equal(primary.length, 1);
  assert.equal(primary[0].shared, true);
  assert.equal(primary[0].module, recipe.module);
  assert.deepEqual(primary[0].symbols, ['App.on']);
  assert.equal(memberContract(scenes, library, alias, first).returns, undefined);
  assert.deepEqual(memberContract(scenes, library, alias, second).returns, pair);
  assert.deepEqual(memberContract(scenes, library, alias, second).params.again, pair);
  assert.deepEqual(memberContract(scenes, library, state, state.variants[0]).members.Active, pair);
  const local = { calls: { 'App.on': { returns: ['Свой', 'Local'] } } };
  scenes.contracts.set(library.path, local);
  assert.deepEqual(memberContract(scenes, library, alias, first).returns, local.calls['App.on'].returns);
  scenes.contracts.delete(library.path);
  for (const change of [{ source: 'other.te' }, { signature: 'fn on()' }, { line: 300 }, { mask: 4 }, { versions: 1 }]) {
    alias.variants = [{ ...first, ...change }];
    assert.equal(moduleCases(scenes, library).primary.length, 0);
    assert.equal(memberContract(scenes, library, alias, alias.variants[0]), undefined);
  }
});

test('skip workflows that explicitly target another platform even with a shared source', t => {
  const { read, catalog, recipe } = fixture(t);
  catalog.targets = [['linux'], ['windows']];
  const entry = catalog.modules[0].api[0];
  Object.assign(entry.variants[0], { versions: 2, source: 'event.te', line: 2, mask: 3, signature: 'fn on(event)' });
  const scenes = read([{ ...recipe, platforms: ['windows'] }]);
  const linux = { path: 'std/ui/linux', api: [{ ...entry, variants: [{ ...entry.variants[0], mask: 1 }] }] };
  assert.equal(moduleCases(scenes, linux).primary.length, 0);
});

test('show the command that checks the intended branch and do not suggest launching a library', () => {
  const program = checkEntry;
  assert.equal(checkCommand('example.te', 'example.te'), 'teyra check example.te');
  assert.equal(checkCommand('main/interop-winrt.te', 'interop-winrt.te'), 'teyra check interop-winrt.te --target x86_64-pc-windows10.0-msvc');
  const name = 'recipe-core-random.te';
  assert.equal(exampleTarget(name), 'wasm32-wasip1');
  assert.equal(exampleCommand(name, program, name), 'teyra check recipe-core-random.te --target wasm32-wasip1');
  assert.equal(exampleCommand('main/interop-winrt.te', 'export fn title() {}', 'winrt.te'), '');
  assert.equal(exampleCommand('cli/app.te', 'async fn main() {}', 'app.te'), 'teyra run app.te');
  assert.equal(exampleCommand('a/tests/model.te', 'test "run me" {}', 'tests/model.te'), 'teyra test tests/model.te');
});

test('a workflow in a shared module inherits dependencies from its companion files', t => {
  const { root, read, recipe, catalog } = fixture(t);
  catalog.modules.push({ path: 'std/app/docs', api: [], mainOnly: true });
  const shared = { ...recipe, file: 'shared.te' };
  writeFileSync(join(root, 'examples/shared.te'), 'import { config } from "./helper";');
  writeFileSync(join(root, 'examples/helper.te'), 'import { DocsOptions } from "std/app/docs";');
  const [record] = read([shared]).all;
  assert.equal(record.main, true);
  assert.deepEqual(record.requiresMain, ['std/app/docs']);
  delete catalog.modules[1].mainOnly;
  assert.equal(read([shared]).all[0].main, false);
});
