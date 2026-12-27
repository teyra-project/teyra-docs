import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { setImmediate as flush } from 'node:timers/promises';
import assert from 'node:assert/strict';
import test from 'node:test';

const script = readFileSync(new URL('../../../landing/src/assets/app.js', import.meta.url), 'utf8');

async function view(text, ok = true) {
  const parts = {
    '[data-release-assets]': { hidden: false },
    '[data-release-status]': { hidden: true },
    '[data-release-version]': { textContent: 'Release Preview' },
  };
  const install = {
    dataset: { releaseIndex: '/teyra-language/releases/preview.txt' },
    querySelector: selector => parts[selector],
  };
  let request;
  runInNewContext(script, {
    document: {
      querySelector: selector => selector === '[data-release-index]' ? install : null,
      querySelectorAll: () => [],
    },
    window: { addEventListener() {} },
    async fetch(url, options) {
      request = [url, options.cache];
      return { ok, text: async () => text };
    },
  });
  await flush();
  assert.deepEqual(request, [install.dataset.releaseIndex, 'no-cache']);
  return {
    title: parts['[data-release-version]'].textContent,
    commands: !parts['[data-release-assets]'].hidden,
    error: !parts['[data-release-status]'].hidden,
  };
}

test('installation section reads the active version from the installer manifest', async () => {
  for (const eol of ['\n', '\r\n']) {
    const data = ['teyra-preview-v1', 'version v1.2.3-preview.12',
      'linux-x64 ' + 'd'.repeat(64) + ' teyra-linux-x64.tar.gz', ''].join(eol);
    assert.deepEqual(await view(data), { title: 'Teyra v1.2.3-preview.12', commands: true, error: false });
  }
});

test('an unavailable or malformed release does not advertise installation', async () => {
  const fallback = { title: 'Release Preview', commands: false, error: true };
  for (const body of ['<!doctype html>', 'teyra-preview-v1\nversion v1.0.0-preview.1\n',
    'teyra-preview-v1\nversion <invalid>\nx', 'teyra-preview-v2\nversion v1.0.0-preview.1\nx']) {
    assert.deepEqual(await view(body), fallback);
  }
  assert.deepEqual(await view('', false), fallback);
});
