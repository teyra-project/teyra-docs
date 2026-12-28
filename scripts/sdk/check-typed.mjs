// Recheck the exact reader-facing snippets independently. The ordinary
// call checks also instantiate generic bodies using concrete witnesses.
import { execFile } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { allProbes } from './probes.mjs';
import { importDiagnostic, mainOnlyModules } from './preview-issues.mjs';
import { readCatalog } from './site-api.mjs';
import { typedSample } from './render-calls.mjs';
import { isFunction } from './call-examples.mjs';
import { stagingData } from './snapshot.mjs';
import {
  encodeReaders, readerProgram, readerReport, reportName, resolveFailures, sdkFailure, unresolvedReaders, validateReaders,
} from './reader-report.mjs';

const run = promisify(execFile);
const input = process.env.TEYRA || 'teyra';
const compiler = /[\\/]/.test(input) ? resolve(input) : input;
const jobs = Number(process.env.JOBS || 2);
if (!Number.isSafeInteger(jobs) || jobs < 1 || jobs > 16) throw new Error('JOBS must be between 1 and 16');
const args = process.argv.slice(2);
const all = args.includes('--all');
const preview = args.includes('--preview');
const save = args.includes('--write');
const resolveOnly = args.includes('--resolve');
const selected = new Set(args.filter(arg => !['--all', '--preview', '--write', '--resolve'].includes(arg)));
if ((resolveOnly && !(save && preview && all)) || (save && !all) || (all && selected.size) || [...selected].some(arg => !/^(std|native)\//.test(arg))) {
  throw new Error('Usage: node scripts/sdk/check-typed.mjs [--preview] [--all [--write [--resolve]] | std/module ...]');
}
const dir = save ? stagingData() : undefined;
const catalog = await readCatalog(dir);
const mainOnly = mainOnlyModules(catalog);
const edition = preview ? 'preview' : 'main';
for (const name of selected) {
  if (!catalog.modules.some(m => m.path === name)) throw new Error('Unknown SDK module ' + name);
}
const probes = allProbes(catalog);
const queue = [];
for (const m of catalog.modules) for (const item of m.api) for (const v of item.variants) {
  if (!isFunction(v)) continue;
  const probe = probes.next().value;
  if (probe.symbol !== item.name || probe.module !== m.path) throw new Error('Mismatched example for ' + item.name);
  if (v.call.native) continue; // The host owns these entry points.
  if (!(v.versions & (preview ? 1 : 2))) continue;
  if (!all && (selected.size ? !selected.has(m.path) : !/\bDemo[A-Z]/.test(probe.source))) continue;
  queue.push(probe);
}
const prior = resolveOnly && validateReaders(catalog, edition, queue, typedSample,
  JSON.parse(gunzipSync(await readFile(join(dir, reportName(edition))))));
const pending = prior ? unresolvedReaders(queue, prior) : queue;
const total = pending.length;
if (!total) throw new Error('No typed examples selected');
if (new Set(pending.map(probe => probe.name)).size !== total) throw new Error('Duplicate example ID');
const work = await mkdtemp(join(tmpdir(), 'teyra-reader-code-'));
const env = { ...process.env, TEYRA_BUILD_WORKER: 'off', NO_COLOR: '1' };
let count = 0;
const failures = new Map();
const groups = new Map();
for (const probe of pending) {
  // Sibling examples may use the same SDK but must never share imports.
  const key = probe.module + ':' + probe.target;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(probe);
}
const batches = [];
for (const group of groups.values()) {
  const size = all && !resolveOnly ? 64 : 1;
  for (let i = 0; i < group.length; i += size) batches.push(group.slice(i, i + size));
}
batches.sort((a, b) => a.length - b.length);

async function check(batch) {
  const first = batch[0];
  const entry = 'run-' + first.name + '.te';
  let body;
  if (batch.length === 1) {
    body = typedSample(first);
  } else {
    body = batch.map((probe, i) => 'import * as source' + i + ' from "./case-' + probe.name + '";').join('\n');
  }
  await writeFile(join(work, entry), readerProgram(body) + '\n');
  try {
    await run(compiler, ['check', entry, '--target', first.target], {
      cwd: work, env, encoding: 'utf8', timeout: 160000, maxBuffer: 4 * 1024 * 1024,
    });
  } catch (e) {
    if (e.signal || e.killed || !e.stderr) throw e;
    if (batch.length > 1) {
      // Isolate cross-module conflicts and report only reproducible errors.
      const middle = Math.floor(batch.length / 2);
      await check(batch.slice(0, middle));
      await check(batch.slice(middle));
      return;
    }
    const message = e.stderr.trim().split('\n')[0];
    const missing = preview ? importDiagnostic(first, message, mainOnly) : null;
    failures.set(first.name, missing ?? sdkFailure(catalog.version, first.name, message));
    console.error(first.module + '#' + first.symbol, first.target, first.name,
      message.replaceAll(work, '<example>'));
  }
  const previous = count;
  count += batch.length;
  const step = total > 1000 ? 500 : 100;
  if (Math.floor(count / step) > Math.floor(previous / step)) console.log('Checked ' + count + '/' + total + ' examples');
}

async function worker() {
  while (batches.length) {
    const batch = batches.pop();
    for (const probe of batch) {
      const source = typedSample(probe);
      if (!source || /\bDemo[A-Z]|type check only/.test(source)) throw new Error('Incomplete example for ' + probe.symbol);
      if (batch.length > 1) await writeFile(join(work, 'case-' + probe.name + '.te'), source + '\n', { flag: 'wx' });
    }
    await check(batch);
  }
}

try {
  const checks = await Promise.allSettled(Array.from({ length: jobs }, worker));
  for (const result of checks) if (result.status === 'rejected') throw result.reason;
  if (count !== total) throw new Error('Incomplete reader run');
  if (save) {
    const report = readerReport(catalog, edition, queue, typedSample,
      prior ? resolveFailures(prior, failures) : failures);
    validateReaders(catalog, edition, queue, typedSample, report);
    const name = reportName(edition);
    const temp = join(dir, '.' + name + '.' + process.pid);
    try {
      await writeFile(temp, encodeReaders(report), { flag: 'wx' });
      await rename(temp, join(dir, name));
    } finally {
      await rm(temp, { force: true });
    }
  }
  console.log((count - failures.size) + '/' + total + ' typed reader examples accepted by teyra check (' +
    (preview ? catalog.version : catalog.revision.slice(0, 12)) + ')');
  if (failures.size) process.exitCode = 1;
} finally {
  await rm(work, { recursive: true, force: true });
}
