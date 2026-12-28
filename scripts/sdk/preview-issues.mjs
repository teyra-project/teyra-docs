import { readFileSync } from 'node:fs';

// Explanations belong to a release and the embedded implementation, not
// to an exported name shared by multiple platforms or overloads.
export function indexIssues(issues) {
  const index = new Map();
  for (const [ref, groups] of Object.entries(issues)) {
    for (const [locations, ru, en, match] of groups) {
      if (!/[а-яё]/i.test(ru) || !/[a-z]/i.test(en) ||
          [ru, en].some(text => text.split('`').length % 2 !== 1)) {
        throw new Error('Incomplete bilingual SDK explanation');
      }
      for (const origin of locations.split(' ')) {
        const diagnostic = /^![a-z]+(?:-[a-z]+)*$/.test(origin);
        if (diagnostic !== Boolean(match) || (diagnostic &&
            (origin !== locations || !/^[a-f0-9]{20}$/.test(match.probe) ||
              !/^error: [A-Za-z0-9 ._-]+$/.test(match.message)))) {
          throw new Error('Expected an exact probe ID and reviewed compiler message');
        }
        const key = ref + '#' + (diagnostic || origin.startsWith('native/') ? origin : 'std/' + origin);
        if (!diagnostic && (!/^[\w./-]+:[1-9]\d*$/.test(origin) || origin.includes('..') || origin.startsWith('/'))) {
          throw new Error('Expected a relative SDK location');
        }
        if (index.has(key)) throw new Error('Duplicate Preview issue ' + key);
        index.set(key, { ru, en, ...(match && { match }) });
      }
    }
  }
  return index;
}

const records = JSON.parse(readFileSync(new URL('../../data/preview-issues.json', import.meta.url), 'utf8'));
const issues = indexIssues(records);
const diagnosed = new Map();
for (const [key, issue] of issues) {
  if (!issue.match) continue;
  const [ref, code] = key.split('#');
  const entry = ref + '#' + issue.match.probe;
  if (diagnosed.has(entry)) throw new Error('Duplicate reviewed SDK diagnostic');
  diagnosed.set(entry, { code, message: issue.match.message });
}

// Older compilers omit positions from some diagnostics. Only recognize a
// reviewed message on the exact release, specialization and source example.
export function reviewedDiagnostic(ref, probe, message) {
  const entry = diagnosed.get(ref + '#' + probe);
  return entry && entry.message === message ? entry.code : null;
}

// The declaration can be shared while a type used by its standalone example
// requires a newer module. Never store the compiler's temporary file path.
export function mainOnlyModules(catalog) {
  return new Set((catalog.modules ?? []).filter(m => m.mainOnly).map(m => m.path));
}

export function requiresImport(probe, path, paths) {
  return paths.has(path) && probe.readerImports?.some(([, [from]]) => from === path);
}

export function importDiagnostic(probe, message, paths) {
  const match = /^error: (?:.*[\\/])?run-([a-f0-9]{20})\.te:[1-9]\d*:[1-9]\d*: standard module '(std(?:\/[a-z0-9_]+)+)' is not implemented in this prototype$/.exec(message);
  if (!match || match[1] !== probe.name || !requiresImport(probe, match[2], paths)) return null;
  return '!import:' + match[2];
}

export function explainIssue(ref, location) {
  const path = /^!import:(std(?:\/[a-z0-9_]+)+)$/.exec(location)?.[1];
  if (path) return {
    ru: 'Объявление доступно в Preview. Пример использует новый путь `' + path + '`. Чтобы запустить его без изменений, соберите Teyra из `main`.',
    en: 'The declaration exists in Preview. The example imports `' + path + '`. Build Teyra from `main` to run it as written.',
  };
  if (!location) return;
  // The column may differ between specializations of one expression.
  return issues.get(ref + '#' + location.replace(/:\d+$/, ''));
}
