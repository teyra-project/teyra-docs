import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';

export const root = resolve(import.meta.dirname, '../../data');
export const pointer = 'sdk-current.json.gz';
export const files = ['sdk-api.json.gz', 'sdk-checks.json.gz', 'sdk-examples.json.gz',
  'sdk-reader-main.json.gz', 'sdk-reader-preview.json.gz'];

// The directory is pinned for the life of a reader. A long-running check can
// finish using its original data even when another process activates a revision.
export function selectedData(base, override) {
  if (override) return resolve(override);
  const marker = join(base, pointer);
  if (!existsSync(marker)) return base;
  const { generation } = JSON.parse(gunzipSync(readFileSync(marker)));
  if (typeof generation !== 'string' || !/^[0-9a-f]{64}$/.test(generation)) {
    throw new Error('Invalid SDK snapshot identifier');
  }
  return join(base, 'snapshots', generation);
}

export const data = selectedData(root, process.env.TEYRA_DOC_DATA);

// Writers stage the catalog and reports separately. Readers stay on the last
// validated set until activate-snapshot switches a single marker.
export function stagingData() {
  const dir = resolve(process.env.TEYRA_DOC_DATA || join(root, 'next'));
  if (dir === root || dir.startsWith(join(root, 'snapshots'))) {
    throw new Error('Choose a separate staging directory with TEYRA_DOC_DATA.');
  }
  return dir;
}
