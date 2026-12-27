import { cpSync, mkdtempSync, readdirSync, appendFileSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const compiler = process.env.TEYRA ?? 'teyra';
const work = mkdtempSync(join(tmpdir(), 'teyra-doc-examples-'));
const examples = join(work, 'examples');
let failures = 0;
try {
  cpSync(resolve(root, 'examples'), examples, { recursive: true });
  for (const name of [...readdirSync(examples).filter(name => name.endsWith('.te')), 'modules/main.te']) {
    const source = join(examples, name);
    const code = readFileSync(source, 'utf8');
    const hasTests = /^test "/m.test(code);
    if (!hasTests && !/^(?:async )?fn main\(/m.test(code)) {
      appendFileSync(source, '\nfn main(): int => 0;\n');
    }
    const args = hasTests ? ['test', source, '--jobs', '1'] : ['check', source];
    const result = spawnSync(compiler, args, { cwd: work, encoding: 'utf8' });
    if (result.status !== 0) {
      failures++;
      console.error(name + '\n' + (result.error ?? result.stderr));
    } else {
      console.log(name);
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
process.exitCode = failures ? 1 : 0;
