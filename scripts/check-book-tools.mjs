// Run the book's CLI examples outside the checkout. Add --suite-coverage for
// compilers that can merge coverage from separately compiled test files.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
assert(args.every(arg => arg === '--suite-coverage'), 'Usage: node scripts/check-book-tools.mjs [--suite-coverage]');
const input = process.env.TEYRA || 'teyra';
const compiler = /[\\/]/.test(input) ? resolve(input) : input;
const examples = resolve(import.meta.dirname, '../examples');
const work = realpathSync(mkdtempSync(join(tmpdir(), 'teyra-book-tools-')));
const file = name => join(work, name);
const text = name => readFileSync(file(name), 'utf8');
const json = name => JSON.parse(text(name));
const entry = 'src/main.te';
const price = 'tests/prices-test.te';
const calendar = 'tests/calendar-property-test.te';
let commands = 0;

function run(argv, { cwd = work, status = 0 } = {}) {
  const result = spawnSync(compiler, argv, {
    cwd, encoding: 'utf8', timeout: 180000, maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, TEYRA_BUILD_WORKER: 'off', TMPDIR: work, TEMP: work, TMP: work, NO_COLOR: '1' },
  });
  if (result.error) throw result.error;
  const output = result.stdout + result.stderr;
  assert.equal(result.status, status, 'teyra ' + argv.join(' ') + '\n' + output);
  commands++;
  return argv[0] === 'run' ? result.stdout : output;
}

function checkSource() {
  assert.match(run(['check', entry]), /checked .*main\.te/);
  run(['check', entry, '--target', 'x86_64-unknown-linux-gnu']);
  assert.equal(run(['run', entry, '--memory-check']).replaceAll('\r\n', '\n'), 'Inbox\nReady\n');
  const original = text(entry);
  assert.match(run(['fmt', entry, '--check'], { status: 1 }), /would reformat/);
  assert.equal(text(entry), original);
  run(['fmt', entry]);
  run(['fmt', entry, '--check']);
  run(['lint', entry, '--max-line-length', '100']);
  assert.match(run(['lint', entry, '--max-line-length', '30'], { status: 1 }),
    /main\.te:1:31: \[max-line-length\] line has 31 columns \(maximum 30\)/);
  console.log('Checked types, formatting and the line-length diagnostic.');
}

function checkExercises() {
  // Start each deliberate mistake from the published source, including the
  // two independent edits to the same macro invocation file.
  const exercises = [
    ['const-generics.te', 'first<int, 2>', 'first<int, 3>', /fixed array expects 3 elements, found 2/],
    ['workshop-await.te', '(await pending)?', 'await pending', /expected int, found Result<int, string>/],
    ['checked-macros.te', 'then "yes" otherwise', 'then "yes" else', /token rule does not match this input/],
    ['checked-macros.te', 'increment, 41', 'increment, "41"', /expected int, found string/],
  ];
  for (const [name, before, after, diagnostic] of exercises) {
    const original = readFileSync(join(examples, name), 'utf8');
    assert.equal(original.split(before).length, 2, 'Expected one ' + before + ' in ' + name);
    writeFileSync(file(name), original.replace(before, after));
    assert.match(run(['check', name], { status: 1 }), diagnostic);
  }
  console.log('Checked the fixed array, await and macro diagnostics.');
}

function checkProject() {
  run(['create', 'parcel', '--type', 'cli']);
  const cwd = file('parcel');
  const manifest = json('parcel/project.json');
  assert.equal(manifest.entry, 'src/main.te');
  assert.equal(manifest.targets.local, 'host');
  manifest.entry = 'src/target.te';
  manifest.targets.linux = 'x86_64-unknown-linux-gnu';
  writeFileSync(file('parcel/project.json'), JSON.stringify(manifest));

  const target = join(cwd, manifest.entry);
  const source = readFileSync(join(examples, 'workshop-target.te'), 'utf8');
  writeFileSync(target, source);
  const report = run(['check', '--all-targets'], { cwd });
  for (const profile of ['local', 'linux']) {
    assert(report.includes('target.te [' + profile + ']'), report);
  }
  assert.match(run(['run', 'src/main.te'], { cwd }), /^Hello from parcel!\r?\n$/);
  assert.equal(json('parcel/project.json').entry, manifest.entry);

  const wrong = source.replace('=> "linux"', '=> 123');
  assert.notEqual(wrong, source);
  writeFileSync(target, wrong);
  const failure = run(['check', '--all-targets'], { cwd, status: 1 });
  assert.match(failure, /target\.te:\d+:\d+: return value has an incompatible type/);
  console.log('Checked the project entry, explicit file override and a Linux-only type error.');
}

function checkTests() {
  run(['test', 'tests', '--memory-check', '--jobs', '1', '--report-json', 'tests.json']);
  const suite = json('tests.json');
  assert.equal(suite.summary.file_count, 2);
  assert.equal(suite.summary.passed_test_count, 2);
  assert.equal(suite.summary.failed_test_count, 0);
  const tests = suite.files.flatMap(f => f.tests);
  assert.deepEqual(tests.map(t => t.checks), [1, 1]);
  const titles = tests.map(t => t.title).sort();
  assert.deepEqual(titles, ['discount reduces the total', 'epoch days survive a calendar round trip']);

  run(['test', 'tests', '-t', 'discount', '--report-json', 'discount.json']);
  const selected = json('discount.json');
  assert.equal(selected.summary.passed_test_count, 1);
  assert.equal(selected.summary.filtered_test_count, 1);
  assert.equal(selected.summary.no_tests_selected_file_count, 1);
  assert.deepEqual(selected.files.flatMap(f => f.tests.map(t => t.title)), ['discount reduces the total']);

  // Exercise the deliberate failure from the chapter only on the temporary copy.
  const source = text(calendar);
  const wrong = source.replace('== i64(days)', '== i64(days) + i64(1)');
  assert.notEqual(wrong, source);
  writeFileSync(file(calendar), wrong);
  const failure = run(['test', calendar], { status: 1 });
  assert.match(failure, /property failed: seed=47 iteration=0 shrink_steps=1 shrink_candidates=1 counterexample=0\b/);
  writeFileSync(file(calendar), source);
  console.log('Checked two tests, one filtered result and the reduced counterexample.');
}

function checkCoverage() {
  run(['test', price, '--coverage']);
  const report = json('.teyra/coverage/report.json');
  const checkFile = (data, path, name) => {
    assert.equal(data.tool, 'teyra-coverage');
    const matches = data.files.filter(f => basename(f.path) === basename(path));
    assert.equal(matches.length, 1, 'Expected one coverage entry for ' + path);
    const [source] = matches;
    assert(source?.lines.some(line => line.function === name && line.hits > 0), 'Missing coverage for ' + name);
    assert(source.branch_hits > 0 && source.branch_hits <= source.branch_total);
    return [source.line_hits, source.line_total, source.branch_hits, source.branch_total];
  };
  const priceCounts = checkFile(report, price, 'discounted');
  assert.deepEqual(priceCounts, [7, 8, 14, 30]);
  run(['test', calendar, '--coverage', '--coverage-report', 'calendar-coverage.json']);
  const calendarCounts = checkFile(json('calendar-coverage.json'), calendar, 'roundTrip');
  assert.deepEqual(json('.teyra/coverage/report.json'), report);
  if (args.includes('--suite-coverage')) {
    run(['test', 'tests', '--coverage', '--jobs', '1', '--coverage-report', 'suite-coverage.json']);
    const merged = json('suite-coverage.json');
    assert.deepEqual(checkFile(merged, price, 'discounted'), priceCounts);
    assert.deepEqual(checkFile(merged, calendar, 'roundTrip'), calendarCounts);
    console.log('Checked two separate coverage reports and their merged counts.');
  } else console.log('Checked two separate coverage reports.');
}

function checkArtifacts() {
  run(['graph', entry, '--format', 'mermaid', '-o', 'ownership.mmd']);
  const diagram = text('ownership.mmd');
  const duplicate = run(['graph', entry, '--format', 'mermaid', '-o', 'ownership.mmd'], { status: 1 });
  assert.match(duplicate, /cannot create new generated output/);
  assert.equal(text('ownership.mmd'), diagram);
  assert.match(diagram, /n0 -\.->\|borrow label\| n2/);
  assert.match(diagram, /n0 ==>\|owns~ note\| n1/);
  run(['graph', entry, '--format', 'json', '-o', 'ownership.json']);
  const graph = json('ownership.json');
  assert.equal(graph.schema, 2);
  assert.deepEqual(graph.roots, ['main::Entry']);
  assert.deepEqual(graph.cycles, []);
  assert.equal(graph.edges.find(e => e.field === 'label').mutable, false);
  assert.deepEqual(graph.edges.map(e => [e.from, e.field, e.kind, e.to, e.indirect]), [
    ['main::Entry', 'label', 'borrow', 'opaque:string', false],
    ['main::Entry', 'note', 'owns', 'main::Note', true],
  ]);

  run(['index', entry, '--all-targets', '-o', 'symbols.json']);
  const index = json('symbols.json');
  assert.deepEqual(index.profiles.map(p => p.os).sort(), ['android', 'ios', 'linux', 'macos', 'windows']);
  for (const profile of index.profiles) {
    const source = profile.modules.find(m => m.file === index.entry);
    assert.deepEqual(source.declarations.map(d => d.name), ['Note', 'Entry', 'main']);
    const imports = profile.imports.filter(i => i.from === index.entry).map(i => i.specifier);
    assert.deepEqual(imports, ['std/io', 'std/memory']);
  }
  run(['emit-ir', entry, '-o', 'program.ll']);
  assert.match(text('program.ll'), /^define i32 @main\(/m);
  console.log('Checked ownership edges in Mermaid and JSON, five index profiles and LLVM IR.');
}

async function* replies(stream) {
  let data = Buffer.alloc(0);
  for await (const chunk of stream) {
    data = Buffer.concat([data, chunk]);
    while (true) {
      const split = data.indexOf('\r\n\r\n');
      if (split === -1) break;
      const length = data.toString('ascii', 0, split).match(/^Content-Length:\s*(\d+)$/im);
      assert(length, 'Missing LSP Content-Length');
      const end = split + 4 + Number(length[1]);
      if (data.length < end) break;
      const message = JSON.parse(data.toString('utf8', split + 4, end));
      data = data.subarray(end);
      if (Object.hasOwn(message, 'id') && !message.method) yield message;
    }
  }
  if (data.length && data.toString().includes('native language server is missing beside the compiler')) {
    yield { unavailable: true };
  } else {
    assert.equal(data.length, 0, 'Incomplete LSP response');
  }
}

async function checkLanguageServer() {
  const source = [
    'fn count(value: int): int => value + 1;', '', 'fn main() {',
    '    const total = count(4);', '    const copy = total;', '}', '',
  ].join('\n');
  const uri = pathToFileURL(file('sample.te')).href;
  writeFileSync(file('sample.te'), source);
  const child = spawn(compiler, ['lsp', '--stdio'], {
    cwd: work, timeout: 60000, killSignal: 'SIGKILL',
    env: { ...process.env, TEYRA_BUILD_WORKER: 'off', TMPDIR: work, TEMP: work, TMP: work, NO_COLOR: '1' },
  });
  const closed = once(child, 'close');
  let stderr = '', step = 1;
  child.stderr.setEncoding('utf8').on('data', text => { stderr += text; });
  child.stdin.on('error', error => { stderr += error.message; });
  function send(method, params, id) {
    const body = JSON.stringify({ jsonrpc: '2.0', method, params, id });
    child.stdin.write('Content-Length: ' + Buffer.byteLength(body) + '\r\n\r\n' + body);
  }
  function query(method, line, character) {
    send('textDocument/' + method, { textDocument: { uri }, position: { line, character } }, step);
  }
  // Wait for each response. An early shutdown can cancel pending semantic work.
  try {
    send('initialize', { processId: null, rootUri: pathToFileURL(work).href, capabilities: {} }, step);
    for await (const { id, result, error, unavailable } of replies(child.stdout)) {
      if (unavailable) {
        stderr += 'native language server is missing beside the compiler';
        continue;
      }
      assert.equal(id, step++);
      assert(!error, JSON.stringify(error));
      if (id === 1) {
        const caps = result.capabilities;
        assert(caps.hoverProvider && caps.definitionProvider && caps.completionProvider);
        send('initialized', {});
        send('textDocument/didOpen', { textDocument: { uri, version: 1, languageId: 'teyra', text: source } });
        query('hover', 4, 18);
      } else if (id === 2) {
        assert.match(result.contents.value, /\btotal: int\b/);
        query('definition', 3, 20);
      } else if (id === 3) {
        assert.equal(result.uri, uri);
        assert.deepEqual(result.range.start, { line: 0, character: 3 });
        query('completion', 4, 19);
      } else if (id === 4) {
        assert(result.items.some(item => item.label === 'total' && item.detail === 'total: int'));
        send('shutdown', null, step);
      } else {
        assert.equal(result, null);
        send('exit', null);
        child.stdin.end();
      }
    }
    const [code, signal] = await closed;
    if (step === 1 && code === 1 && stderr.includes('native language server is missing beside the compiler')) {
      console.log('Skipped LSP checks (no teyra-lsp beside this compiler).');
      return;
    }
    assert.equal(code, 0, 'LSP exit ' + (signal || code) + '\n' + stderr);
    assert.equal(step, 6, 'Missing LSP reply ' + step);
    commands++;
    console.log('Checked LSP initialization, hover, definition, completion and shutdown.');
  } finally {
    if (child.exitCode === null && !child.signalCode) child.kill('SIGKILL');
    await closed;
  }
}

try {
  mkdirSync(file('src'));
  mkdirSync(file('tests'));
  copyFileSync(join(examples, 'owned-fields.te'), file(entry));
  for (const path of [price, calendar]) copyFileSync(join(examples, basename(path)), file(path));
  checkSource();
  checkExercises();
  checkProject();
  checkTests();
  checkCoverage();
  checkArtifacts();
  await checkLanguageServer();
  console.log('Verified ' + commands + ' CLI invocations, including expected diagnostics.');
} finally {
  rmSync(work, { recursive: true, force: true });
}
