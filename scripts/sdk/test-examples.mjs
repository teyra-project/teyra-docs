import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { callKey, isFunction } from './call-examples.mjs';

const data = resolve(import.meta.dirname, '../../data');
const fileName = /^(std|tests)\/(?:[\w.-]+\/)*[\w.-]+\.te$/;
const safeFile = file => fileName.test(file) && !file.includes('..');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export function readable(expression) {
  if (!expression || expression.length > 195 || !expression.endsWith(')')) return false;
  // Excerpts from diagnostics, unsafe fixtures, generated keys, absolute paths
  // and multistatement blocks are noise in an API reference.
  if (/[\p{Cc}\p{Cf}\uFFFD\u2028\u2029]|(?:[A-Z]:\\|\/(?:tmp|private|Users|home|root|etc|var)\/)|[a-z0-9+/_=-]{40,}|(?:localhost|127\.0\.0\.1|0\.0\.0\.0|PRIVATE KEY|fakeSecret|Bearer\s|Obsolete|teyra_docs_)/iu.test(expression)) return false;
  if (/;|\/\*|\/\/(?![\w.-]+\.example\b)|\b(?:unsafe|panic|expect)\s*[({]|(?:invalid|rejected|malformed|fails|bad)\w*\b/i.test(expression)) return false;
  return true;
}

function candidates(catalog) {
  const byDeclaration = new Map();
  for (const m of catalog.modules) for (const item of m.api) for (const v of item.variants) {
    if (!isFunction(v) || !v.line || !(v.versions & 2)) continue;
    const name = (v.importName ?? item.name).split('.').at(-1);
    const key = [v.definingModule ?? m.path, v.line, name].join('#');
    if (!byDeclaration.has(key)) byDeclaration.set(key, []);
    byDeclaration.get(key).push({ id: callKey(m, item, v), name, publicName: item.name.split('.').at(-1), signature: v.signature });
  }
  return byDeclaration;
}

// Source positions are byte offsets. Use the actual checked function body,
// including its declaration line, so overloads do not exchange examples.
export function selectExamples(catalog, directory, sourceRoot) {
  if (!catalog.revision) throw new Error('Examples require a committed SDK snapshot');
  const lookup = candidates(catalog);
  const best = new Map();
  let checked = 0;
  let skipped = 0;
  for (const record of readdirSync(directory).filter(f => f.endsWith('.json')).sort()) {
    const { file, calls, status, digest: expected, target } = JSON.parse(readFileSync(join(directory, record), 'utf8'));
    if (status !== 0 || !calls || !safeFile(file)) { skipped++; continue; }
    const source = readFileSync(join(sourceRoot, file));
    if (digest(source) !== expected) throw new Error('Stale call trace for ' + file);
    checked++;
    for (const [start, end, line, identity, , path, at] of calls) {
      const match = /^@standard:\d+:([^:]+):(\w+)$/.exec(identity);
      if (!match || !at || path !== '@embedded:' + match[1]) continue;
      const matches = lookup.get([match[1], at, match[2]].join('#'));
      if (!matches || matches.some(m => m.signature !== matches[0].signature)) continue;
      if (!Number.isSafeInteger(line) || line < 1 || start < 0 || end <= start || end > source.length || end - start > 320) continue;
      const raw = source.subarray(start, end).toString('utf8');
      if (!readable(raw) || !new RegExp('\\b' + match[2] + '\\s*(?:<[^;()]*>)?\\s*\\(').test(raw)) continue;
      const rank = (raw.includes('"') ? 10 : 0) + (/\b\d/.test(raw) ? 9 : 0) +
        (raw.includes('=>') ? 9 : 0) + (raw.includes(', ') ? 3 : 0) +
        (/\.te$/.test(file) && file.startsWith('std/') ? 2 : 0) -
        (/\b[ijkxyzabc]\b/.test(raw) ? 5 : 0) - (raw.split('.').length - 1) * 0.3 -
        Math.abs(44 - raw.length) * 0.11 - (raw.length > 94 ? 8 : 0) - (raw.match(/,(?! )/g)?.length ?? 0) * 1.2;
      for (const { id, publicName, name } of matches) {
        if (publicName !== name || (best.get(id)?.rank ?? -Infinity) >= rank) continue;
        best.set(id, { rank, value: { file, line, code: raw, ...(target ? { target } : {}) } });
      }
    }
  }
  return {
    revision: catalog.revision, checked, skipped,
    examples: Object.fromEntries([...best.keys()].sort().map(k => [k, best.get(k).value])),
  };
}

export function loadTestExamples(catalog, path = join(data, 'sdk-examples.json.gz')) {
  const record = JSON.parse(gunzipSync(readFileSync(path)));
  if (!catalog.revision || catalog.revision !== record.revision) {
    throw new Error('SDK and examples use different revisions. Refresh both datasets.');
  }
  const known = new Set([...candidates(catalog).values()].flat().map(x => x.id));
  for (const [id, example] of Object.entries(record.examples)) {
    if (!known.has(id) || !safeFile(example.file) || !Number.isSafeInteger(example.line) || example.line <= 0 || !readable(example.code)) {
      throw new Error('Invalid SDK example ' + id);
    }
  }
  return record;
}

export function saveTestExamples(directory, sourceRoot, output = join(data, 'sdk-examples.json.gz')) {
  const catalog = JSON.parse(gunzipSync(readFileSync(join(data, 'sdk-api.json.gz'))));
  const result = selectExamples(catalog, directory, sourceRoot);
  const count = Object.keys(result.examples).length;
  if (!count) throw new Error('No checked calls found');
  writeFileSync(output, gzipSync(JSON.stringify(result), { level: 9 }));
  console.log(count + ' distinct checked calls from ' + result.checked + ' files, ' + result.skipped + ' excluded.');
}
