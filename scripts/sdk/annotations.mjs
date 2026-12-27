import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isFunction } from './call-examples.mjs';

const directory = resolve(import.meta.dirname, '../../data/notes');
const words = value => value.trim().split(/\s+/);
const slot = (path, name) => path + '#' + name;

// Store editorial text by declaration identity, never by line number. This
// survives formatting changes, overload reordering and facade re-exports.
// Shared prose is allowed for an explicit method name or a family of packages,
// but there is deliberately no generic fallback description.
export function readNotes(dir = directory) {
  const rules = new Map();
  for (const file of readdirSync(dir).filter(x => x.endsWith('.txt')).sort()) {
    let scopes = [];
    const lines = readFileSync(join(dir, file), 'utf8').split(/\r?\n/);
    for (const [i, raw] of lines.entries()) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const at = file + ':' + (i + 1);
      if (line.startsWith('[') && line.endsWith(']')) {
        scopes = words(line.slice(1, -1));
        continue;
      }
      const [names, ru, en, extra] = line.split('|').map(x => x.trim());
      if (!scopes.length || !names || !ru || !en || extra !== undefined) throw new Error('Bad annotation in ' + at);
      for (const path of scopes) for (const name of words(names)) {
        const key = slot(path, name);
        if (!name || name === '*' || !path) throw new Error('Invalid selector in ' + at);
        if (rules.has(key)) throw new Error('Duplicate ' + key + ' at ' + at + ' and ' + rules.get(key).at);
        rules.set(key, { key, ru, en, at, hits: 0 });
      }
    }
  }
  return rules;
}

export function noteFor(rules, module, item, variant) {
  const path = variant.definingModule ?? module.path;
  const name = variant.importName ?? item.name;
  const member = name.includes('.') ? '*.' + name.split('.').at(-1) : null;
  const scopes = [path];
  for (let end = path.lastIndexOf('/'); end >= 0; end = path.lastIndexOf('/', end - 1)) {
    scopes.push(path.slice(0, end) + '/*');
  }
  scopes.push('*');
  for (const scope of scopes) {
    const row = rules.get(slot(scope, name)) ?? (member && rules.get(slot(scope, member)));
    if (!row) continue;
    row.hits++;
    const expand = s => s.replaceAll('{owner}', '`' + item.name.split('.')[0] + '`')
      .replaceAll('{module}', '`' + module.path + '`');
    return { ru: expand(row.ru), en: expand(row.en), rule: row.key };
  }
}

export function coverage(catalog, rules) {
  const missing = new Map();
  const totals = { calls: 0, described: 0, signatures: 0, origins: 0 };
  const originals = new Set();
  for (const m of catalog.modules) for (const i of m.api) for (const v of i.variants) {
    if (!isFunction(v)) continue;
    const key = slot(v.definingModule ?? m.path, v.importName ?? i.name);
    originals.add(key);
    totals.calls++;
    if (v.call?.result && v.call.params.every(p => p.type && p.mode && p.name)) totals.signatures++;
    if (noteFor(rules, m, i, v)) totals.described++;
    else missing.set(key, v.signature);
  }
  totals.origins = originals.size;
  return { ...totals, missing, unused: [...rules.values()].filter(row => !row.hits) };
}
