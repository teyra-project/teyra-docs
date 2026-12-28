import { existsSync, realpathSync, cpSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, appendFileSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { checkEntry, exampleTarget } from './sdk/example-commands.mjs';
import { tmpdir } from 'node:os';
import { readCatalog } from './sdk/site-api.mjs';
import { readScenarios } from './sdk/recipes.mjs';
import { basename, resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const input = process.env.TEYRA || 'teyra';
function resolveCompiler(command) {
  if (/[\\/]/.test(command)) return realpathSync(resolve(command));
  const locator = process.platform === 'win32' ? 'where.exe' : 'which';
  const result = spawnSync(locator, [command], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`Compiler not found on PATH: ${command}`);
  return realpathSync(result.stdout.trim().split(/\r?\n/)[0]);
}
const compiler = resolveCompiler(input);

// The release bundles services beside the executable. Compiled examples
// live in a separate temporary directory. Respect explicit provider paths.
function bundledService(file) {
  if (file === 'gpu-metal.te' && process.platform === 'darwin') {
    return servicePath('TEYRA_METAL_LIBRARY', 'libteyra_metal.dylib');
  }
  if (file.endsWith('/image-timeline-test.te')) {
    const name = { darwin: 'libteyra_ui_native.dylib', linux: 'libteyra_ui_native.so', win32: 'teyra_ui_native.dll' }[process.platform];
    return servicePath('TEYRA_UI_LIBRARY', name);
  }
  return {};
}

function servicePath(variable, name) {
  if (!name || process.env[variable]) return {};
  const library = resolve(compiler, '..', name);
  return existsSync(library) ? { [variable]: library } : {};
}

const preview = process.argv.includes('--preview');
// Only exclude workflows with an actual dependency absent in this Preview.
const requiresMain = new Map();
if (preview) for (const recipe of readScenarios(await readCatalog()).all) {
  if (recipe.requiresMain.length) requiresMain.set(recipe.file, recipe.requiresMain);
}
const skipProviders = process.argv.includes('--skip-providers');
const display = process.argv.includes('--display');
const headlessVideo = {
  SDL_VIDEO_DRIVER: 'dummy', SDL_VIDEODRIVER: 'dummy', SDL_RENDER_DRIVER: 'software',
  SDL_AUDIO_DRIVER: 'dummy', SDL_AUDIODRIVER: 'dummy',
};
const filters = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const work = mkdtempSync(join(tmpdir(), 'teyra-doc-examples-'));
const examples = join(work, 'examples');
let failures = 0;
let tests = 0;
let total = 0;

function* sources(path, prefix = '') {
  for (const entry of readdirSync(path, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      if (entry.name === 'providers' && skipProviders) continue;
      if (!['assets', '.teyra', 'dist'].includes(entry.name)) yield* sources(join(path, entry.name), prefix + entry.name + '/');
    } else if (entry.name.endsWith('.te') && (!prefix.endsWith('modules/') || entry.name === 'main.te')) {
      yield prefix + entry.name;
    }
  }
}

try {
  cpSync(resolve(root, 'examples'), examples, {
    recursive: true,
    filter: path => !['.teyra', 'dist', '.DS_Store'].includes(basename(path)),
  });
  cpSync(resolve(root, 'docs/public/examples/assets'), join(examples, 'assets'), { recursive: true });
  // CI and offline development can seed the same content-addressed archives
  // the compiler would otherwise fetch. No build products enter the sandbox.
  const archives = process.env.TEYRA_EXAMPLE_ARCHIVES;
  if (archives) {
    const files = readdirSync(archives, { withFileTypes: true })
      .filter(file => file.isFile() && /^[a-f0-9]{64}\.tar\.gz$/.test(file.name));
    for (const base of [examples, join(examples, 'main')]) {
      const dest = join(base, '.teyra/build/native-dependencies/sources');
      mkdirSync(dest, { recursive: true });
      for (const { name } of files) copyFileSync(join(archives, name), join(dest, name));
    }
  }
  for (const name of sources(examples)) {
    if (filters.length && !filters.some(filter => name.includes(filter))) continue;
    if (requiresMain.has(name)) {
      console.log('Requires main: ' + name + ' (' + requiresMain.get(name).join(', ') + ')');
      continue;
    }
    const source = join(examples, name);
    if (display && name === 'game-pass.te') {
      appendFileSync(source, readFileSync(join(root, 'scripts/fixtures/game-pass-test.te'), 'utf8'));
    }
    if (process.argv.includes('--metal') && name === 'gpu-metal.te') {
      appendFileSync(source, readFileSync(join(root, 'scripts/fixtures/gpu-metal-test.te'), 'utf8'));
    }
    if (process.argv.includes('--ffv1') && name === 'main/providers/ffv1.te') {
      appendFileSync(source, readFileSync(join(root, 'scripts/fixtures/ffv1-test.te'), 'utf8'));
    }
    if (process.argv.includes('--python') && name === 'providers/interop-python.te') {
      appendFileSync(source, readFileSync(join(root, 'scripts/fixtures/python-test.te'), 'utf8'));
    }
    if (name === 'main/providers/interop-mod.te') {
      appendFileSync(source, readFileSync(join(root, 'scripts/fixtures/interop-mod-test.te'), 'utf8'));
    }
    if (process.argv.includes('--source') && name === 'interop-source.te') {
      appendFileSync(source, readFileSync(join(root, 'scripts/fixtures/interop-source-test.te'), 'utf8'));
    }
    if (name === 'main/providers/interop-apple.te' && process.platform === 'darwin') {
      appendFileSync(source, readFileSync(join(root, 'scripts/fixtures/interop-apple-test.te'), 'utf8'));
    }
    const code = readFileSync(source, 'utf8');
    const hasTests = /^\s*test\s+"/m.test(code);
    if (!hasTests && !/^(?:async )?fn main\(/m.test(code)) {
      appendFileSync(source, '\n' + checkEntry + '\n');
    }
    total++;
    if (hasTests) tests++;
    const args = hasTests ? ['test', source, '--memory-check', '--jobs', '1'] : ['check', source];
    const target = exampleTarget(name);
    if (target) args.push('--target', target);
    if (name === 'main/providers/interop-apple.te' && process.platform !== 'darwin') {
      args.push('--target', 'aarch64-apple-macosx14.0');
    }
    const result = spawnSync(compiler, args, {
      cwd: work, encoding: 'utf8', timeout: 300000,
      env: { ...process.env, TEYRA_EXAMPLE_COMPILER: compiler, TMPDIR: work, TMP: work, TEMP: work, ...bundledService(name),
        ...(name.startsWith('providers/game-') ? headlessVideo : {}), TEYRA_BUILD_WORKER: 'off', NO_COLOR: '1' },
    });
    if (result.status !== 0) {
      failures++;
      console.error(name + '\n' + (result.error ?? result.stdout + result.stderr));
    } else console.log(name);
  }
  if (!total) throw new Error('No example matched.');
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log((total - failures) + '/' + total + ' examples accepted including ' + tests + ' test files (' + (preview ? 'Preview' : 'main') + ').');
process.exitCode = failures ? 1 : 0;
