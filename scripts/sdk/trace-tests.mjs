// This is an optional *refresh* step. No compiler or network is needed by a
// normal website build. Only use a trusted checkout and bootstrap compiler.
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { cpSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { saveTestExamples } from './test-examples.mjs';
import { stagingData } from './snapshot.mjs';

const run = promisify(execFile);
const env = { ...process.env, TEYRA_BUILD_WORKER: 'off', NO_COLOR: '1' };
const executable = process.platform === 'win32' ? 'teyra.exe' : 'teyra';
const jobs = Number(process.env.JOBS || 2);
if (!Number.isSafeInteger(jobs) || jobs < 1 || jobs > 16) throw new Error('JOBS must be between 1 and 16');

function replaceOnce(text, before, after) {
  if (text.split(before).length !== 2) throw new Error('Compiler hook has changed. Review ' + before);
  return text.replace(before, after);
}

function compilerSnapshot(repository, work, revision) {
  if (!/^[a-f0-9]{40}$/.test(revision)) throw new Error('Expected a committed SDK revision');
  const root = join(work, 'source');
  const archive = join(work, 'source.tar');
  mkdirSync(root);
  execFileSync('git', ['archive', '--output=' + archive, revision], { cwd: repository });
  execFileSync('tar', ['-xf', archive, '-C', root]);
  const project = join(root, 'compiler/project');
  copyFileSync(join(import.meta.dirname, 'document_calls.te'), join(project, 'document_calls.te'));
  const driver = join(project, 'driver.te');
  const declare = 'export enum TestEntry';
  const emit = '    let compiled = completeCheckedProject(options, entry, root, profile, projectGraph, expanded,';
  const src = replaceOnce(readFileSync(driver, 'utf8'), declare, 'import { documentCalls } from "./document_calls";\n' + declare);
  writeFileSync(driver, replaceOnce(src, emit, '    if !options.emit { documentCalls(projectGraph, checked.checker.checkedView(), checked.checker.checkedLambdasView()); }\n' + emit));
  const target = join(root, 'bin');
  mkdirSync(target, { recursive: true });
  const local = join(repository, 'bin', executable);
  const tool = process.env.TEYRA || (existsSync(local) ? local : executable);
  const bootstrap = /[\\/]/.test(tool) ? resolve(tool) : tool;
  const opts = { cwd: root, env, stdio: 'inherit' };
  execFileSync(bootstrap, ['build', 'compiler/main.te', '--dev', '-o', join(target, executable)], opts);
  const generator = join(work, process.platform === 'win32' ? 'bundle.exe' : 'bundle');
  execFileSync(bootstrap, ['build', 'tools/generate_std_bundle.te', '--dev', '-o', generator], opts);
  execFileSync(generator, ['--project', root], opts);
  cpSync(join(root, 'std'), join(target, 'std'), { recursive: true });
  return root;
}

function* files(dir) {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    if (f.isSymbolicLink() || f.name.startsWith('.')) continue;
    const path = join(dir, f.name);
    if (f.isDirectory()) yield* files(path);
    else if (f.isFile() && f.name.endsWith('.te')) yield path;
  }
}

export function targetFor(file, source) {
  // A fixture may describe a different OS from the machine refreshing the docs.
  // Prefer its explicit test contract or the guard around the whole file.
  const targets = {
    android: 'aarch64-linux-android33', ios: 'aarch64-apple-ios16.0-simulator',
    linux: 'x86_64-unknown-linux6.1-gnu', windows: 'x86_64-pc-windows10.0-msvc',
    macos: 'aarch64-apple-macosx14.0',
  };
  const declared = source.match(/^\/\/ target-os:[ \t]*([a-z ]+)/m)?.[1].trim().split(/ +/);
  const guard = source.match(/^(?:\s|\/\/[^\n]*\n)*@cfg\s*\(\s*os\s*==\s*"(\w+)"(?:\s*&&\s*arch\s*==\s*"(\w+)")?\s*\)\s*\{/);
  const named = file.match(/(?:^|[./_-])(android|ios|linux|windows)[./_-]/)?.[1];
  let os = named;
  if (/^tests\/ml_(?:cuda|cudnn|dlpack_cuda|nccl)/.test(file)) os = 'linux';
  if (guard) os = guard[1];
  if (declared?.length && !declared.includes(os)) os = declared[0];
  if (file === 'tests/mobile_bounded_fs_source_test.te') os = 'ios';
  if (os === 'linux' && guard?.[2] === 'aarch64') return 'aarch64-unknown-linux6.1-gnu';
  return Object.hasOwn(targets, os) ? targets[os] : '';
}

// A large integration test can miss its deadline while other compiler
// processes are busy. A timeout is never evidence of an invalid example.
export async function runTrace(check, timeout = 160000) {
  try {
    return await check(timeout);
  } catch (error) {
    if (!error.killed || error.signal !== 'SIGTERM') throw error;
    return check(Math.max(timeout * 2, 600000));
  }
}

export async function trace(root, directory, file, digest, target) {
  const dest = join(directory, file.replaceAll('/', '--') + '.json');

  if (existsSync(dest)) {
    const previous = JSON.parse(readFileSync(dest));
    if (previous.digest === digest && previous.target === target && previous.status === 0) return;
  }
  try {
    const { stdout } = await runTrace(timeout => run(join(root, 'bin', executable), [
      'check', file, ...(target ? ['--target', target] : []),
    ], { cwd: root, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout }));
    const calls = [];
    for (const row of new Set(stdout.split(/\r?\n/))) {
      if (!row.startsWith('SDKCALL\t')) continue;
      const [, start, end, line, identity, from, path, at] = row.split('\t');
      if (!identity.startsWith('@standard:')) continue;
      calls.push([Number(start), Number(end), Number(line), identity.split('@specialization:')[0], from, path, Number(at || 0)]);
    }
    writeFileSync(dest, JSON.stringify({ file, status: 0, calls, digest, target }));
  } catch (err) {
    if (err.signal || err.killed || !err.stderr || typeof err.code !== 'number') throw err;
    if (process.env.TEYRA_DOC_DIAGNOSTICS === '1') {
      const reason = String(err.stderr || err.message).replaceAll(root + sep, '').split(/\r?\n/)[0];
      console.error('Skipped', file, target || 'host', reason.slice(0, 280));
    }
    // A project-specific fixture may require a different build environment.
    // Keep only a count of exclusions. No machine paths reach the archive.
    writeFileSync(dest, JSON.stringify({ file, status: 1, digest, target }));
  }
}

export async function collect(root, directory, catalog, output) {
  mkdirSync(directory, { recursive: true });
  const queue = [];
  for (const base of ['std', 'tests']) for (const path of files(join(root, base))) {
    const file = relative(root, path).split(sep).join('/');
    const body = readFileSync(path);
    if (body.length > 900000 || /\/(invalid|negative|fail|bad|reject|broken|should_fail)\//.test(file)) continue;
    const text = body.toString('utf8');
    if (file.includes('/fixtures/') && !/^\/\/ expect: (run|pass|check)\s*$/m.test(text)) continue;
    if (!/(std|native)\//.test(text) || !/^\s*(test\s+"|(?:export\s+|async\s+)?fn main\()/m.test(text)) continue;
    queue.push([file, createHash('sha256').update(body).digest('hex'), targetFor(file, text)]);
  }
  let progress = 0;
  const total = queue.length;
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (queue.length) {
      const [file, digest, target] = queue.pop();
      await trace(root, directory, file, digest, target);
      if (++progress % 100 === 0) console.log('Checked ' + progress + '/' + total + ' input files');
    }
  }));
  saveTestExamples(directory, root, catalog, output);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  if (!process.argv[2]) throw new Error('Usage: node scripts/sdk/trace-tests.mjs <compiler-repo>');
  const work = mkdtempSync(join(tmpdir(), 'teyra-sdk-examples-'));
  try {
    const data = stagingData();
    const catalog = JSON.parse(gunzipSync(readFileSync(join(data, 'sdk-api.json.gz'))));
    const checkout = compilerSnapshot(resolve(process.argv[2]), work, catalog.revision);
    await collect(checkout, join(work, 'traces'), catalog, join(data, 'sdk-examples.json.gz'));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
