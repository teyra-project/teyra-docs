import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { syntaxFor } from './syntax-index.mjs';
import { selectedData } from './snapshot.mjs';
import { pageLink } from '../../docs/.vitepress/sections.mjs';

export const parentOf = path => path.slice(0, path.lastIndexOf('/'));
export const parentPaths = path => {
  const parts = path.split('/');
  return Array.from({length: parts.length - 2}, (_, i) => parts.slice(0, i + 2).join('/'));
};

export function libraryDescriptions(tree) {
  const data = JSON.parse(readFileSync(resolve('data/libraries.json'), 'utf8'));
  for (const name of tree.roots.std) {
    if (data[name] && (data[name].length !== 2 || data[name].some(t => !t.trim()))) {
      throw new Error('Invalid library summary ' + name);
    }
  }
  return data;
}

// Classify by actual import path, never by a manually maintained topic.
// Some directories (std/ui/kit, std/db) are namespaces, not packages.
export function libraries(catalog) {
  const nodes = new Map();
  const node = path => {
    if (!nodes.has(path)) nodes.set(path, { path, children: [], count: 0, symbols: 0, package: false });
    return nodes.get(path);
  };
  const syntax = syntaxFor(catalog);
  const extensions = Object.keys(syntax).map(path => ({ path, syntax: syntax[path] }));
  for (const { path, api, syntax: grammar } of [...catalog.modules, ...extensions]) {
    if (!/^(?:std|native)\/[\w.-]+(?:\/[\w.-]+)*$/.test(path) || path.split('/').some(p => p === '..' || p === '.')) {
      throw new Error('Unknown SDK import ' + path);
    }
    const item = node(path);
    if (item.package || item.syntax) throw new Error('Repeated SDK import ' + path);
    if (grammar) item.syntax = grammar;
    else {
      item.package = true;
      item.symbols = api.length;
    }
    for (const key of [...parentPaths(path), path]) node(key).count++;
  }
  const sorted = [...nodes.keys()].sort((a, b) => a.localeCompare(b, 'en'));
  const roots = { std: [], native: [] };
  const sections = [];
  for (const key of sorted) {
    const item = nodes.get(key);
    if (!item.package) sections.push(key);
    const parent = parentOf(key);
    if (nodes.has(parent)) nodes.get(parent).children.push(key);
    else roots[parent].push(key);
  }
  return { nodes, sections, roots, syntax };
}

export function loadLibraries() {
  const dir = selectedData(resolve('data'), process.env.TEYRA_DOC_DATA);
  return libraries(JSON.parse(gunzipSync(readFileSync(resolve(dir, 'sdk-api.json.gz')))));
}

export function librarySidebar(tree, locale) {
  const entry = text => ({
    text, target: '_self', link: pageLink(locale, 'sdk', ...text.split('/')),
  });
  return [
    { text: 'std', collapsed: false, items: tree.roots.std.map(entry) },
    { text: 'native', collapsed: true, items: tree.roots.native.map(entry) },
  ];
}
