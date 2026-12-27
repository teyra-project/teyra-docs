// The reference and check-calls use the same call builder. The input is the
// parsed declaration, never a split on ',' (which breaks callbacks and tuples).
import { createHash } from 'node:crypto';

export const paramPrefix = { read: '&', write: '&mut ', move: '&move ', value: '' };
export const isFunction = entry => entry.kind === 'function' || entry.kind === 'method';
export const originKey = (module, item, variant) =>
  (variant.definingModule ?? module.path) + '#' + (variant.importName ?? item.name);
export const callKey = (module, item, variant) =>
  createHash('sha256').update(JSON.stringify([
    originKey(module, item, variant), variant.signature, variant.mask,
  ])).digest('hex').slice(0, 24);

// Both handwritten overload notes and the search index use the public call shape.
export function parameterNames(variant) {
  const params = variant.call?.params;
  if (!params) return null;
  const skip = variant.call.owner && params[0]?.name === 'self' ? 1 : 0;
  return params.slice(skip).map(p => p.name + (p.default != null ? '?' : '')).join(',');
}

const lowerFirst = word => word.replace(/^[A-Z]+(?=[A-Z][a-z]|\d|$)|^[A-Z]/, m => m.toLowerCase());
const reserved = new Set([
  'type', 'self', 'match', 'if', 'else', 'async', 'fn', 'let', 'const', 'import',
  'true', 'false', 'null', 'for', 'return', 'as', 'in', 'while', 'dyn', 'unsafe',
  'export', 'test', 'await', 'struct', 'enum', 'new', 'interface', 'macro', 'defer', 'operator',
]);

function variable(word, used) {
  const original = reserved.has(word) ? word + 'Value' : word === '_' ? 'input' : word;
  let current = original;
  let i = 1;
  while (used.has(current)) current = original + ++i;
  used.add(current);
  return current;
}

export function typeList(text) {
  const fields = [];
  let start = 0;
  let depth = 0;
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (quote === c) quote = '';
    } else if ('"\''.includes(c)) quote = c;
    else if ('(<[{'.includes(c)) depth++;
    else if (')>]}'.includes(c) && text[i - 1] !== '-') depth--;
    else if (depth === 0 && c === ',') {
      fields.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  if (start < text.length) fields.push(text.slice(start).trim());
  return fields;
}

export const typeArgs = names => names.length ? '<' + names.join(', ') + '>' : '';

export function propertyFor(name, call) {
  const parts = name.match(/\.(get|set)_([a-zA-Z]\w*)$/);
  if (parts && call.params[0]?.name === 'self') {
    return { read: parts[1] === 'get', name: parts[2] };
  }
}

export function callForm(module, item, variant) {
  const call = variant.call;
  const symbol = item.name.split('.')[0];
  const member = item.name.split('.').at(-1);
  const method = call.owner && call.params[0]?.name === 'self';
  const array = call.arrayMethod || module.path === 'std/collections' && call.params[0]?.name === 'self';
  const receiver = Boolean(method || array);
  const property = propertyFor(item.name, call);
  const op = ['/', '=='].includes(item.name);
  const type = call.owner ? symbol + typeArgs(call.ownerTypes) : '';
  const params = property ? call.params.slice(0, property.read ? 1 : 2) : call.params;
  const used = new Set([symbol, ...params.filter(p => p.name !== 'self').map(p => p.name)]);
  const inputs = params.map((p, i) => {
    let name = p.name;
    if (name === 'self') name = variable(array ? 'items' : method ? lowerFirst(symbol) : 'source', used);
    else if (name === '_' || reserved.has(name) || name === symbol) name = variable(name, used);
    return { ...p, name, param: p.name, type: p.type.replace(/\bSelf\b/g, type || 'Self'), receiver: receiver && !i };
  });
  const result = call.result.replace(/\bSelf\b/g, type || 'Self');
  const args = inputs.slice(receiver ? 1 : 0).map(p => p.name);
  const target = receiver ? inputs[0].name + '.' : call.owner ? type + '.' : '';
  // An operator is used between operands. Tracked accessors receive projection
  // keys from the compiler and should be shown as ordinary property accesses.
  let expression;
  if (op) expression = args[0] + ' ' + item.name + ' ' + args[1];
  else if (property) expression = target + property.name + (property.read ? '' : ' = ' + args[0]);
  else {
    const generics = array ? '' : module.path === 'std/tuples' ? '<auto, 0>' : typeArgs(call.generics);
    const head = target + member + generics;
    expression = (call.unsafe ? 'unsafe ' : '') + head + '(' + args.join(', ') + ')';
    if (expression.length > 78 && args.length > 1) {
      expression = (call.unsafe ? 'unsafe ' : '') + head + '(\n    ' + args.join(',\n    ') + '\n)';
    }
  }
  const future = /^Future\s*<([\s\S]+)>$/.exec(result);
  const wait = Boolean(call.async || future);
  const returned = future?.[1].trim() ?? result;
  const resultArgs = /^Result\s*<([\s\S]+)>$/.exec(returned);
  const [ok, error] = resultArgs ? typeList(resultArgs[1]) : [];
  let rhs = wait ? 'await ' + expression : expression;
  if (error) rhs = (wait || op ? '(' + rhs + ')' : rhs) + '?';
  const produces = !['void', 'never'].includes(returned) && ok !== 'null' && !(property && !property.read);
  const label = variable('result', used);
  let code = (produces ? 'const ' + label + ' = ' : '') + rhs + ';';
  if (module.path === 'std/memory' && /^ownedRef(Mut)?$/.test(member)) {
    code = 'let owner = value;\nconst result = ' + member + '(owner);';
  }
  return { symbol, member, op, type, inputs, property, receiver, result, returned, wait, ok, error, expression, code };
}

export function importFor(module, item, variant) {
  const owner = item.name.split('.')[0];
  if (!/^[A-Za-z_]\w*$/.test(owner)) {
    return module.path === 'std/pathlib' ? 'import { Path } from "std/pathlib";' : '';
  }
  if (variant.call?.arrayMethod || module.path === 'std/collections' && variant.call?.params[0]?.name === 'self') return '';
  return 'import { ' + owner + ' } from "' + module.path + '";';
}

// A parameter may come from another file inside the same public package.
// Prefer a facade export only when the identity and target both match.
export function publicType(m, v, pair) {
  if (!pair || !pair[0].includes('/internal/') || m.path.includes('/internal/')) return pair;
  const [origin, name] = pair;
  const item = m.api?.find(entry => entry.variants.some(type =>
    ['struct', 'type', 'enum', 'entity', 'interface'].includes(type.kind) &&
    type.definingModule === origin && (type.importName ?? entry.name) === name &&
    (type.mask & v.mask) === v.mask));
  return item ? [m.path, item.name] : pair;
}

export function typeIndex(catalog) {
  const types = new Map();
  const sources = new Map();
  const paths = new Map(catalog.modules.map(m => [m.path, m]));
  for (const m of catalog.modules) {
    const local = new Set();
    for (const item of m.api) {
      for (const v of item.variants) {
        if (!['struct', 'type', 'interface', 'enum', 'entity'].includes(v.kind)) continue;
        local.add(item.name);
        if (!sources.has(item.name)) sources.set(item.name, new Set());
        sources.get(item.name).add(v.definingModule ?? m.path);
      }
    }
    types.set(m.path, local);
  }
  return (m, v, type) => {
    if (v.call?.generics.includes(type) || v.call?.ownerTypes?.includes(type)) return null;
    if (type === 'Self' && v.call?.owner) type = v.call.owner;
    const origin = v.definingModule ?? m.path;
    // A facade can export a name also used by a different local type.
    // Prefer that facade only when both actually refer to the same type.
    if (types.get(origin)?.has(type)) {
      const exposed = paths.get(m.path)?.api.find(entry => entry.name === type);
      const name = exposed?.variants.find(e => (e.definingModule ?? m.path) === origin && (v.mask & e.mask));
      if (name) return [m.path, type];
      const alias = m.api.find(entry => entry.variants.some(e =>
        e.definingModule === origin && e.importName === type && (v.mask & e.mask)));
      return alias ? [m.path, alias.name] : [origin, type];
    }
    const ref = paths.get(origin)?.typeImports?.find(([name, , , mask]) => name === type && (v.mask & mask));
    if (ref) return [ref[1], ref[2]];
    if (types.get(m.path)?.has(type)) return [m.path, type];
    const possible = sources.get(type);
    if (possible?.size === 1) {
      const [path] = possible;
      if (types.get(path)?.has(type)) return [path, type];
    }
    return null;
  };
}
