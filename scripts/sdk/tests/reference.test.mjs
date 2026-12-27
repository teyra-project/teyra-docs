import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { noteFor, readNotes } from '../annotations.mjs';
import { apiHref, compatibilityList, readCatalog, variantId, parameterNames } from '../site-api.mjs';
import { typeIndex, typeList, callForm, importFor } from '../call-examples.mjs';
import { probe, probeSource } from '../probes.mjs';
import { highlight, inline, sourceLocation, typedSample } from '../render-calls.mjs';
import { readable } from '../test-examples.mjs';
import { find, issueMatch } from '../assets/search.mjs';
import { signatureShape } from '../catalog.mjs';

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
  const mapper = typedSample(call('std/types', 'mapRecord').probe);
  assert.match(mapper, /struct ItemRecord/);
  assert.match(mapper, /fn IdentityMapper\.map/);
  assert.match(mapper, /mapRecord<ItemRecord, ItemRecord, IdentityMapper>/);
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
  assert.equal(sourceLocation('std/net/client.te', 43), 'std/net/client.te:43');
  assert.equal(sourceLocation(null, 0), '');
  for (const path of ['/home/user/project.te', '../client.te', 'std/../private.te', 'C:\\local.te']) {
    assert.throws(() => sourceLocation(path, 1), /relative SDK/);
  }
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

test('pasted API paths, call syntax, field types and nested generics select the named export', () => {
  const make = (name, kind) => [name, kind, 'item-' + name, [[3, 1, '']]];
  const modules = [
    ['std/text', [make('graphemeCount', 'function'), make('other', 'function')]],
    ['std/ui/kit/controls', [make('CheckboxGroup.disabled', 'field')]],
    ['native/android/JNI', [make('javaLong', 'method')]],
  ];
  const details = [
    [[['Считает графемы', 'fn graphemeCount(text: &string): Result<int, string>', 'text']],
     [['Use graphemeCount()', 'fn other(): Result<int,string>', '']]],
    [[['', 'CheckboxGroup.disabled: bool = false']]],
    [[['Call Java (I)J', 'fn javaLong(): i64', '']]],
  ];
  const search = query => find(modules, details, { query });
  for (const query of ['std/text.graphemeCount', 'std/text#graphemeCount',
    'std/text::graphemeCount', 'std/text#item-graphemeCount', 'graphemeCount()', 'graphemeCount(label)']) {
    assert.equal(search(query)[0]?.[1], 'graphemeCount', query);
  }
  assert.equal(search('std/ui/kit/controls#CheckboxGroup.disabled bool')[0]?.[1], 'CheckboxGroup.disabled');
  assert.deepEqual(search('Result<int, string>'), search('Result<int,string>'));
  assert.equal(search('Result<int, string>').length, 2);
  assert.deepEqual(search('СЧИТАЕТ'), search('считает'));
  assert.equal(search('(I)J')[0]?.[1], 'javaLong');
  assert.equal(find(modules, null, { query: 'std/text.graphemeCount()' })[0][1], 'graphemeCount');
});

test('empty, named, positional and nested arguments pick the matching overload, including optional parameters', () => {
  const variants = [[3, 3, 'simple', ''], [2, 1, 'connect', 'connect'], [2, 2, 'two', 'send,options?']];
  const modules = [['std/forms', [['Field.bind', 'method', 'item-Field.bind', variants]]]];
  const details = [[[[
    'See bind(connect)', 'fn Field<T>.bind(self: &Self): Binding<T>', '',
  ], [
    'Connect a widget', 'fn Field<T>.bind<R>(self: &Self, connect: fn(T, fn(T): void): R): R', 'connect',
  ], [
    'Connect with options', 'fn Field<T>.bind(self: &Self, send: Handler, options: Config = {}): R', 'send,options?',
  ]]]];
  const anchor = (query, version, target) => find(modules, details, { query, version, target })[0]?.[2];
  assert.equal(anchor('Field.bind'), 'item-Field.bind');
  assert.equal(anchor('Field.bind()'), 'simple');
  assert.equal(find(modules, null, { query: 'Field.bind(connect)' })[0][2], 'connect');
  assert.equal(anchor('std/forms#Field.bind(connect)'), 'connect');
  assert.equal(anchor('bind(connect)'), 'connect');
  assert.equal(anchor('bind(send)'), 'two');
  assert.equal(anchor('bind(build(a, b))'), 'connect');
  assert.equal(anchor('Field.bind(handler, { label: "a,b" })'), 'two');
  assert.equal(anchor('Field.bind connect'), 'connect');
  assert.equal(anchor('bind(handler)', 2, 2), 'two');
  assert.equal(anchor('bind()', 1, 1), 'simple');
  assert.equal(anchor('bind(connect)', 1, 2), 'simple');
  assert.equal(anchor('bind(connect)', 2, 4), undefined);
});

test('the SDK index omits receivers and distinguishes optional parameters from required ones', () => {
  const { i } = call('std/forms', 'Field.bind');
  assert(i.variants.some(v => parameterNames(v) === ''));
  assert(i.variants.some(v => parameterNames(v) === 'connect'));
  const { i: reaction } = call('std/reactivity', 'reaction');
  assert(reaction.variants.some(v => parameterNames(v) === 'run,name?,scope?'));
  assert.equal(parameterNames({ kind: 'field', signature: 'Widget.enabled: bool' }), null);
});

test('Preview matching tolerates wrapping and comments without changing the meaning of an overload', () => {
  const release = 'export fn run(url:&string,limit:int=3):Result<bool,string>';
  assert.equal(signatureShape(release),
    signatureShape('export fn run(\n    url: &string, // optional override\n    limit: int = 3\n): Result<bool, string>'));
  assert.notEqual(signatureShape(release), signatureShape(release.replace('=3', '=4')));
  assert.notEqual(signatureShape('fn f(v: &mut T)'), signatureShape('fn f(v: &mutT)'));
  assert.notEqual(signatureShape('fn f(v: string = "a b")'), signatureShape('fn f(v: string = "ab")'));
  assert.notEqual(signatureShape('fn f(v: string = "a//b")'), signatureShape('fn f(v: string = "a//c")'));
});

test('overload notes prefer exact parameter lists and follow re-exports', () => {
  const dir = mkdtempSync(join(tmpdir(), 'teyra-overloads-'));
  const file = join(dir, 'scopes.txt');
  try {
    writeFileSync(file, [
      '[std/forms]', 'Field.bind | Все | General', 'Field.bind() | По умолчанию | Default',
      'Field.bind(connect) | С обработчиком | With handler',
      'Field.bind(connect)@connect=fn(T,int):U | По индексу | Indexed',
      'Field.bind(connect,flags?)@connect=T%7Cnull | Nullable RU | Nullable',
      'Field.bind(connect,flags?)@flags=bool@connect=T%7Cnull | Оба | Both',
      '*.bind(connect,flags?) | Параметры | With flags', '*.bind | Метод | Any owner',
    ].join('\n'));
    const rules = readNotes(dir);
    const note = (owner, ...params) => noteFor(rules, { path: 'std/ui' }, { name: 'Input.bind' }, {
      definingModule: 'std/forms', importName: owner + '.bind',
      call: { owner, params: [{ name: 'self' }, ...params] },
    }).en;
    assert.equal(note('Field'), 'Default');
    assert.equal(note('Field', { name: 'connect' }), 'With handler');
    assert.equal(note('Field', { name: 'connect', type: 'fn(T, int): U' }), 'Indexed');
    const nullable = { name: 'connect', type: 'T | null' };
    assert.equal(note('Field', nullable, { name: 'flags', type: 'int', default: 0 }), 'Nullable');
    assert.equal(note('Field', nullable, { name: 'flags', type: 'bool', default: false }), 'Both');
    assert.equal(note('Field', { name: 'other' }), 'General');
    assert.equal(note('Other', { name: 'connect' }, { name: 'flags', default: false }), 'With flags');
    assert.equal(note('Other'), 'Any owner');
    for (const selector of ['open(x,)', 'open(,x)', 'open(x, y)', 'open((x))', 'open(', '*()',
      'open(x)@y=int', 'open(x)@x=', 'open(x)@x=int@x=bool', 'open@x=bool']) {
      writeFileSync(file, '[std/app]\n' + selector + ' | Неверно | Invalid\n');
      assert.throws(() => readNotes(dir), /Invalid selector/, selector);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('equally specific typed notes fail instead of depending on file order', () => {
  const dir = mkdtempSync(join(tmpdir(), 'teyra-tie-'));
  try {
    writeFileSync(join(dir, 'sdk.txt'), [
      '[std/demo]', 'add(x,y)@x=int | Первое | First', 'add(x,y)@y=int | Второе | Second',
    ].join('\n'));
    const variant = { call: { params: [{ name: 'x', type: 'int' }, { name: 'y', type: 'int' }] } };
    assert.throws(() => noteFor(readNotes(dir), { path: 'std/demo' }, { name: 'add' }, variant),
      /Ambiguous notes for std\/demo#add\(x,y\) at sdk.txt:2 and sdk.txt:3/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('exact paths, case-sensitive twins and dotted platform modules resolve to the right anchor', () => {
  const entry = (name, type = 'function') => [name, type, 'item-' + name, [[3, 1, '']]];
  const data = [
    ['std/bytes', [entry('ByteParts', 'struct'), entry('byteParts')]],
    ['std/mock', [entry('linux.open'), entry('open')]],
    ['std/mock.linux', [entry('open'), entry('Channel.read')]],
  ];
  const first = query => find(data, null, { query })[0]?.slice(0, 2);
  assert.deepEqual(first('std/mock.linux'), ['std/mock.linux', null]);
  for (const separator of ['.', '#', '#item-', '::']) {
    assert.deepEqual(first('std/mock.linux' + separator + 'open'), ['std/mock.linux', 'open']);
    assert.deepEqual(first('std/mock.linux' + separator + 'Channel.read(fd)'), ['std/mock.linux', 'Channel.read']);
  }
  assert.deepEqual(first('std/mock#linux.open'), ['std/mock', 'linux.open']);
  for (const spelling of ['byteParts', 'ByteParts']) {
    assert.equal(first(spelling)?.[1], spelling);
    assert.equal(first('std/bytes#' + spelling)?.[1], spelling);
  }
  assert.equal(find(data, null, { query: 'BYTEPARTS' }).length, 2);
  assert.equal(first('std/missing#open'), undefined);
});

test('search supports every dotted module and every case collision in the real catalog', () => {
  const entry = item => [item.name, item.variants[0].kind, item.name, [[3, 1, '']]];
  for (const m of catalog.modules) {
    const symbols = m.api.map(entry);
    const names = new Set();
    const overlap = new Set();
    for (const item of m.api) {
      const folded = item.name.toLowerCase();
      if (names.has(folded)) overlap.add(folded);
      names.add(folded);
    }
    for (const [name] of symbols) {
      if (!m.path.includes('.') && !overlap.has(name.toLowerCase())) continue;
      const query = m.path + '#' + name;
      const hit = find([[m.path, symbols]], null, { query })[0];
      assert.equal(hit?.[1], name, query);
    }
  }
});

test('typed examples define their record shapes and require real transport contracts', () => {
  const field = typedSample(call('std/forms', 'RecordForm.setValues').probe);
  assert.match(field, /struct ProfileFields \{\n    id: Field<string>;/);
  assert.match(field, /struct ProfileValues \{\n    id: string;/);
  const transport = typedSample(call('std/mail', 'smtpSend').probe);
  assert.match(transport, /import \{.*SmtpTransport.*\} from "std\/mail";/);
  assert.match(transport, /fn example<T: SmtpTransport>\(/);
  assert.match(transport, /smtpSend<T>\(transport, clientName, envelope\)/);
  for (const source of [field, transport]) assert.doesNotMatch(source, /Demo[A-Z]|panic\(|type check only/);
  assert.throws(() => typedSample({ name: 'x', source: 'fn checkx(s: DemoFutureFixture) {}', imports: [] }),
    /No reader example/);
});

test('a public form example never asks the Preview reader to import an internal control', () => {
  const { probe } = call('std/forms', 'step');
  const code = typedSample(probe);
  assert.match(code, /import \{ step, FormControl \} from "std\/forms";/);
  assert.doesNotMatch(code, /\/internal\//);
  assert.match(code, /form: dyn FormControl/);
});

test('the Preview warning follows the selected overload and disappears when filtering to main', () => {
  const row = [['std/demo', [['draw', 'function', 'item-draw', [
    [3, 1, 'short', 'view'], [3, 1, 'long', 'view,size', 1],
  ]]]]];
  const lookup = (query, version) => find(row, null, { query, version })[0];
  assert.equal(lookup('std/demo#draw(view)', 1)[4], undefined);
  assert.equal(lookup('std/demo#draw(view,size)', 1)[4], 'preview-error');
  assert.equal(lookup('std/demo#draw(view,size)', 2)[4], undefined);
  assert.equal(lookup('draw(view,size)')[4], 'preview-error');
});

test('compatibility filters combine a qualified name or reason with the checked platform', () => {
  const text = 'std/ui/router Link(to) Проверка ссылки aarch64-apple-macosx14.0 std/ui/router:55:57';
  assert(issueMatch(text, 'macOS', 'Std/UI/router#link', 'macOS'));
  assert(issueMatch(text, 'macOS', 'ссылки  55:57', ''));
  assert(!issueMatch(text, 'macOS', 'Link', 'iOS'));
  assert(!issueMatch(text, 'macOS', 'useLink', ''));
  assert(issueMatch(text, 'macOS', '', ''));
});

test('compatibility groups show a shared reason once, keep exact anchors and classify Android separately', () => {
  const { m, i, v } = call('std/text', 'split', v => v.call.params.length === 2);
  const data = new Map(i.variants.map(variant => [variant, { readers: { preview: {
    ref: 'v0.106.0-preview.6', target: 'aarch64-linux-android33', passed: false,
    location: 'std/system/android/notifications:167:12',
  } } }]));
  const html = compatibilityList('ru', { modules: [m] }, { data });
  assert(!html.includes('data-platform="Linux"'));
  assert.equal(html.split('data-platform="Android"').length - 1, i.variants.length);
  assert.equal(html.split('<div data-cause>').length - 1, 1);
  assert(html.includes('withJNIHost'));
  assert(html.includes('#' + variantId(m, i, v)));
  assert(html.includes('data-issue-filter hidden'));
  data.get(v).readers.preview.location = 'std/unknown:1:1';
  assert.throws(() => compatibilityList('en', { modules: [m] }, { data }), /Missing Preview explanation/);
});
