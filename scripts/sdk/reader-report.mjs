import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { data, root } from './snapshot.mjs';
import { explainIssue, mainOnlyModules, requiresImport, reviewedDiagnostic } from './preview-issues.mjs';

// A standalone file requires a main entry point, even for a type check.
// It intentionally does not invoke code that could request access to a device.
export const readerProgram = body => body + '\n\nfn main() {}';
export const readerCommand = target => 'teyra check example.te --target ' + target;

export const reportName = edition => 'sdk-reader-' + edition + '.json.gz';

// Include the actual example, not just the signature. An edit to a type,
// an alias, a target or a helper declaration invalidates the previous check.
export function readerIdentity(catalog, edition, probes, sample) {
  if (!['main', 'preview'].includes(edition)) throw new Error('Unknown reader edition');
  const hash = createHash('sha256');
  const update = value => hash.update(JSON.stringify(value) + '\n');
  update([1, catalog.revision, catalog.version, edition]);
  const names = new Set();
  for (const probe of probes) {
    if (names.has(probe.name)) throw new Error('Duplicate SDK reader example');
    names.add(probe.name);
    update([probe.name, probe.target, sample(probe)]);
  }
  if (!names.size) throw new Error('No SDK reader examples');
  return { id: hash.digest('hex'), names };
}

// Diagnostics can contain local file names and user data. Only retain a
// standard module and its numeric source coordinates from embedded errors.
export function sdkLocation(message) {
  const where = String(message).match(/@(?:embedded|native):((?:std|native)\/[\w./-]+):([1-9]\d*):([1-9]\d*):/);
  if (!where || where[1].includes('..')) return null;
  return where.slice(1, 4).join(':');
}

// Some older checks return no position. Keep a reviewed code for a
// specific probe only when the complete diagnostic matches verbatim.
export function sdkFailure(ref, key, message) {
  return sdkLocation(message) ?? reviewedDiagnostic(ref, key, message);
}

export function unresolvedReaders(probes, prior) {
  return probes.filter(p => prior.errors.get(p.name) === null);
}

export function resolveFailures(prior, found) {
  // Rechecking an unclassified failure can only describe it. A change in
  // pass/fail status, set of examples or compiler calls for a full pass.
  const errors = new Map(prior.errors);
  for (const [key, detail] of errors) if (detail === null) {
    if (!found.get(key)) throw new Error('Unconfirmed SDK failure. Run the full check again.');
    errors.set(key, found.get(key));
  }
  for (const key of found.keys()) if (prior.errors.get(key) !== null) throw new Error('Unexpected reader failure');
  return errors;
}

export function readerReport(catalog, edition, probes, sample, failures) {
  const { id, names } = readerIdentity(catalog, edition, probes, sample);
  const errors = [...failures].sort(([a], [b]) => a.localeCompare(b));
  return {
    id, edition, revision: catalog.revision, version: catalog.version,
    total: names.size, checked: names.size - errors.length, errors,
  };
}

export function validateReaders(catalog, edition, probes, sample, report) {
  const { id, names } = readerIdentity(catalog, edition, probes, sample);
  if (report.id !== id || report.edition !== edition || report.revision !== catalog.revision ||
      report.version !== catalog.version || report.total !== names.size || !Array.isArray(report.errors) ||
      report.checked !== report.total - report.errors.length) {
    throw new Error('Stale reader examples for ' + edition + '. Run check:typed --all again.');
  }
  const errors = new Map();
  const mainOnly = mainOnlyModules(catalog);
  const byName = new Map(probes.map(p => [p.name, p]));
  for (const entry of report.errors) {
    if (!Array.isArray(entry) || entry.length !== 2) throw new Error('Invalid reader diagnostic');
    const [key, where] = entry;
    const withoutPosition = typeof where === 'string' && where.startsWith('!') && (
      explainIssue(catalog.version, where)?.match?.probe === key ||
      (edition === 'preview' && where.startsWith('!import:') && byName.has(key) &&
        requiresImport(byName.get(key), where.slice('!import:'.length), mainOnly))
    );
    if (!names.has(key) || errors.has(key) || (where !== null && !withoutPosition &&
        (typeof where !== 'string' || sdkLocation('@embedded:' + where + ':') !== where))) {
      throw new Error('Invalid reader diagnostic');
    }
    errors.set(key, where);
  }
  if (edition === 'main' && errors.size) throw new Error('Failed reader examples on main');
  return { ...report, errors };
}

export function encodeReaders(report) {
  return gzipSync(JSON.stringify(report), { level: 9 });
}

export function loadReaders(catalog, probes, sample, directory = data) {
  const editions = ['main', 'preview'];
  // The first, flat data set predates independent reader checks. Never give
  // Preview a check mark unless it has a report from its own compiler.
  if (directory === root && !editions.some(key => existsSync(join(directory, reportName(key))))) return null;
  return Object.fromEntries(editions.map(edition => {
    const record = JSON.parse(gunzipSync(readFileSync(join(directory, reportName(edition)))));
    return [edition, validateReaders(catalog, edition, probes[edition], sample, record)];
  }));
}
