import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { gunzipSync, gzipSync } from 'node:zlib';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { allProbes, probeSource } from './probes.mjs';
import { data as dir, stagingData } from './snapshot.mjs';

const run = promisify(execFile);
const hash = text => createHash('sha256').update(text).digest('hex');
const batchSize = 80;

export function probeGroups(catalog) {
  const buckets = new Map();
  for (const p of allProbes(catalog)) {
    const bucket = p.module + '/' + p.target + '/' + (p.discriminator ?? '');
    if (!buckets.has(bucket)) buckets.set(bucket, []);
    buckets.get(bucket).push(p);
  }
  const groups = [];
  for (const batch of buckets.values()) {
    for (let i = 0; i < batch.length; i += batchSize) groups.push(batch.slice(i, i + batchSize));
  }
  return groups;
}

export function fingerprint(catalog, batches) {
  return hash([catalog.revision, ...batches.map(batch => batch[0].target + '\n' + probeSource(batch))].join('\n'));
}

export function loadChecks(catalog, path = join(dir, 'sdk-checks.json.gz')) {
  const data = JSON.parse(gunzipSync(readFileSync(path)));
  const batches = probeGroups(catalog);
  if (data.id !== fingerprint(catalog, batches) || batches.flat().length !== data.total) {
    throw new Error('Stale call checks. Run check:calls with the corresponding compiler and SDK.');
  }
  const known = new Set(batches.flat().map(p => p.name));
  if (data.exceptions.some(id => !known.has(id)) || data.total !== data.checked + data.exceptions.length) {
    throw new Error('Invalid call check record');
  }
  return data;
}

export async function checkCalls({ catalog, compiler, directory, jobs = 2, cache = false, log = console.log }) {
  const batches = probeGroups(catalog);
  const results = [];
  const env = { ...process.env, TEYRA_BUILD_WORKER: 'off', NO_COLOR: '1' };
  mkdirSync(directory, { recursive: true });
  async function check(batch) {
    const source = probeSource(batch);
    const target = batch[0].target;
    const file = hash(target + source).slice(0, 21);
    const record = join(directory, file + '.log');
    let status;
    if (cache && existsSync(record)) status = readFileSync(record, 'utf8');
    else {
      writeFileSync(join(directory, file + '.te'), source);
      try {
        await run(compiler, ['check', file + '.te', '--target', target], {
          cwd: directory, env, encoding: 'utf8', timeout: 160000, maxBuffer: 4 * 1024 * 1024,
        });
        status = 'ok';
      } catch (err) {
        if (err.code === 'ENOENT' || err.code === 'EACCES' || err.signal || err.killed || !err.stderr) throw err;
        status = err.stderr;
      }
      if (cache) writeFileSync(record, status);
    }
    if (status === 'ok' || batch.length === 1) {
      for (const p of batch) results.push({ ...p, file, status });
    } else {
      // One bad call cannot mask a whole module. Bisect recursively, including
      // import-name collisions between otherwise valid isolated examples.
      const middle = Math.floor(batch.length / 2);
      await check(batch.slice(0, middle));
      await check(batch.slice(middle));
    }
  }
  const queue = batches.slice().sort((a, b) => b.length - a.length);
  let completed = 0;
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (queue.length) {
      await check(queue.shift());
      if (++completed % 100 === 0) log(completed + '/' + batches.length + ' groups, ' + results.length + ' calls');
    }
  }));
  const failed = results.filter(r => r.status !== 'ok').sort((a, b) => a.name.localeCompare(b.name));
  if (cache) writeFileSync(join(directory, 'failures.json'), JSON.stringify(failed, null, 2));
  const report = {
    id: fingerprint(catalog, batches), revision: catalog.revision, total: results.length,
    checked: results.length - failed.length, exceptions: failed.map(r => r.name),
  };
  for (const p of failed) log(p.module + '.' + p.symbol + ' (' + p.target + ') ' + p.status.split('\n')[0]);
  log(report.checked + '/' + report.total + ' call examples accepted by teyra check');
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const input = process.env.TEYRA || 'teyra';
  const compiler = /[\\/]/.test(input) ? resolve(input) : input;
  const jobs = Number(process.env.JOBS || 2);
  if (!Number.isSafeInteger(jobs) || jobs < 1 || jobs > 16) throw new Error('JOBS must be between 1 and 16');
  const write = process.argv.includes('--write');
  const folder = write ? stagingData() : dir;
  const catalog = JSON.parse(gunzipSync(readFileSync(join(folder, 'sdk-api.json.gz'))));
  const work = mkdtempSync(join(tmpdir(), 'teyra-check-calls-'));
  try {
    const report = await checkCalls({ catalog, compiler, directory: work, jobs });
    if (write) {
      writeFileSync(join(folder, 'sdk-checks.json.gz'), gzipSync(JSON.stringify(report), { level: 9 }));
    } else if (JSON.stringify(loadChecks(catalog)) !== JSON.stringify(report)) {
      throw new Error('Check results changed. Inspect the diagnostics before running with --write');
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
