import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

// Only execute these deterministic local programs. Other examples can open a
// window, contact a service, request device access or expect an application host.
const programs = {
  hello: 'Hello, Teyra!',
  'read-api': '3\nwinter.jpg\n2\n2026',
  events: '42',
  basics: 'Notebook\n1000',
  'modules/main': 'Hello, Teyra!',
  'workshop-labels/src/main': '1 item\n3 items',
  'module-assets': 'Embedded at build time',
  'workshop-target': ({ os, arch }) => (os === 'linux' ? 'linux' : 'other') + ' / ' + arch,
  'target-conditions': ({ os }) => os === 'macos' ? 'macOS' : 'Other target',
  'const-generics': '3\n4\n6',
  'types-at-compile-time': '42\nAda\ntrue',
  'checked-macros': '42\nyes\n7',
  'generated-items': '42',
  'functions-and-operators': '42\nnumber!\nready',
  'dynamic-interfaces': '5\n3',
  'native-type-query': 'true\nReady',
  'typed-native': '42',
  'nullable-flow': 'Ada\nGuest',
  data: 'Tracking: AB123',
  'record-patterns': 'Ada\ntrue\n43',
  'array-patterns': '10\n20\n2\n42\ntrue',
  'match-borrows': '42',
  inventory: 'Reserved: 3\nKeyboard: 9 left\nKeyboard',
  borrows: 'Release notes\nPublished',
  'memory-handles': 'Ready\n3\n3',
  'defer-captures': 'work\nclose first\nclose second\n2\n3\ncompleted',
  'cycle-close': 'work\n7',
  'atomic-counter': '4\n7',
  'main/take-owned-field': '42\ncleared',
  'replace-owned-field': '42\ncleared',
  'reference-places': '17\n20\n4',
  'reference-results': 'Anna\nAnn',
  'array-slices': '2\n20',
  'scoped-global': '8',
  'scoped-async-borrow': '11\n11',
  'owned-fields': 'Inbox\nReady',
  tasks: 'Runtime → Parser\n3',
  timer: 'Ready',
  'workshop-await': '7: remaining 2\n8: sold out\n9: unknown item',
  'structured-tasks': 'true\nchild finished\n42\ntrue',
  'typed-context': 'false\nrequest\nfalse',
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
const select = process.argv.slice(2).filter(arg => arg !== '--preview' && arg !== '--');
if (select.some(arg => arg.startsWith('-'))) {
  throw new Error('Usage: node scripts/run-book-examples.mjs [--preview] [name ...]');
}
const work = mkdtempSync(join(tmpdir(), 'teyra-book-'));
const options = {
  cwd: work,
  encoding: 'utf8',
  env: { ...process.env, TEYRA_BUILD_WORKER: 'off', TMPDIR: work, TEMP: work, TMP: work, NO_COLOR: '1' },
};
function matches(value, expected) {
  // A CLI diagnostic must leave stdout empty, including whitespace.
  if (expected === '') return value === '';
  const text = value.replaceAll('\r\n', '\n').replace(/\n$/, '');
  return expected instanceof RegExp ? expected.test(text) : text === expected;
}

// Node may run under a different architecture from the Teyra compiler.
let host;
function hostProfile(source) {
  if (host) return host;
  const index = join(work, 'host.json');
  const result = spawnSync(compiler, ['index', source, '-o', index], { ...options, timeout: 150000 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('teyra index failed: ' + result.stdout + result.stderr);
  const { profiles } = JSON.parse(readFileSync(index, 'utf8'));
  if (profiles.length !== 1 || !profiles[0].os || !profiles[0].arch) throw new Error('Expected one host profile.');
  host = { os: profiles[0].os, arch: profiles[0].arch };
  return host;
}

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
      const output = typeof expected === 'function' ? expected(hostProfile(source)) : expected;
      const cases = Array.isArray(output) ? output : [[[], output]];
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
console.log(passed + ' cases passed, ' + failures + ' failures (' + (preview ? 'Preview' : 'main') + ').');
if (failures) process.exitCode = 1;
