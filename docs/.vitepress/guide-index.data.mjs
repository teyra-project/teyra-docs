import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { selectedData } from '../../scripts/sdk/snapshot.mjs';
import { groupFor, guideFor } from '../../scripts/sdk/groups.mjs';
import { libraries, libraryDescriptions } from '../../scripts/sdk/libraries.mjs';
import { syntaxIntros } from '../../scripts/sdk/render-syntax.mjs';
import { readScenarios, taskIndex } from '../../scripts/sdk/recipes.mjs';
import { book, sdk } from './sections.mjs';

export default {
  watch: ['../../data/syntax-packages.json', '../../data/libraries.json', '../../scripts/sdk/libraries.mjs', '../../data/recipes/*.json', '../../data/contracts/*.json', '../../data/sdk-current.json.gz', '../../data/sdk-api.json.gz', '../../scripts/sdk/groups.mjs', './sections.mjs'],
  load() {
    const dir = selectedData(resolve('data'), process.env.TEYRA_DOC_DATA);
    const catalog = JSON.parse(gunzipSync(readFileSync(resolve(dir, 'sdk-api.json.gz'))));
    const routes = new Set([
      ...book.map(([slug]) => 'book/' + slug),
      ...sdk.flatMap(([section, , , topics]) => topics.map(([slug]) => 'sdk/' + section + '/' + slug)),
    ]);
    const modules = {};
    for (const { path } of catalog.modules) {
      const route = guideFor(path, groupFor(path)).join('/');
      if (!routes.has(route)) throw new Error('No guide for ' + path + ' at ' + route);
      (modules[route] ??= []).push(path);
    }
    const scenarios = readScenarios(catalog, resolve('.'));
    const tasks = taskIndex(scenarios, catalog);
    const priority = {
      'sdk/ui/app': 'std/ui/application', 'sdk/system/signals': 'std/system/battery',
      'sdk/state/scopes': 'std/reactivity', 'sdk/state/events': 'std/reactivity',
      'sdk/system/desktop': 'std/system/windows',
    };
    const available = new Set(catalog.modules.map(m => m.path));
    for (const route of routes) {
      if (!route.startsWith('sdk/')) continue;
      const source = readFileSync(resolve('docs', route, 'index.md'), 'utf8');
      const explicit = [...source.matchAll(/\x60((?:std|native)\/[a-zA-Z0-9_./-]+)\x60/g)].map(m => m[1]);
      const paths = modules[route] ?? [];
      const related = (scenarios.byGuide.get(route.slice(4)) ?? []).map(r => r.module);
      const first = [priority[route], ...explicit.filter(p => paths.includes(p)), ...related];
      modules[route] = [...new Set([...first, ...paths].filter(p => available.has(p)))];
      if (!modules[route].length) throw new Error('Guide has no API ' + route);
    }
    const tree = libraries(catalog);
    const descriptions = libraryDescriptions(tree);
    const syntax = {};
    for (const [path, entry] of Object.entries(tree.syntax)) {
      descriptions[path] = syntaxIntros[entry.name];
      syntax[path] = [entry.name, ...entry.exports, ...Object.keys(entry.groups)];
    }
    return {
      tasks, modules, roots: tree.roots, descriptions, syntax, directories: tree.sections.filter(path => !syntax[path]),
      targets: catalog.targets,
      total: catalog.modules.length,
      release: catalog.version,
      revision: catalog.revision?.slice(0, 8),
    };
  },
};
