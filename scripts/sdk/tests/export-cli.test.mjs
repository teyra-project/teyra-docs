import test from 'node:test';
import assert from 'node:assert/strict';
import { packPage } from '../export-cli.mjs';
import { resolveSymbol } from '../catalog.mjs';

// Decode independently using the compiler's documented byte format.
function expand(base64) {
  const data = Buffer.from(base64, 'base64');
  const result = [];
  for (let i = 0; i < data.length;) {
    const tag = data[i++];
    if (tag < 128) {
      for (let n = 0; n <= tag; n++) result.push(data[i++]);
    } else {
      const distance = data.readUInt16LE(i);
      i += 2;
      assert.ok(distance > 0 && distance <= result.length);
      for (let n = 0; n < tag - 128 + 4; n++) result.push(result[result.length - distance]);
    }
  }
  return Buffer.from(result);
}

test('portable reference pages handle overlapping matches, UTF-8 and literal boundaries', () => {
  const binary = Buffer.alloc(38 * 1024);
  let seed = 42;
  for (let i = 0; i < binary.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    binary[i] = seed >>> 24;
  }
  for (const bytes of [Buffer.from('Список · 画面 ✨\n'.repeat(400)), Buffer.alloc(15000, 127),
    ...[1, 4, 5, 127, 128, 129, 131, 256, binary.length].map(n => binary.subarray(0, n))]) {
    const encoded = packPage(bytes);
    assert.ok(encoded.length < 60000);
    assert.deepEqual(expand(encoded), bytes);
  }
  assert.throws(() => packPage(Buffer.alloc(0)));
  assert.throws(() => packPage(Buffer.alloc(binary.length + 1)));
});

test('a local fallback keeps disjoint public platform exports and masks private imports', () => {
  const name = 'nativeClipboard';
  const paths = new Map(['api', 'ios', 'private'].map(path => [path, { file: path, source: path + '.te' }]));
  const api = (mask, imports = []) => ({
    symbols: new Map([[name, [{ kind: 'function', signature: 'export fn nativeClipboard()', mask }]]]), imports,
  });
  const reexport = (from, exported) => ({ from, exported, mask: 0xfff, bindings: [[name, name]] });
  const parsed = new Map([
    ['api', api(0xc00, [reexport('ios', true), reexport('private', false)])],
    ['ios', api(0xcc0)], ['private', api(3)],
  ]);
  const rows = resolveSymbol(name, 'api', { paths }, parsed);
  assert.deepEqual(rows.map(v => [v.definingModule, v.mask]), [['api', 0xc00], ['ios', 0xc0]]);
});
