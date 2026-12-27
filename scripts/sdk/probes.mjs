import { callForm, isFunction, typeIndex, publicType, paramPrefix } from './call-examples.mjs';
import { createHash } from 'node:crypto';

const triples = [
  'aarch64-apple-macosx14.0', 'x86_64-apple-macosx14.0', 'aarch64-unknown-linux-gnu', 'x86_64-unknown-linux-gnu',
  'aarch64-pc-windows-msvc', 'x86_64-pc-windows-msvc', 'aarch64-apple-ios16.0-simulator', 'x86_64-apple-ios16.0-simulator',
  'aarch64-linux-android33', 'x86_64-linux-android33', 'wasm32-unknown-unknown', 'wasm32-wasip1',
];

function selectTarget(mask, path) {
  // Off-platform stubs can have exactly the same signature as the adapter.
  // Prefer the actual implementation whenever this variant contains both.
  const platform = path.match(/(?:^|[./])(linux|windows|ios|android)(?:[./]|$)/)?.[1];
  if (platform === 'linux' && (mask & 8)) return 'x86_64-unknown-linux6.1-gnu';
  if (platform === 'windows' && (mask & 32)) return 'x86_64-pc-windows10.0-msvc';
  if (platform === 'ios' && (mask & 64)) return triples[6];
  if (platform === 'android' && (mask & 256)) return triples[8];
  const index = [0, 1, 3, 2, 5, 4, 6, 7, 8, 9, 11, 10].find(i => mask & (1 << i));
  if (index === undefined) throw new Error('No target for ' + mask);
  return triples[index];
}

const scalar = new Set(['Self','Result','auto','null','true','false','never','void','int','float','bool','string']);

// Checks must instantiate generics, otherwise the compiler can leave their
// bodies unchecked. These choices apply only to the isolated type check.
function instantiate(item, v, module) {
  const generic = new Map();
  for (const name of [...(v.call.ownerTypes ?? []), ...v.call.generics]) {
    generic.set(name, ['K', 'Key', 'E', 'U', 'VError', 'Err', 'Error'].includes(name) ? 'string' : 'int');
  }
  if (v.call.builtin) {
    generic.set('auto', 'int');
    generic.set('Source', 'int');
  }
  const path = v.definingModule ?? module.path;
  const name = item.name;
  const set = obj => { for (const [key, val] of Object.entries(obj)) generic.set(key, val); };
  if (path === 'std/math' && /^(isFinite|isNaN|trunc|floor|ceil|round)$/.test(name)) set({ T: 'float' });
  if (path === 'std/collections' && name === 'len') set({ T: 'string' });
  if (path === 'std/testing') {
    if (/toBe(True|False)$/.test(name)) set({ T: 'bool' });
    if (name.endsWith('toBeNull')) set({ T: '(int | null)' });
    if (/toBe(Ok|Err)$/.test(name)) set({ T: 'Result<int, string>' });
    if (/toContain|toHaveLength/.test(name)) set({ T: 'string' });
  }
  if (path === 'std/collections' && v.signature.includes(' is U')) set({ T: '(int | string)' });
  if (path === 'std/iterators') set({ S: 'ArrayIterator<int>', O: 'ArrayIterator<string>' });
  if (path === 'std/types') {
    if (name === 'tryView') set({ Target: 'DemoRecord', Source: 'dyn DemoView' });
    if (name === 'mapFields') set({ T: 'DemoRecord' });
    if (name === 'mapRecord') set({ S: 'DemoRecord', R: 'DemoRecord', M: 'DemoMapper' });
    if (name === 'zipRecord') set({ A: 'DemoRecord', B: 'DemoRecord', R: 'DemoRecord', M: 'DemoZipper' });
  }
  if (path === 'std/reactivity') {
    if (name === 'reaction') set({ R: 'Result<null, string>' });
    if (name === 'Event.emit' && v.call.params.length === 1) set({ T: 'null' });
    if (v.signature.includes('F<_>')) set({ F: 'Event' });
    if (/patch/i.test(name)) set({ T: 'DemoRecord', P: 'DemoRecord' });
  }
  if (path.startsWith('std/forms') || path === 'std/ui/forms' || path === 'std/ui/kit/form') {
    set({ S: 'DemoForm', V: 'DemoForm', F: 'DemoFields', Owner: 'DemoForm', I: 'Field<int>' });
    if (/^(?:TextForm|FormErrors)\./.test(name)) set({ T: 'DemoForm', F: 'DemoForm' });
    if (path === 'std/ui/forms') {
      set({ T: 'DemoForm' });
      if (/editors?/i.test(name)) set({ F: 'DemoEditors' });
      if (name === 'TextForm.changed') set({ P: 'DemoForm' });
    }
    if (/^(BoundForm|BoundKitForm)\./.test(name)) set({ M: 'Form<DemoForm>' });
    if (name === '_bind') set({ M: 'Field<int>' });
    if (/Value|Errors|selectedFieldCount/.test(name)) set({ P: /Errors/.test(name) ? 'DemoErrors' : 'DemoForm' });
    if (name === 'form') set({ '_Values': 'DemoValues' });
  }
  if (path.startsWith('std/orm')) set({ E: 'DemoRow', Entity: 'DemoRow', Child: 'DemoRow', Parent: 'DemoRow' });
  if (name === 'entitySchema') set({ T: 'DemoRow' });
  if (path.startsWith('std/schema') || path.startsWith('std/graphql')) set({ T: 'DemoRecord', Owner: 'DemoRecord' });
  if (path === 'std/tuples') set({ L: 'types[int, string]' });
  if (path === 'std/net/tcp') set({ _Descriptor: 'u64' });
  for (const [, key, type] of v.signature.matchAll(/\bconst\s+(\w+)\s*:\s*(\w+)/g)) {
    generic.set(key, type === 'usize' ? '0' : key === 'Name' ? '"Record"' : '"id"');
  }
  for (const [, key, trait] of v.signature.matchAll(/\b(\w+)\s*:\s*(\w+Transport|Allocator|OtpReplayGuard)\b/g)) {
    if (!generic.has(key)) continue;
    generic.set(key, ({
      Allocator: 'FixedAllocator', OtpReplayGuard: 'OtpReplayCache', LdapTransport: 'LdapTcpTransport',
      AmqpTransport: 'AmqpTcpTransport', MqttTransport: 'MqttTcpTransport',
    })[trait] ?? 'Demo' + trait);
  }
  return text => text.replace(/\b[A-Za-z_]\w*\b/g, id => generic.get(id) ?? id).replaceAll('DemoValues<DemoForm>', 'DemoForm');
}

export function probe(module, item, variant, typeOf) {
  const plan = callForm(module, item, variant);
  const bind = instantiate(item, variant, module);
  const types = new Map();
  const need = (from, sym, local = sym) => types.set(local, [from, sym]);
  const words = text => {
    for (const name of text.match(/[A-Za-z_]\w*/g) ?? []) {
      if (scalar.has(name) || !/^[A-Z]/.test(name)) continue;
      const reference = typeOf(module, variant, name);
      if (reference) need(reference[0], reference[1], name);
    }
  };
  if (plan.op) need(module.path, 'Path');
  else if (plan.type || !plan.receiver) need(module.path, plan.symbol);
  const params = plan.inputs.map(input => {
    const type = bind(input.type);
    words(type);
    const dynamic = variant.call.contract && input.receiver ? 'dyn ' : '';
    const stored = module.path === 'std/memory' && /^ownedRef(Mut)?$/.test(item.name);
    const prefix = (plan.wait && input.mode === 'read') || stored ? '' : paramPrefix[input.mode];
    return input.name + ': ' + prefix + dynamic + type;
  });
  if (plan.error) words(bind(plan.error));
  const out = plan.error ? ': Result<null, ' + bind(plan.error) + '>' : '';
  const code = bind(plan.code);
  if (module.path === 'std/iterators' && (params.join() + code).includes('ArrayIterator<')) need('std/collections', 'ArrayIterator');
  if (params.join().includes('DemoFields') || item.name === '_bind') need('std/forms', 'Field');
  if (params.join().includes('DemoEditors')) need('std/ui/forms', 'Editor');
  if (params.join().includes('Form<DemoForm>') && /Bound/.test(item.name)) need('std/forms', 'Form');
  if (params.join().includes('DemoMysqlTransport')) need('std/db/mysql', 'MysqlTransportFailure');
  words(code.split('(')[0]);
  const name = createHash('sha256').update(JSON.stringify([module.path, item.name, variant.signature, variant.mask, code])).digest('hex').slice(0, 20);
  const declaration = (plan.wait ? 'async ' : '') + 'fn check' + name + '(' + params.join(', ') + ')' + out;
  const body = '    ' + code.replaceAll('\n', '\n    ') + (plan.error ? '\n    return Ok(null);' : '');
  // Keep the structural test of the defining module independent from the
  // public imports verified by the reader compiler pass.
  const imports = [...types];
  const readerImports = imports.map(([key, pair]) => [key, publicType(module, variant, pair)]);
  return { name, module: module.path, symbol: item.name, target: selectTarget(variant.mask, module.path), imports, readerImports,
    source: declaration + ' {\n' + body + '\n}', signature: variant.signature };
}

export function* allProbes(catalog) {
  const typeOf = typeIndex(catalog);
  for (const module of catalog.modules) {
    for (const item of module.api) {
      for (const v of item.variants) if (isFunction(v)) yield probe(module, item, v, typeOf);
    }
  }
}

export function probeSource(calls) {
  const imports = new Map();
  const locals = new Set();
  for (const entry of calls) {
    for (const [local, [path, name]] of entry.imports) {
      if (locals.has(local)) continue;
      locals.add(local);
      if (!imports.has(path)) imports.set(path, new Set());
      imports.get(path).add(name === local ? name : name + ' as ' + local);
    }
  }
  const lines = [...imports].map(([path, names]) =>
    'import { ' + [...names].sort().join(', ') + ' } from "' + path + '";');
  const bodies = calls.map(c => c.source).join('\n');
  const setup = Object.entries(samples).filter(([name]) => bodies.includes(name)).map(([, value]) => value);
  return [...lines, '', ...setup, bodies, 'fn main() {}', ''].join('\n');
}

function transport(name, methods) {
  const type = 'Demo' + name + 'Transport';
  return 'struct ' + type + ' {}\n' + methods.map(([method, extra, returns]) =>
    'export fn ' + type + '.' + method + '(self: &mut Self' + (extra ? ', ' + extra : '') +
    '): Result<' + returns + ', ' + name + 'Error> { panic("type check only"); }').join('\n');
}

// No transport is opened. These structural witnesses are used by check only.
const commands = [
  ['connect', '', 'null'], ['send', 'data: &string', 'null'], ['readLine', '', 'string'],
];
const samples = {
  DemoRecord: '@derive(Schema) struct DemoRecord { id: int; }',
  DemoEditors: 'struct DemoEditors { id: Editor; }',
  DemoRow: 'entity DemoRow { id: int; label: string; }',
  DemoMapper: 'struct DemoMapper {}\nexport fn DemoMapper.map(self: &Self, value: &int): int => value;',
  DemoZipper: 'struct DemoZipper {}\nexport fn DemoZipper.map(self: &Self, a: &int, b: &int): int => a + b;',
  DemoView: 'interface DemoView { identity(self: &Self): int; }\nexport fn DemoRecord.identity(self: &Self): int => self.id;',
  DemoFields: 'struct DemoFields { id: Field<string>; }',
  DemoForm: 'struct DemoForm { id: string; }',
  DemoErrors: 'struct DemoErrors { id: string[]; }',
  DemoMysqlTransport: [
    'struct DemoMysqlTransport {}',
    'export fn DemoMysqlTransport.read(self: &mut Self, maxBytes: int): Result<u8[], MysqlTransportFailure> { panic("type check only"); }',
    'export fn DemoMysqlTransport.write(self: &mut Self, bytes: &u8[]): Result<null, MysqlTransportFailure> { panic("type check only"); }',
  ].join('\n'),
  DemoPop3Transport: transport('Pop3', commands),
  DemoSmtpTransport: transport('Smtp', [commands[1], ['receive', '', 'string']]),
  DemoImapTransport: transport('Imap', [...commands, ['readExact', 'count: int', 'string']]),
  DemoFtpControlTransport: transport('Ftp', commands).replaceAll('DemoFtpTransport', 'DemoFtpControlTransport'),
  DemoFtpDataTransport: transport('Ftp', [['connect', 'host: &string, port: int', 'null']]).replaceAll('DemoFtpTransport', 'DemoFtpDataTransport'),
};
