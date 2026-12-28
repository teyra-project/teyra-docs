import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { explainIssue, importDiagnostic, indexIssues, mainOnlyModules } from '../preview-issues.mjs';
import { previewWarning } from '../render-calls.mjs';
import {
  readerCommand, readerProgram, resolveFailures, sdkFailure, sdkLocation, unresolvedReaders,
  readerReport, loadReaders, validateReaders, encodeReaders, reportName,
} from '../reader-report.mjs';

const catalog = { revision: 'test-revision', version: 'test-preview' };
const suite = [{ name: 'one', target: 'linux' }, { name: 'two', target: 'windows' }];
const source = p => 'fn ' + p.name + '() {}';
const report = (edition = 'preview', failed = []) => readerReport(catalog, edition, suite, source, failed);
const validate = (record, edition = 'preview', probes = suite, render = source) =>
  validateReaders(catalog, edition, probes, render, record);

test('reader checks belong to the edition, exact imports, target and complete set', () => {
  const current = report();
  assert.equal(validate(current).checked, 2);
  assert.throws(() => validate(current, 'main'), /Stale/);
  assert.throws(() => validate(current, 'preview', suite.slice(0, 1)), /Stale/);
  assert.throws(() => validate(current, 'preview', suite, p => 'import x\n' + source(p)), /Stale/);
  assert.throws(() => validate(current, 'preview', [suite[0], { ...suite[1], target: 'linux' }]), /Stale/);
  assert.throws(() => validate(current, 'preview', [suite[0], suite[0]]), /Duplicate/);
  assert.throws(() => validate({ ...current, version: 'other' }), /Stale/);
});

test('an embedded Preview failure can only contain a relative SDK location', () => {
  const place = sdkLocation('error: @embedded:std/ui/router:55:57: cannot move');
  assert.equal(place, 'std/ui/router:55:57');
  const native = sdkLocation('error: @native:native/ios/CoreMotion:95:83: propagated error');
  assert.equal(native, 'native/ios/CoreMotion:95:83');
  assert.equal(sdkLocation('error: @native:/private/probe.te:3:2: mismatch'), null);
  assert.equal(sdkLocation('error: @native:native/../other:3:2: mismatch'), null);
  assert.equal(validate(report('preview', [['one', native]])).errors.get('one'), native);
  assert.equal(sdkLocation('error: /tmp/probe.te:3:2: mismatch'), null);
  assert.equal(sdkLocation('error: @embedded:std/../other:3:2: mismatch'), null);
  const current = validate(report('preview', [['one', place]]));
  assert.equal(current.checked, 1);
  assert.equal(current.errors.get('one'), place);
  assert.throws(() => validate(report('preview', [['one', '/tmp/other:1:2']])), /Invalid/);
  assert.throws(() => validate(report('preview', [['other', place]])), /Invalid/);
  assert.throws(() => validate(report('preview', [['one', place], ['one', place]])), /Invalid/);
  assert.throws(() => validate(report('main', [['one', place]]), 'main'), /Failed/);
});

test('a missing or stale reader report cannot turn into a verified Preview badge', t => {
  const dir = mkdtempSync(join(tmpdir(), 'teyra-checks-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const read = () => loadReaders(catalog, { main: suite, preview: suite }, source, dir);
  writeFileSync(join(dir, reportName('main')), encodeReaders(report('main')));
  assert.throws(read, /ENOENT/);
  writeFileSync(join(dir, reportName('preview')), encodeReaders(report('main')));
  assert.throws(read, /Stale/);
  writeFileSync(join(dir, reportName('preview')), encodeReaders(report()));
  assert.equal(read().preview.checked, 2);
});

test('diagnoses stay tied to the embedded implementation and exact release', () => {
  const ref = 'v0.106.0-preview.6';
  const location = 'std/gpu:2103:12';
  const warning = { ref, location, target: 'aarch64-apple-macosx14.0' };
  assert.match(previewWarning('ru', warning), /экземпляр поверхности/);
  assert.match(previewWarning('en', warning), /surface instance/);
  assert.equal(explainIssue('v0.106.0-preview.7', location), undefined);
  assert.equal(explainIssue(ref, 'std/chat:2103:12'), undefined);
  assert.match(explainIssue(ref, 'native/ios/CoreMotion:95:83').ru, /SensorError/);
  assert.equal(explainIssue(ref, 'std/native/ios/CoreMotion:95:83'), undefined);
  assert.throws(() => indexIssues({ ref: [['x:1 x:1', 'Ошибка', 'Failure']] }), /Duplicate/);
  assert.throws(() => indexIssues({ ref: [['../folder:1', 'Ошибка', 'Failure']] }), /relative/);
});

test('a copyable standalone example has a non-invoking entry point and a matching command', () => {
  const body = 'fn example(device: &Device) {\n    device.open();\n}';
  assert.equal(readerProgram(body), body + '\n\nfn main() {}');
  assert.equal(readerCommand('aarch64-linux-android33'), 'teyra check example.te --target aarch64-linux-android33');
});

test('a diagnostic without coordinates requires the exact release, example and error', () => {
  const ref = 'v0.106.0-preview.6';
  const name = '9145231283940ebb3e53';
  const message = 'error: capturing a reference needs a verified closure lifetime contract';
  const code = sdkFailure(ref, name, message);
  assert.equal(code, '!reference-capture');
  assert.equal(sdkFailure(ref, 'other', message), null);
  assert.equal(sdkFailure(ref, name, message + ' for /tmp/file.te'), null);
  assert.equal(sdkFailure('v0.106.0-preview.7', name, message), null);
  const pinned = { ...catalog, version: ref };
  const probes = [{ name, target: 'aarch64-linux-android33' }];
  const current = readerReport(pinned, 'preview', probes, source, [[name, code]]);
  assert.equal(validateReaders(pinned, 'preview', probes, source, current).errors.get(name), code);
  const warning = previewWarning('ru', { ref, location: null, diagnostic: code, target: probes[0].target });
  assert.match(warning, /config/);
  assert.doesNotMatch(warning, /!reference-capture|\bnull\b|:\d+:\d+/);
  assert.throws(() => validate(report('preview', [['one', code]])), /Invalid/);
  assert.throws(() => indexIssues({ ref: [[code, 'Ошибка', 'Failure']] }), /probe/);
  assert.throws(() => indexIssues({ ref: [[code, 'Ошибка', 'Failure', { probe: name, message: 'error: /private/test' }]] }), /probe/);
});

test('a focused classification never upgrades a rejected example to accepted or modifies its peers', () => {
  const first = 'std/ui/router:55:57';
  const second = 'native/ios/CoreMotion:95:83';
  const prior = validate(report('preview', [['one', null], ['two', first]]));
  assert.deepEqual(unresolvedReaders(suite, prior), [suite[0]]);
  const result = resolveFailures(prior, new Map([['one', second]]));
  assert.equal(result.get('one'), second);
  assert.equal(prior.errors.get('one'), null);
  assert.equal(result.get('two'), first);
  assert.throws(() => resolveFailures(prior, new Map()), /Unconfirmed/);
  assert.throws(() => resolveFailures(prior, new Map([['one', null]])), /Unconfirmed/);
  assert.throws(() => resolveFailures(prior, new Map([['one', second], ['two', second]])), /Unexpected/);
});

test('a moved import is bound to the failing example and the current SDK manifest', () => {
  const module = 'std/app/docs';
  const release = { ...catalog, modules: [
    { path: module, mainOnly: true },
    { path: 'std/net/http1', api: [{ variants: [{ versions: 2 }] }] },
  ] };
  const paths = mainOnlyModules(release);
  assert.deepEqual([...paths], [module]);
  const name = '0123456789abcdef1234';
  const probe = { name, target: 'linux', readerImports: [['DocsOptions', [module, 'DocsOptions']]] };
  const message = "error: scratch/run-" + name + ".te:2:1: standard module 'std/app/docs' is not implemented in this prototype";
  const code = importDiagnostic(probe, message, paths);
  assert.equal(code, '!import:' + module);
  assert.equal(importDiagnostic(probe, message, new Set()), null);
  assert.equal(importDiagnostic(probe, message + ' in another file', paths), null);
  assert.equal(importDiagnostic({ ...probe, name: 'other' }, message, paths), null);
  assert.equal(importDiagnostic({ ...probe, readerImports: [] }, message, paths), null);
  const record = readerReport(release, 'preview', [probe], source, [[name, code]]);
  assert.equal(validateReaders(release, 'preview', [probe], source, record).checked, 0);
  assert.throws(() => validateReaders(catalog, 'preview', [probe], source, record), /Invalid/);
  assert.throws(() => validateReaders(release, 'preview', [{ ...probe, readerImports: [] }], source, record), /Invalid/);
  for (const locale of ['ru', 'en']) {
    const warning = previewWarning(locale, { ref: release.version, diagnostic: code });
    assert.ok(warning.includes(module) && warning.includes('main'));
    assert.doesNotMatch(warning, /scratch|!import:/);
  }
});
