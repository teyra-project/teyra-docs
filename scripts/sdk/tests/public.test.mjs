import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPath, checkPage } from '../../check-public.mjs';
import { site } from '../../../landing/src/site.mjs';

test('the publication check stays on the site and rejects redirects', async () => {
  assert.equal(buildPath(''), 'index.html');
  assert.equal(buildPath('en/sdk/api/'), 'en/sdk/api/index.html');
  assert.equal(buildPath('assets/sdk-reference/search.json'), 'assets/sdk-reference/search.json');
  for (const path of ['../private/', 'sdk/../../', './', '/sdk/', '//host/', 'https://host', '%2e%2e/',
      'file://test', 'a\\b', 'foo?key=value', 'book/#setup']) assert.throws(() => buildPath(path));
  await checkPage('book/', path => {
    assert.equal(path, 'book/index.html');
    return Buffer.from('current');
  }, (url, options) => {
    assert.equal(url.href, site.url + 'book/');
    assert.equal(options.redirect, 'error');
    return new Response('current');
  });
});

test('a successful HTTP response can still be an obsolete handbook', async () => {
  const local = () => Buffer.from('edition-2');
  await assert.rejects(checkPage('sdk/', local, () => new Response('edition-1')), /differ from dist/);
  await assert.rejects(checkPage('sdk/', local, () => new Response('', { status: 404 })), /HTTP 404/);
});
