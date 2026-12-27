import test from 'node:test';
import assert from 'node:assert/strict';
import { libraries, libraryDescriptions, librarySidebar, loadLibraries, parentPaths } from '../libraries.mjs';

const example = paths => libraries({ modules: paths.map(path => ({ path, api: [{}] })) });

test('SDK sections use the import tree and never invent a package for a namespace', () => {
  const tree = example(['std/ui/kit/input', 'std/db/sqlite', 'std/ui', 'std/db/mysql', 'native/linux/signal']);
  assert.deepEqual(tree.roots.std, ['std/db', 'std/ui']);
  assert.deepEqual(tree.roots.native, ['native/linux']);
  assert.deepEqual(tree.nodes.get('std/db').children, ['std/db/mysql', 'std/db/sqlite']);
  assert.equal(tree.nodes.get('std/ui').package, true);
  assert.equal(tree.nodes.get('std/ui').count, 2);
  assert.deepEqual(tree.sections.sort(), ['native/linux', 'std/db', 'std/ui/kit']);
  assert.deepEqual(parentPaths('std/ui/kit/input'), ['std/ui', 'std/ui/kit']);
  for (const lang of ['ru', 'en']) {
    const [std, native] = librarySidebar(tree, lang);
    assert.equal(std.items[0].link, (lang === 'en' ? '/en' : '') + '/sdk/std/db/');
    assert.equal(std.items[0].target, '_self');
    assert.equal(native.collapsed, true);
  }
});

test('unknown, repeated and relative SDK paths cannot overwrite another page', () => {
  for (const path of ['sdk/api', 'std/..', 'std/a/./b', 'std/a//b', '/std/hello', 'std/a?query']) {
    assert.throws(() => example([path]), /Unknown SDK import/);
  }
  assert.throws(() => example(['std/text', 'std/text']), /Repeated SDK import/);
});

test('all standard library sections have a short summary in both languages', () => {
  const tree = loadLibraries(), descriptions = libraryDescriptions(tree);
  assert.deepEqual(tree.roots.std.filter(name => !descriptions[name]), []);
  for (const name of ['std/ui', 'std/db', 'std/net', 'std/orm', 'std/ml']) {
    assert.ok(tree.nodes.get(name).children.length);
  }
});
