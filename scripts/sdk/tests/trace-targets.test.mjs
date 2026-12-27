import { test } from 'node:test';
import assert from 'node:assert/strict';
import { targetFor } from '../trace-tests.mjs';

test('example tracing uses the entry point guard, target-os and device probes', () => {
  assert.equal(targetFor('tests/tcp_tls_bare_eof_client.te',
    '// A fixture.\n@cfg(os == "linux" && arch == "aarch64") {\n'), 'aarch64-unknown-linux6.1-gnu');
  assert.equal(targetFor('tests/fixtures/os/demo.te', '// expect: run\n// target-os: windows\n'),
    'x86_64-pc-windows10.0-msvc');
  assert.equal(targetFor('tests/ml_cudnn_source.te', ''), 'x86_64-unknown-linux6.1-gnu');
  assert.equal(targetFor('tests/ml_nccl_device_gate.te', ''), 'x86_64-unknown-linux6.1-gnu');
  assert.equal(targetFor('tests/storage_snapshot_android_probe.te', ''), 'aarch64-linux-android33');
  assert.equal(targetFor('tests/foo.te', 'fn main() {}'), '');
});
