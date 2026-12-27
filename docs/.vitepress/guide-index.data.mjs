import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { selectedData } from '../../scripts/sdk/snapshot.mjs';
import { groupFor, guideFor } from '../../scripts/sdk/groups.mjs';
import { book, sdk } from './sections.mjs';

export default {
  watch: ['../../data/sdk-current.json.gz', '../../data/sdk-api.json.gz', '../../scripts/sdk/groups.mjs', './sections.mjs'],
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
    return {
      modules,
      total: catalog.modules.length,
      release: catalog.version,
      revision: catalog.revision?.slice(0, 8),
    };
  },
};
