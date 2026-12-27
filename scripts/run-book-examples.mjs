import { cpSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

// Only execute these deterministic local programs. Other examples can open a
// window, contact a service, request device access or expect an application host.
const programs = {
  hello: 'Hello, Teyra!',
  events: '42',
  basics: 'Notebook\n1000',
  'modules/main': 'Hello, Teyra!',
  data: 'Tracking: AB123',
  'match-borrows': '42',
  'main/take-owned-field': '42\ncleared',
  'replace-owned-field': '42\ncleared',
  'reference-places': '17\n20\n4',
  'owned-fields': 'Inbox\nReady',
  tasks: 'Runtime → Parser\n3',
  'unicode-text': 'Visible characters: 1\n2',
  'schema-codecs': 'Ada',
  configuration: '8080',
  config: '127.0.0.1:9000',
  cart: '5250\n9400',
  'cli/main': [
    [[], '8080'],
    [['-p', '9000'], '9000'],
    [['--port', '4000'], '4000'],
    [['--version'], 'serve 1.0'],
    [['--help'], /^Usage: serve \[OPTIONS\][\s\S]*-p, --port <INTEGER>.*\[default: 8080\]/],
    [['-p', '0'], '', 2, 'Port must be between 1 and 65535'],
    [['--helpful'], '', 2, "unknown option '--helpful'"],
  ],
};
const input = process.env.TEYRA || 'teyra';
const compiler = /[\\/]/.test(input) ? resolve(input) : input;
const preview = process.argv.includes('--preview');
const select = process.argv.slice(2).filter(s => !s.startsWith('--'));
const work = mkdtempSync(join(tmpdir(), 'teyra-book-'));
const options = {
  cwd: work,
  encoding: 'utf8',
  env: { ...process.env, TEYRA_BUILD_WORKER: 'off', NO_COLOR: '1' },
};
const clean = value => (value ?? '').replaceAll('\r\n', '\n').trimEnd();
const matches = (value, expected) => expected instanceof RegExp ? expected.test(clean(value)) : clean(value) === expected;
let passed = 0;
let failures = 0;
try {
  cpSync(resolve(import.meta.dirname, '../examples'), join(work, 'examples'), {
    recursive: true, filter: path => !['dist', '.DS_Store', '.teyra'].includes(basename(path)),
  });
  for (const [key, expected] of Object.entries(programs)) {
    if (preview && key.startsWith('main/')) continue;
    if (select.length && !select.some(x => key.includes(x))) continue;
    const bin = join(work, 'out');
    mkdirSync(bin);
    try {
      const path = join(bin, process.platform === 'win32' ? 'book.exe' : 'book');
      const source = join(work, 'examples', key + '.te');
      const build = spawnSync(compiler, ['build', source, '--memory-check', '-o', path], { ...options, timeout: 150000 });
      if (build.status !== 0) {
        console.error(key, build.error ?? build.stdout + build.stderr);
        failures++;
        continue;
      }
      const cases = Array.isArray(expected) ? expected : [[[], expected]];
      for (const [args, out, status = 0, err = ''] of cases) {
        const result = spawnSync(path, args, { ...options, timeout: 15000 });
        if (result.status !== status || !matches(result.stdout, out) || !matches(result.stderr, err)) {
          failures++;
          console.error(key, args, result.error ?? {
            expected: { out, status, err },
            actual: { out: result.stdout, status: result.status, err: result.stderr, signal: result.signal },
          });
        } else passed++;
      }
      console.log(key + ' (' + cases.length + ')');
    } finally {
      rmSync(bin, { recursive: true, force: true });
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
if (passed + failures === 0) throw new Error('No program matched.');
console.log(passed + ' cases passed, ' + failures + ' failures.');
if (failures) process.exitCode = 1;
