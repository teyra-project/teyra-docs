import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { activate } from '../activate-snapshot.mjs';
import { files, selectedData, pointer } from '../snapshot.mjs';

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'teyra-reference-snapshot-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const next = join(root, 'next');
  mkdirSync(next);
  const write = (value, dir = next) => {
    for (const name of files) writeFileSync(join(dir, name), value + '/' + name);
  };
  write('legacy', root);
  write('current');
  return { root, next, write };
}

test('snapshot activation publishes an entire checked set and pins existing readers', t => {
  const { root, next, write } = fixture(t);
  assert.equal(selectedData(root), root);
  assert.equal(selectedData(root, next), next);
  const first = activate(root, next, dir => {
    assert.notEqual(dir, next);
    assert.equal(selectedData(root), root);
    assert.equal(readFileSync(join(dir, files[0]), 'utf8'), 'current/' + files[0]);
  });
  const old = selectedData(root);
  assert.equal(activate(root, next, () => {}), first);
  write('new');
  const second = activate(root, next, () => assert.equal(selectedData(root), old));
  assert.notEqual(first, second);
  for (const name of files) {
    assert.equal(readFileSync(join(old, name), 'utf8'), 'current/' + name);
    assert.equal(readFileSync(join(selectedData(root), name), 'utf8'), 'new/' + name);
  }
});

test('missing, rejected and modified datasets never displace the last good snapshot', t => {
  const { root, next, write } = fixture(t);
  const first = activate(root, next, () => {});
  const previous = selectedData(root);
  write('rejected');
  assert.throws(() => activate(root, next, () => { throw new Error('mismatch'); }), /mismatch/);
  assert.throws(() => activate(root, next, dir => write('changed', dir)), /changed during validation/);
  rmSync(join(next, files[2]));
  assert.throws(() => activate(root, next, () => assert.fail()), /ENOENT/);
  assert.equal(selectedData(root), previous);
  assert.deepEqual(readdirSync(join(root, 'snapshots')), [first]);
});

test('a malformed marker cannot select a path outside the data folder', t => {
  const { root } = fixture(t);
  writeFileSync(join(root, pointer), gzipSync(JSON.stringify({ generation: '../other' })));
  assert.throws(() => selectedData(root), /Invalid SDK snapshot/);
});
