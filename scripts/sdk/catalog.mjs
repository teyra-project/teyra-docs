import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { readSyntaxPackages } from './syntax-index.mjs';
import { intrinsicAliases, intrinsics, unbacked } from './intrinsics.mjs';

export const targets = [
  ['macos', 'aarch64', 'macOS arm64'], ['macos', 'x86_64', 'macOS x64'],
  ['linux', 'aarch64', 'Linux arm64'], ['linux', 'x86_64', 'Linux x64'],
  ['windows', 'aarch64', 'Windows arm64'], ['windows', 'x86_64', 'Windows x64'],
  ['ios', 'aarch64', 'iOS arm64'], ['ios', 'x86_64', 'iOS simulator x64'],
  ['android', 'aarch64', 'Android arm64'], ['android', 'x86_64', 'Android x64'],
  ['wasm', 'wasm32', 'WebAssembly'], ['wasi', 'wasm32', 'WASI'],
];
const allTargets = (1 << targets.length) - 1;
const operatingSystems = ['macos', 'ios', 'android', 'linux', 'windows', 'wasi'];
const fields = ['', 'owns ', 'borrow ', 'borrow mut ', 'shared ', 'weak ', 'borrows '];
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

const modes = ['value', 'read', 'write', 'move'];

function callable(crop, [owner, ownerTypes, types, args, result, borrows, asynchronous, unsafe, native]) {
  return {
    ...(owner ? { owner: crop(owner), ownerTypes: ownerTypes.map(crop) } : {}),
    generics: types.map(crop),
    params: args.map(([name, mode, type, initial]) => ({
      name: crop(name), mode: modes[mode], type: crop(type),
      ...(initial ? { default: crop(initial) } : {}),
    })),
    result: result ? crop(result) : 'void',
    ...(borrows ? { borrows: crop(borrows) } : {}),
    ...(asynchronous ? { async: true } : {}),
    ...(unsafe ? { unsafe: true } : {}),
    ...(native ? { native: true } : {}),
  };
}

// Only a contiguous block of /// comments belongs to the declaration.
// Read just those lines, not the entire prefix of a potentially large module.
function comment(bytes, start) {
  const lines = [];
  let end = bytes.lastIndexOf(10, start - 1);
  if (!start || end < 0 || bytes.subarray(end + 1, start).toString().trim()) return '';
  while (end > 0) {
    const prev = bytes.lastIndexOf(10, end - 1);
    const line = bytes.subarray(prev + 1, end).toString().trim();
    if (!line.startsWith('///') || line.startsWith('////')) break;
    lines.unshift(line.slice(3).replace(/^ /, ''));
    end = prev;
  }
  return lines.join('\n');
}

function declarationsText(bytes, [kind, nameRange, exported, mask, start, end, line, detail]) {
  const crop = ([a, b]) => bytes.subarray(a, b).toString('utf8');
  if (kind === 'import') {
    const [from, bindings] = detail;
    return { kind, from, exported, mask, bindings: bindings.map(([original, alias]) => [crop(original), crop(alias)]) };
  }
  const member = crop(nameRange);
  const call = ['function', 'method'].includes(kind) ? callable(crop, detail) : undefined;
  const owner = call?.owner;
  const name = owner ? owner + '.' + member : member;
  let signature = crop([start, end]).trim();
  const members = new Map();
  if (kind === 'struct' || kind === 'entity') {
    // Keep attributes, generics and public field defaults from the parsed source.
    const head = signature.slice(0, signature.indexOf('{')).trimEnd();
    const publicFields = detail.map(([fieldName, type, initial, role]) => (
      '    ' + fields[role] + crop(fieldName) + ': ' + crop(type)
      + (initial ? ' = ' + crop(initial) : '') + ';'
    ));
    signature = publicFields.length > 0 ? head + ' {\n' + publicFields.join('\n') + '\n}' : head + ' { }';
    for (const field of publicFields) {
      const simple = field.trim().slice(0, field.indexOf(':') - 4).split(/\s+/).at(-1);
      members.set(simple, { kind: 'field', signature: name + '.' + field.trim().replace(/;$/, '') });
    }
  } else if (kind === 'enum') {
    for (const [memberName, type, constant] of detail) {
      const key = crop(memberName);
      let declaration = name + '.' + key;
      if (type) declaration += '(' + crop(type) + ')';
      if (constant) declaration += ' = ' + crop(constant);
      members.set(key, { kind: 'variant', signature: declaration });
    }
  } else if (kind === 'interface') {
    const [ownerTypes, methods] = detail;
    for (const [methodName, methodLine, types, args, result] of methods) {
      const method = crop(methodName);
      members.set(method, {
        kind: 'method', name: name + '.' + method, exported, mask, line: methodLine,
        signature: crop([methodName[0], result[1]]), doc: comment(bytes, methodName[0]),
        call: { ...callable(crop, [nameRange, ownerTypes, types, args, result]), contract: true },
      });
    }
  } else if (kind === 'macro') {
    const body = signature.search(/=>|\{(?=\s*(?:\(|\n))/);
    if (body >= 0) signature = signature.slice(0, body).trimEnd();
  }
  return { kind, name, exported, mask, line, signature, doc: comment(bytes, start), members, call };
}

function exportMask(osMask) {
  if (!osMask) return allTargets;
  return targets.reduce((mask, [os], index) => {
    const bit = operatingSystems.indexOf(os);
    return bit >= 0 && (osMask & (1 << bit)) ? mask | (1 << index) : mask;
  }, 0);
}

function releaseRows(manifest) {
  return new Map(manifest.catalog.map(row => {
    const [path, values] = row.split('\t');
    return [path, new Map((values ? values.split(',') : []).map(value => {
      const [name, mask] = value.split('@');
      return [name, exportMask(Number(mask))];
    }))];
  }));
}

function mainRows(manifest) {
  return new Map(manifest.map(row => {
    const masked = new Map((row.availability ?? []).flatMap(group => group.exports.map(name => [
      name, targets.reduce((bits, [os], index) => group.os.includes(os) ? bits | (1 << index) : bits, 0),
    ])));
    return [row.path, new Map(row.exports.map(name => [name, masked.get(name) ?? allTargets]))];
  }));
}

function sourceMap() {
  const paths = new Map();
  const physical = new Map();
  const add = (path, module) => {
    paths.set(path, module);
    // More than one native package can expose the same source file.
    const location = module.location ?? module.file;
    if (!physical.has(location)) physical.set(location, []);
    physical.get(location).push(path);
  };
  return { paths, physical, add };
}

function standardCandidates(path) {
  const name = path.slice('std/'.length);
  const flat = name.startsWith('internal/')
    ? name.slice('internal/'.length).replaceAll('-', '_') : name;
  return [name + '/index.te', name + '.te', flat.replaceAll('/', '_') + '.te'];
}

function addNativeModules(modules, sdk, fallback) {
  const manifest = json(join(sdk, 'manifest.json'));
  for (const module of manifest.modules) {
    const mask = targets.reduce((bits, [os, arch], index) => (
      module.os.includes(os) && (!module.arch || module.arch.includes(arch)) ? bits | (1 << index) : bits
    ), 0);
    const file = resolve(sdk, module.file);
    const source = 'native/sdk/' + module.file;
    const previous = fallback?.paths.get(module.name);
    const shared = previous?.source === source && sha(readFileSync(file)) === sha(readFileSync(previous.file));
    modules.add(module.name, {
      file: shared ? previous.file : file, location: file, source, publicPackage: !module.internal, mask, kind: 'native',
    });
  }
}

function sourceMaps(manifest, checked, source, std, previewNative) {
  const release = sourceMap();
  const development = sourceMap();
  const digests = new Map();
  for (const row of manifest.modules) {
    const file = resolve(std, row.source);
    if (sha(readFileSync(file)) !== row.sha256) throw new Error('Preview module SHA-256 mismatch: ' + row.path);
    digests.set(row.path, row.sha256);
    release.add(row.path, { file, source: 'std/' + row.source, publicPackage: true, mask: allTargets, kind: 'standard' });
  }
  for (const name of checked.keys()) {
    const previous = release.paths.get(name);
    const relative = standardCandidates(name).map(path => 'std/' + path)
      .find(path => existsSync(join(source, path)));
    if (!relative) continue;
    const file = resolve(source, relative);
    const shared = previous?.source === relative && sha(readFileSync(file)) === digests.get(name);
    development.add(name, {
      file: shared ? previous.file : file, location: file, source: relative, publicPackage: true, mask: allTargets, kind: 'standard',
    });
  }
  const currentNative = join(source, 'native/sdk');
  addNativeModules(release, previewNative ?? currentNative);
  addNativeModules(development, currentNative, release);
  return [release, development];
}

function runExtractor(extractor, filenames, temp) {
  const request = join(temp, 'sdk-files.txt');
  const response = join(temp, 'sdk-ast.jsonl');
  writeFileSync(request, [...new Set(filenames)].join('\n') + '\n');
  const out = spawnSync(extractor, [request], { encoding: 'utf8', maxBuffer: 160 * 1024 * 1024 });
  if (out.error) throw out.error;
  if (out.status !== 0) throw new Error(out.stderr);
  writeFileSync(response, out.stdout);
  return new Map(out.stdout.trimEnd().split('\n').map(line => {
    const [file, declarations] = JSON.parse(line);
    const bytes = readFileSync(file);
    const symbols = new Map();
    const imports = [];
    for (const item of declarations) {
      const descriptor = declarationsText(bytes, item);
      if (descriptor.kind === 'import') {
        imports.push(descriptor);
        continue;
      }
      const items = descriptor.kind === 'interface' ? [descriptor, ...descriptor.members.values()] : [descriptor];
      for (const item of items) {
        if (!symbols.has(item.name)) symbols.set(item.name, []);
        symbols.get(item.name).push(item);
      }
    }
    return [file, { symbols, imports }];
  }));
}

export function resolveSymbol(name, moduleName, modules, parsed, seen = new Set()) {
  const identity = moduleName + '\t' + name;
  if (seen.has(identity)) return [];
  seen.add(identity);
  try {
    const entry = modules.paths.get(moduleName);
    const file = entry?.file;
    const ast = parsed.get(file);
    const special = intrinsics[moduleName]?.[name];
    const source = entry?.source ?? null;
    const alias = intrinsicAliases[moduleName]?.[name];
    const definitions = ast?.symbols.get(name) ?? (alias ? ast?.symbols.get(alias) : undefined) ?? [];
    const resolved = definitions.map(item => ({
      kind: alias ? 'method' : item.kind, mask: item.mask,
      signature: alias ? item.signature.replace(alias, 'Array.' + name) : item.signature,
      doc: item.doc, source, line: item.line, definingModule: moduleName,
      call: alias ? { ...item.call, arrayMethod: true } : item.call,
    }));
    const dot = name.indexOf('.');
    if (!resolved.length && dot > 0 && ast) {
      const owner = name.slice(0, dot);
      const member = name.slice(dot + 1);
      for (const item of ast.symbols.get(owner) ?? []) {
        const nested = item.members?.get(member);
        if (nested) resolved.push({
          ...nested, mask: item.mask, source, line: item.line, doc: '', definingModule: moduleName,
        });
      }
    }
    // A local fallback can coexist with platform-specific re-exports. Only
    // suppress an import on targets already covered by a local declaration.
    const local = resolved.reduce((bits, variant) => bits | variant.mask, 0);
    if (local === allTargets) return resolved;
    if (!ast) return special ? [special] : [];
    for (const item of ast.imports) {
      if (!(item.mask & ~local) || (local && !item.exported)) continue;
      let original = item.bindings.find(([, alias]) => alias === name)?.[0];
      if (original === undefined && name.includes('.')) {
        const [owner, ...members] = name.split('.');
        const underlying = item.bindings.find(([, alias]) => alias === owner)?.[0];
        if (underlying) original = underlying + '.' + members.join('.');
      }
      if (!original) continue;
      let possible = [item.from];
      if (item.from.startsWith('.')) {
        const filePath = resolve(dirname(entry.location ?? file), item.from);
        possible = [filePath, filePath + '.te', join(filePath, 'index.te')].flatMap(path => modules.physical.get(path) ?? []);
      }
      for (const dependency of possible) {
        if (dependency === moduleName) continue;
        const alternatives = resolveSymbol(original, dependency, modules, parsed, seen);
        for (const variant of alternatives) {
          const mask = variant.mask & item.mask & ~local;
          if (mask) resolved.push({
            ...variant, mask,
            importName: original === name ? variant.importName : original,
          });
        }
      }
    }
    if (resolved.length) return resolved;
    return special ? [special] : [];
  } finally {
    seen.delete(identity);
  }
}

// Signature text is a source slice. Ignore layout and comments when comparing
// editions, but keep token boundaries and literal contents (including spaces).
// The rendered declaration still uses the source for the selected edition.
export function signatureShape(signature) {
  if (signature == null) return null;
  const tokens = signature.match(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|\/\/[^\n]*|\/\*[\s\S]*?\*\/|[\p{L}\p{N}_]+|[^\s]/gu) ?? [];
  return JSON.stringify(tokens.filter(t => !t.startsWith('//') && !t.startsWith('/*')));
}

function normalize(variants, allowed) {
  const collapsed = new Map();
  for (const candidate of variants) {
    const variant = { ...candidate, mask: candidate.mask & allowed };
    if (!variant.mask) continue;
    const key = JSON.stringify([variant.kind, signatureShape(variant.signature), variant.definingModule, variant.importName]);
    const previous = collapsed.get(key);
    if (previous) previous.mask |= variant.mask;
    else collapsed.set(key, variant);
  }
  return [...collapsed.values()];
}

function apiItem(name, preview, development) {
  const byDeclaration = new Map();
  for (const [versions, values] of [[2, development], [1, preview]]) {
    for (const value of values) {
      const signature = JSON.stringify([value.kind, signatureShape(value.signature), value.mask, value.definingModule, value.importName]);
      const previous = byDeclaration.get(signature);
      if (previous) {
        previous.versions |= versions;
        previous.previewSource = value.source;
        previous.previewLine = value.line;
      }
      else byDeclaration.set(signature, { ...value, versions });
    }
  }
  return { name, variants: [...byDeclaration.values()] };
}

const typeKinds = new Set(['struct', 'entity', 'enum', 'interface', 'type']);
const covers = (available, required) => (available & required) === required;
const inPackage = (path, origin) => origin === path || origin?.startsWith(path + '/internal/');

// A spelling such as FieldOptions can denote a different imported type in
// the new file. Prefer its public identity only when the facade actually
// exposes that declaration on every target covered by the current overload.
function typeBinding(scope, edition, from, name, mask) {
  const types = path => scope.resolve(edition, path, name).filter(v => typeKinds.has(v.kind));
  const definitions = types(from);
  if (!definitions.length) return null; // Built-ins have no module declaration.
  const relevant = v => (v.mask & mask) !== 0;
  const local = definitions.filter(relevant);
  if (local.length !== 1 || !covers(local[0].mask, mask)) return false;
  const type = local[0];
  if (inPackage(scope.path, type.definingModule) && covers(scope.exports[edition].get(name), mask)) {
    const shared = from === scope.path ? local : types(scope.path).filter(relevant);
    if (shared.length === 1 && covers(shared[0].mask, mask) && shared[0].kind === type.kind &&
        shared[0].definingModule === type.definingModule && shared[0].importName === type.importName) {
      return JSON.stringify(['public', type.kind, type.importName ?? name]);
    }
  }
  return JSON.stringify(['local', type.kind, type.definingModule, type.importName ?? name]);
}

function compatibleMove(scope, previous, value) {
  if (!['function', 'method'].includes(value.kind) || !previous.call || !value.call ||
      !previous.source || !previous.line || !previous.signature ||
      !inPackage(scope.path, previous.definingModule) || !inPackage(scope.path, value.definingModule)) return false;
  const { owner, ownerTypes = [], generics = [], params, result } = value.call;
  if (previous.call.owner !== owner || previous.call.contract !== value.call.contract) return false;
  const names = new Set([owner, ...params.map(p => p.type), result].join(' ').match(/[\p{L}_][\p{L}\p{N}_]*/gu));
  for (const name of names) {
    if (name === 'Self' || generics.includes(name) || ownerTypes.includes(name)) continue;
    const oldType = typeBinding(scope, 0, previous.definingModule, name, value.mask);
    if (oldType === false || oldType !== typeBinding(scope, 1, value.definingModule, name, value.mask)) return false;
  }
  return true;
}

// Compare only overloads exported under this public path and name in both
// manifests. A private implementation move must not change the main anchor
// or attach a Preview link to a different overload.
export function standardItem(name, preview, current, scope) {
  const variants = current.map(value => {
    const signature = signatureShape(value.signature);
    const matches = preview.filter(item =>
      item.kind === value.kind && covers(item.mask, value.mask) &&
      item.importName === value.importName && signatureShape(item.signature) === signature
    );
    const published = matches.find(item => item.definingModule === value.definingModule) ??
      (matches.length === 1 && compatibleMove(scope, matches[0], value) ? matches[0] : null);
    if (!published) return { ...value, versions: 2 };
    return { ...value, versions: 3, previewSource: published.source, previewLine: published.line };
  });
  return { name, variants };
}

function publicExports(moduleName, modules, imports, parsed) {
  const module = modules.paths.get(moduleName);
  const result = new Map(imports ?? []);
  if (!module?.publicPackage) return result;
  const ast = parsed.get(module.file);
  if (module.kind === 'native') {
    for (const [name, definitions] of ast.symbols) {
      const mask = definitions.reduce((bits, item) => bits | (item.exported ? item.mask : 0), 0);
      if (mask) result.set(name, mask & module.mask);
    }
    for (const item of ast.imports) {
      if (item.exported) for (const [, alias] of item.bindings) result.set(alias, module.mask & item.mask);
    }
  }
  // A re-export of a type also exposes its public methods. Follow the same
  // import chain as the symbol resolver, preserving aliases and target masks.
  const attach = (symbols, base, as, allowed) => {
    for (const [symbol, declarations] of symbols) {
      if (!symbol.startsWith(base + '.')) continue;
      const path = as + symbol.slice(base.length);
      if (imports?.has(path)) continue; // the manifest can be more restrictive
      const bits = declarations.reduce((mask, item) =>
        mask | (item.exported && item.kind === 'method' ? item.mask : 0), 0) & allowed;
      if (bits) result.set(path, (result.get(path) ?? 0) | bits);
    }
  };
  for (const [owner, allowed] of [...result]) {
    if (owner.includes('.')) continue;
    const variants = resolveSymbol(owner, moduleName, modules, parsed);
    for (const type of variants) {
      if (!typeKinds.has(type.kind)) continue;
      const origin = modules.paths.get(type.definingModule);
      const symbols = parsed.get(origin?.file)?.symbols;
      if (symbols) attach(symbols, type.importName ?? owner, owner, allowed & type.mask);
      if (origin !== module) attach(ast.symbols, owner, owner, allowed & type.mask);
    }
  }
  return result;
}

export function generateCatalog({ preview, source, previewNative, extractor, temp, version, revision, output, audit }) {
  const std = join(preview, 'std');
  const manifest = json(join(std, '.teyra-standard-bundle.json'));
  const checked = mainRows(json(join(source, 'tools/standard_exports.json')));
  const released = releaseRows(manifest);
  const maps = sourceMaps(manifest, checked, source, std, previewNative);
  const parsed = runExtractor(extractor, maps.flatMap(modules => [...modules.paths.values()].map(item => item.file)), temp);
  const entries = [];
  const unresolved = [];
  const changedModules = [];
  const moduleNames = new Set([...released.keys(), ...checked.keys(), ...maps.flatMap(modules => [...modules.paths.keys()])]);
  for (const name of moduleNames) {
    const standard = name.startsWith('std/');
    if (standard && !checked.has(name)) continue;
    const [release, development] = maps.map(modules => modules.paths.get(name));
    if ((release?.kind ?? development?.kind) === 'native' && !release?.publicPackage && !development?.publicPackage) continue;
    if (release?.file !== development?.file || release?.mask !== development?.mask
      || released.has(name) !== checked.has(name)) changedModules.push(name);
    const versions = [
      publicExports(name, maps[0], released.get(name), parsed),
      publicExports(name, maps[1], checked.get(name), parsed),
    ];
    const scope = {
      path: name, exports: versions,
      resolve: (index, from, type) => resolveSymbol(type, from, maps[index], parsed),
    };
    const api = [];
    const names = standard ? versions[1].keys() : new Set(versions.flatMap(catalog => [...catalog.keys()]));
    for (const exported of names) {
      const records = versions.map((catalog, index) => {
        if (!catalog.has(exported)) return [];
        const allowed = catalog.get(exported);
        if (!allowed) return [];
        const variants = normalize(resolveSymbol(exported, name, maps[index], parsed), allowed);
        if (variants.length) return variants;
        const known = unbacked[name]?.[exported];
        if (!known) unresolved.push([name, exported, index]);
        return [{
          kind: 'unavailable', mask: allowed, signature: null, line: 0, source: null, doc: '', definingModule: name,
          replacement: known ?? null,
        }];
      });
      const item = standard ? standardItem(exported, ...records, scope) : apiItem(exported, ...records);
      if (item.variants.length) api.push(item);
    }
    // A facade can exist in both editions even if all its re-exports moved.
    // Import availability comes from the manifest, independently of signatures.
    const mainOnly = standard && !released.has(name);
    entries.push({ path: name, kind: release?.kind ?? development?.kind ?? 'standard', api,
      ...(mainOnly && { mainOnly }) });
  }
  entries.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  // Preserve the meaning of type names at their declaration site. A local
  // alias can identify a different type than an identically named SDK export.
  const publicTypes = new Map(entries.map(row => [row.path, new Set(
    row.api.filter(item => item.variants.some(v =>
      typeKinds.has(v.kind)
    )).map(item => item.name)
  )]));
  for (const entry of entries) {
    const sourceEntry = maps[1].paths.get(entry.path);
    const ast = parsed.get(sourceEntry?.file);
    const refs = [];
    for (const { from, bindings, mask } of ast?.imports ?? []) {
      for (const [original, local] of bindings) {
        if (publicTypes.get(from)?.has(original)) refs.push([local, from, original, mask]);
      }
    }
    if (refs.length) entry.typeImports = refs;
  }
  const payload = { version, revision, targets, modules: entries, syntax: readSyntaxPackages(source) };
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, gzipSync(JSON.stringify(payload)));
  const report = {
    preview: released.size, main: checked.size, native: entries.filter(row => row.kind === 'native').length,
    exports: entries.reduce((count, row) => count + row.api.length, 0),
    releaseExportCount: [...released.values()].reduce((n, row) => n + row.size, 0),
    changedModules, unresolved,
  };
  writeFileSync(audit, JSON.stringify(report, null, 2) + '\n');
  return report;
}
