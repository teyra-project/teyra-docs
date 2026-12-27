import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { generateCatalog } from './catalog.mjs';
import { stagingData } from './snapshot.mjs';

const args = process.argv.slice(2);
const local = args.at(-1) === '--working-tree';
if (local) args.pop();
const [repository, distribution, version] = args;
if (args.length !== 3 || !repository || !distribution || !/^v\d+\.\d+\.\d+-preview\.\d+$/.test(version ?? '')) {
  console.error('Usage: node scripts/sdk/refresh.mjs <compiler-repo> <preview-bin-dir> <preview-tag> [--working-tree]');
  process.exit(1);
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || command + ' exited with ' + result.status);
  return result.stdout.trim();
}

const data = stagingData();
const checkout = resolve(repository);
const preview = resolve(distribution);
// The parser itself uses main's syntax. The Preview is the comparison data
// and may be too old to compile a newer parser.
const executable = process.platform === 'win32' ? 'teyra.exe' : 'teyra';
const localCompiler = join(checkout, 'bin', executable);
const override = process.env.TEYRA;
const binary = override
  ? (/[\\/]/.test(override) ? resolve(override) : override)
  : (existsSync(localCompiler) ? localCompiler : join(preview, executable));
const bundle = JSON.parse(readFileSync(join(preview, 'std/.teyra-standard-bundle.json'), 'utf8'));
if (!version.startsWith('v' + bundle.compilerVersion + '-')) {
  throw new Error('Bundle version does not match ' + version);
}

const work = mkdtempSync(join(tmpdir(), 'teyra-sdk-reference-'));
try {
  const revision = run('git', ['rev-parse', 'main^{commit}'], checkout);
  const release = run('git', ['rev-parse', version + '^{commit}'], checkout);
  const snapshot = (ref, target, paths = []) => {
    const archive = join(work, ref + '.tar');
    mkdirSync(target);
    run('git', ['archive', '--format=tar', '--output=' + archive, ref, ...paths], checkout);
    run('tar', ['-xf', archive, '-C', target], work);
    rmSync(archive);
  };
  const source = join(work, 'main');
  const released = join(work, 'release');
  // Keep the parser build in a temporary checkout even for local SDK edits.
  snapshot(revision, source, local ? ['compiler'] : []);
  if (local) mkdirSync(join(source, 'tools'));
  snapshot(release, released, ['native/sdk']);
  const extractor = join(work, process.platform === 'win32' ? 'sdk-extract.exe' : 'sdk-extract');
  const recipe = 'tools/teyra_docs_extract.te';
  copyFileSync(join(import.meta.dirname, 'extract.te'), join(source, recipe));
  run(binary, ['build', recipe, '--dev', '-o', extractor], source);
  const output = join(work, 'sdk-api.json.gz');
  const report = generateCatalog({
    preview, source: local ? checkout : source, previewNative: join(released, 'native/sdk'), extractor, temp: work,
    version, revision: local ? null : revision, output, audit: join(work, 'sdk-api-audit.json'),
  });
  console.log(JSON.stringify(report, null, 2));
  if (report.unresolved.length) throw new Error('The SDK contains declarations missing from the reference');
  mkdirSync(data, { recursive: true });
  copyFileSync(output, join(data, 'sdk-api.json.gz'));
} finally {
  rmSync(work, { recursive: true, force: true });
}
