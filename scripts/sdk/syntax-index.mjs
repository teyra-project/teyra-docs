import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const fieldKinds = new Set(['size', 'float', 'color', 'opacity', 'bool', 'string', 'int', 'port', 'positive',
  'bitWidth', 'alignment', 'short', 'chainIn', 'chainOut', 'routePath']);

// Read the compiler's stock declarations as data. This does not run a syntax
// plugin, import a user's project, or infer modules from filenames.
export function readSyntaxPackages(source) {
  const packages = {};
  const stock = readFileSync(join(source, 'compiler/syntax/stock.te'), 'utf8');
  const entries = stock.matchAll(/new SyntaxPackage\s*\{\s*name:\s*"(\w+)"\s*,\s*path:\s*"(std\/[\w/-]+)"\s*\}/g);
  for (const [, name, path] of entries) {
    if (packages[path] || !/^std(?:\/[a-z][\w-]*)+$/.test(path)) throw new Error('Invalid syntax import ' + path);
    const sourceText = readFileSync(join(source, 'extensions/syntax', name + '.tsp'), 'utf8');
    const rows = sourceText.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const [kind, keyword] = rows.shift().split(/\s+/);
    if (keyword !== name || !['record', 'groups'].includes(kind)) throw new Error('Invalid syntax package ' + path);
    const entry = { name, kind, exports: [], groups: {} };
    const group = () => ({ fields: {}, states: [], animate: [], parts: {} });
    let current;
    if (kind === 'record') current = entry.groups[name] = group();
    for (const line of rows) {
      const [op, ...args] = line.split(/\s+/);
      if (op === 'target') {
        current = entry.groups[args[0]] = group();
      } else if (op === 'profile') {
        entry.profile = args[0];
      } else if (op === 'export') {
        entry.exports.push(...args);
      } else if (op === 'include') {
        const parent = entry.groups[args[0]];
        if (!parent) throw new Error('Unknown syntax group ' + line);
        Object.assign(current, structuredClone(parent));
      } else if (op === 'states' || op === 'animate') {
        current[op].push(...args);
      } else if (op === 'part') {
        const part = current.parts[args.shift()] = {};
        if (args.length % 2) throw new Error('Incomplete syntax part ' + line);
        for (let i = 0; i < args.length; i += 2) part[args[i]] = args[i + 1];
      } else {
        const required = op === 'required';
        const category = required ? args.shift() : op;
        if (!current || !fieldKinds.has(category)) throw new Error('Unknown syntax rule ' + line);
        for (const key of args) current.fields[key] = required ? category + '!' : category;
      }
    }
    packages[path] = entry;
  }
  if (!Object.keys(packages).length) throw new Error('No syntax extensions in the stock table');
  return packages;
}

// The current immutable compiler snapshot predates the syntax column.
// New snapshots store this in sdk-api.json.gz with the other declarations.
export function syntaxFor(catalog) {
  if (catalog.syntax) return catalog.syntax;
  if (!catalog.revision) return {};
  const data = JSON.parse(readFileSync(new URL('../../data/syntax-packages.json', import.meta.url), 'utf8'));
  return catalog.revision === data.revision ? data.syntax : {};
}
