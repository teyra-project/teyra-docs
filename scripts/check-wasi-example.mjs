// Exercise the WASI branch of the published example, including errors from
// the host. A native run only checks two cases in the portable color mapper.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { WASI } from 'node:wasi';
import { exampleTarget } from './sdk/example-commands.mjs';

const file = 'recipe-core-random.te';
const target = exampleTarget(file);
assert.equal(target, 'wasm32-wasip1');
const colors = ['coral', 'jade', 'indigo', 'amber'];

async function run(module, { byte, randomError = 0, writeError = 0 } = {}) {
  const wasi = new WASI({ version: 'preview1', returnOnExit: true, args: [], env: {}, preopens: {} });
  const imports = wasi.getImportObject();
  const host = imports.wasi_snapshot_preview1;
  const random = host.random_get;
  let instance;
  let draws = 0;
  let text = '';
  host.random_get = (ptr, size) => {
    draws++;
    assert.equal(size, 1);
    if (randomError) return randomError;
    if (byte === undefined) return random(ptr, size);
    new Uint8Array(instance.exports.memory.buffer, ptr, size)[0] = byte;
    return 0;
  };
  host.fd_write = (fd, vectors, count, written) => {
    assert.equal(fd, 1);
    if (writeError) return writeError;
    const memory = new DataView(instance.exports.memory.buffer);
    let size = 0;
    for (let i = 0; i < count; i++) {
      const ptr = memory.getUint32(vectors + 8 * i, true);
      const length = memory.getUint32(vectors + 8 * i + 4, true);
      text += Buffer.from(memory.buffer, ptr, length).toString('utf8');
      size += length;
    }
    memory.setUint32(written, size, true);
    return 0;
  };
  instance = await WebAssembly.instantiate(module, imports);
  const status = wasi.start(instance);
  assert.equal(draws, 1);
  assert.equal(status, randomError || writeError);
  if (status) assert.equal(text, '');
  else if (byte === undefined) assert.ok(colors.some(color => text === color + '\n'));
  else assert.equal(text, colors[byte % colors.length] + '\n');
}

const work = mkdtempSync(join(tmpdir(), 'teyra-doc-wasi-'));
try {
  const src = join(work, file);
  copyFileSync(resolve(import.meta.dirname, '..', 'examples', file), src);
  for (const mode of ['dev', 'prod']) {
    const artifact = join(work, mode + '.wasm');
    execFileSync(process.env.TEYRA || 'teyra', [
      'build', src, '--target', target, '--' + mode, '-o', artifact,
    ], { stdio: 'inherit', timeout: 180_000 });
    const module = await WebAssembly.compile(readFileSync(artifact));
    for (const byte of [0, 1, 2, 3, 252, 253, 254, 255]) await run(module, { byte });
    for (const randomError of [28, 63]) await run(module, { randomError });
    await run(module, { byte: 7, writeError: 29 });
    await run(module);
    console.log(file, mode, 'passed output, host error and system randomness checks');
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
