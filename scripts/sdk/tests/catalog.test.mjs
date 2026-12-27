import test from 'node:test';
import assert from 'node:assert/strict';
import { standardItem } from '../catalog.mjs';

const forms = 'std/forms';
const field = forms + '/internal/field';
const all = 0xfff;
const types = ['Field', 'FieldOptions'];

// The public import is std/forms in both editions. These are the declaration
// spans in v0.106.0-preview.6 and the split implementation in main.
function factory(configured, preview) {
  const args = configured ? 'initial: T, options: FieldOptions<T>' : 'initial: T';
  const signature = 'export fn createField<T>(' + args + '): Field<T>';
  return {
    kind: 'function', mask: all, definingModule: preview ? forms : field,
    source: preview ? 'std/forms.te' : 'std/forms/internal/field.te',
    line: preview ? (configured ? 42 : 49) : (configured ? 387 : 432),
    signature: preview ? signature.replaceAll(': ', ':').replaceAll(', ', ',') : signature,
    call: { generics: ['T'], params: [
      { name: 'initial', type: 'T', mode: 'value' },
      ...(configured ? [{ name: 'options', type: 'FieldOptions<T>', mode: 'value' }] : []),
    ], result: 'Field<T>' },
  };
}

function scope() {
  return {
    path: forms,
    exports: [0, 1].map(() => new Map(types.map(t => [t, all]))),
    resolve(edition, from, name) {
      if (!types.includes(name)) return [];
      return [{ kind: 'struct', definingModule: edition === 0 ? forms : field, mask: all }];
    },
  };
}

function compare(older = {}, newer = {}, context = scope()) {
  return standardItem('createField', [{ ...factory(true, true), ...older }],
    [{ ...factory(true, false), ...newer }], context).variants[0];
}

test('both createField overloads keep the current origin and link to the correct Preview lines', () => {
  const preview = [factory(false, true), factory(true, true)];
  const current = [factory(true, false), factory(false, false)];
  const item = standardItem('createField', preview, current, scope());
  assert.deepEqual(item, {
    name: 'createField', variants: [
      { ...current[0], versions: 3, previewSource: 'std/forms.te', previewLine: 42 },
      { ...current[1], versions: 3, previewSource: 'std/forms.te', previewLine: 49 },
    ],
  });
  assert.deepEqual(standardItem('createField', [], current, scope()).variants,
    current.map(v => ({ ...v, versions: 2 })));
  assert.deepEqual(standardItem('createField', preview, [], scope()).variants, []);
});

test('a moved method still requires the same receiver, parameters and return type', () => {
  const method = { kind: 'method', signature: 'export fn Field<T>.fill(self: &Self, value: T): Result<null, string>',
    call: { owner: 'Field', ownerTypes: ['T'], generics: [], params: [
      { name: 'self', type: 'Self', mode: 'read' }, { name: 'value', type: 'T', mode: 'value' },
    ], result: 'Result<null, string>' } };
  const old = { ...factory(false, true), ...method, line: 51 };
  const now = { ...factory(false, false), ...method, line: 446 };
  const match = change => standardItem('Field.fill', [{ ...old, ...change }], [now], scope()).variants[0];
  assert.deepEqual(match({}), { ...now, versions: 3, previewSource: old.source, previewLine: 51 });
  for (const [a, b] of [['&Self', '&mut Self'], ['value: T', 'value: int'], ['null', 'bool'], ['value: T', 'value: T = 0']]) {
    assert.deepEqual(match({ signature: method.signature.replace(a, b) }), { ...now, versions: 2 });
  }
  assert.equal(match({ call: { ...method.call, owner: 'Other' } }).versions, 2);
});

test('private moves cannot merge unrelated types with the same local spelling', () => {
  const context = scope();
  const resolve = context.resolve;
  context.resolve = (edition, from, name) => from === field && name === 'FieldOptions'
    ? [{ kind: 'struct', definingModule: 'std/unrelated', mask: all }]
    : resolve(edition, from, name);
  assert.equal(compare({}, {}, context).versions, 2);
  const limited = scope();
  limited.exports[0].set('Field', 1);
  assert.equal(compare({}, {}, limited).versions, 2);
  assert.equal(compare({}, { mask: 1 }, limited).versions, 3);
});

test('a renamed type or a partial type binding cannot certify a moved factory', () => {
  for (const override of [{ importName: 'OtherField' }, { mask: 1 }, { mask: 0 }, { kind: 'enum' }]) {
    const context = scope();
    const resolve = context.resolve;
    context.resolve = (edition, from, name) => resolve(edition, from, name).map(type =>
      edition === 1 && name === 'Field' ? { ...type, ...override } : type);
    assert.equal(compare({}, {}, context).versions, 2, JSON.stringify(override));
  }
});

test('require a covering Preview declaration and preserve main platform bounds', () => {
  assert.equal(compare({ mask: 3 }, { mask: 7 }).versions, 2);
  const subset = compare({ mask: 7 }, { mask: 3 });
  assert.equal(subset.versions, 3);
  assert.equal(subset.mask, 3);
  for (const changes of [{ kind: 'type' }, { importName: 'renamed' }, { definingModule: 'std/elsewhere' }]) {
    assert.equal(compare(changes).versions, 2);
  }
  assert.equal(compare({}, { definingModule: 'std/forms-extra/internal/field' }).versions, 2);
  assert.equal(compare({ kind: 'struct' }, { kind: 'struct' }).versions, 2);
});

test('prefer the original defining module and never guess a Preview source for ambiguous moves', () => {
  const now = factory(false, false);
  const direct = factory(false, true);
  const another = { ...direct, definingModule: forms + '/internal/old', source: 'std/forms/internal/old.te' };
  const match = preview => standardItem('createField', preview, [now], scope()).variants[0];
  assert.deepEqual(match([direct, another]), { ...now, versions: 2 });
  const exact = { ...now, line: 109 };
  assert.deepEqual(match([direct, exact]), { ...now, versions: 3, previewSource: now.source, previewLine: 109 });
});
