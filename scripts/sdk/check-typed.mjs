// Recheck the exact reader-facing snippets independently. The ordinary
// call checks also instantiate generic bodies using concrete witnesses.
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { allProbes } from './probes.mjs';
import { readCatalog } from './site-api.mjs';
import { typedSample } from './render-calls.mjs';
import { isFunction } from './call-examples.mjs';

const run = promisify(execFile);
const input = process.env.TEYRA || 'teyra';
const compiler = /[\\/]/.test(input) ? resolve(input) : input;
const jobs = Number(process.env.JOBS || 2);
if (!Number.isSafeInteger(jobs) || jobs < 1 || jobs > 16) throw new Error('JOBS must be between 1 and 16');
const args = process.argv.slice(2);
if (args.some(arg => arg !== '--all' && !/^(std|native)\//.test(arg))) {
  throw new Error('Usage: node scripts/sdk/check-typed.mjs [--all | std/module ...]');
}
const catalog = await readCatalog();
const probes = allProbes(catalog);
const queue = [];
for (const m of catalog.modules) for (const item of m.api) for (const v of item.variants) {
  if (!isFunction(v)) continue;
  const probe = probes.next().value;
  if (probe.symbol !== item.name || probe.module !== m.path) throw new Error('Mismatched example for ' + item.name);
  if (v.call.native) continue; // The host owns these entry points.
  if (args.length ? !args.includes('--all') && !args.includes(m.path) : !/\bDemo[A-Z]/.test(probe.source)) continue;
  queue.push(probe);
}
const total = queue.length;
if (!total) throw new Error('No typed examples selected');
const work = await mkdtemp(join(tmpdir(), 'teyra-reader-code-'));
const env = { ...process.env, TEYRA_BUILD_WORKER: 'off', NO_COLOR: '1' };
let count = 0, failed = 0;
async function worker() {
  while (queue.length) {
    const probe = queue.shift();
    const source = typedSample(probe);
    if (!source || /\bDemo[A-Z]|type check only/.test(source)) throw new Error('Incomplete example for ' + probe.symbol);
    const name = probe.name + '.te';
    await writeFile(join(work, name), source + '\n\nfn main() {}\n', { flag: 'wx' });
    try {
      await run(compiler, ['check', name, '--target', probe.target], {
        cwd: work, env, encoding: 'utf8', timeout: 160000, maxBuffer: 4 * 1024 * 1024,
      });
    } catch (e) {
      if (e.signal || e.killed || !e.stderr) throw e;
      failed++;
      console.error(probe.module + '#' + probe.symbol, probe.target, e.stderr.trim().split('\n')[0]);
    }
    if (++count % 100 === 0) console.log('Checked ' + count + '/' + total + ' examples');
  }
}

try {
  const checks = await Promise.allSettled(Array.from({ length: jobs }, worker));
  for (const result of checks) if (result.status === 'rejected') throw result.reason;
  console.log((count - failed) + '/' + total + ' typed reader examples accepted by teyra check');
  if (failed || count !== total) process.exitCode = 1;
} finally {
  await rm(work, { recursive: true, force: true });
}
