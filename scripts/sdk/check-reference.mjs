import assert from 'node:assert/strict';
import { apiHref, readCatalog, variantId } from './site-api.mjs';
import { coverage, readNotes } from './annotations.mjs';
import { prepare, typedSample } from './render-calls.mjs';
import { isFunction } from './call-examples.mjs';
import { explainIssue } from './preview-issues.mjs';

const catalog = await readCatalog();
const rules = readNotes();
const { calls, described, signatures, missing, unused, origins } = coverage(catalog, rules);
const counts = { modules: catalog.modules.length, declarations: 0, names: 0, origins, calls, described,
  signatures, overloads: 0, concrete: 0, hostCallbacks: 0, fromTests: 0, linkedTypes: 0 };
for (const { key, ru, en, at } of rules.values()) {
  for (const [locale, text] of Object.entries({ ru, en })) {
    assert.equal(text.split('`').length % 2, 1, 'Unpaired inline code at ' + at);
    assert(!/\b(?:TODO|FIXME|undefined|nullptr)\b|\/Users\/|\/home\/|[A-Za-z]:\\Users\\/.test(text.replace(/`[^`]*`/g, '')), 'Placeholder or local path at ' + at);
    assert(text.length >= 12 && (locale === 'ru' ? /[а-яё]/i : /[a-z]/i).test(text), 'Missing explanation in ' + key + ' at ' + at);
  }
}
if (missing.size || unused.length || signatures !== calls) {
  console.error({ calls, described, signatures, missing: missing.size, unused: unused.length });
  for (const [key] of [...missing].slice(0, 50)) console.error('Missing ' + key);
  for (const { key, at } of unused.slice(0, 50)) console.error('Unused ' + key + ' at ' + at);
  process.exit(1);
}

const context = prepare(catalog, apiHref);
const modes = new Set(['read', 'write', 'move', 'value']);
for (const m of catalog.modules) {
  const variants = new Set();
  counts.declarations += m.api.length;
  for (const item of m.api) {
    const callable = item.variants.filter(isFunction);
    if (callable.length) counts.names++;
    if (callable.length > 1) counts.overloads += callable.length - 1;
    for (const v of item.variants) {
      const url = variantId(m, item, v);
      const key = m.path + '#' + item.name;
      assert(!variants.has(url), 'Duplicate anchor in ' + key);
      variants.add(url);
      assert(v.versions > 0 && v.versions <= 3 && v.mask > 0 && v.mask < (1 << catalog.targets.length), key);
      if (!isFunction(v)) continue;
      const { plan, probe, sample, checked, note } = context.data.get(v);
      assert(checked && probe.source && probe.target && plan.code && plan.result, key);
      assert(note.ru && note.en && !/\{(?:module|owner)\}/.test(note.ru + note.en), key);
      assert(plan.inputs.every(p => p.type && p.name && modes.has(p.mode)), key);
      if (sample) counts.fromTests++;
      if (v.call.native) {
        counts.hostCallbacks++;
      } else {
        const source = typedSample(probe);
        assert(source && /\bfn example[<(]/.test(source), 'Missing complete example for ' + key);
        assert(!/\bDemo[A-Z]|type check only/.test(source), 'Internal fixture in ' + key);
        counts.concrete++;
      }
      const find = context.lookup('en', m, v);
      for (const token of new Set(v.signature.match(/\b[A-Z]\w*\b/g))) {
        if (find(token)) counts.linkedTypes++;
      }
    }
  }
}
assert.equal(counts.concrete + counts.hostCallbacks, counts.calls);
if (context.readers) {
  const { main, preview } = context.readers;
  assert.equal(main.checked, counts.concrete);
  for (const [key, where] of preview.errors) {
    assert(where, 'Review Preview example or import ' + key);
    assert(explainIssue(catalog.version, where), 'Missing Preview diagnosis at ' + where);
  }
  const imports = [...preview.errors.values()].filter(code => code.startsWith('!import:')).length;
  console.log('Independent examples accepted on main ' + main.checked + '/' + main.total +
    ', Preview ' + preview.checked + '/' + preview.total + '. Imports requiring main ' + imports +
    '. Other Preview errors ' + (preview.errors.size - imports) + '.');
}
console.log('Verified SDK ' + catalog.revision.slice(0, 12) + ' against ' + catalog.version, counts);
console.log('teyra check accepted ' + context.checks.checked + ' calls. Test snippets came from ' +
  context.programs.checked + ' successfully checked files.');
