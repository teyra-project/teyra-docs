import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { files, pointer, root, stagingData } from './snapshot.mjs';

function identity(bytes) {
  const hash = createHash('sha256');
  for (const file of bytes) hash.update(String(file.length) + ':').update(file);
  return hash.digest('hex');
}

function readSet(dir) {
  if (!lstatSync(dir).isDirectory()) throw new Error('Expected an SDK data directory');
  return files.map(name => {
    const entry = join(dir, name);
    if (!lstatSync(entry).isFile()) throw new Error('Expected a regular file for ' + name);
    return readFileSync(entry);
  });
}

// Verify the exact bytes that will become active. A failure at any point leaves
// the previous marker intact. Readers already using that directory can finish.
export function activate(base, candidate, validate) {
  const bytes = readSet(candidate);
  const generation = identity(bytes);
  const snapshots = join(base, 'snapshots');
  mkdirSync(snapshots, { recursive: true });
  if (!lstatSync(snapshots).isDirectory()) throw new Error('Expected a snapshots directory');
  const work = mkdtempSync(join(snapshots, '.prepare-'));
  try {
    const staged = join(work, 'set');
    mkdirSync(staged);
    for (const [i, name] of files.entries()) writeFileSync(join(staged, name), bytes[i]);
    validate(staged);
    const final = join(snapshots, generation);
    if (identity(readSet(staged)) !== generation) throw new Error('SDK snapshot changed during validation');
    if (existsSync(final)) {
      if (identity(readSet(final)) !== generation) throw new Error('An existing SDK snapshot is corrupt');
    } else {
      renameSync(staged, final);
    }
    const marker = join(work, pointer);
    writeFileSync(marker, gzipSync(JSON.stringify({ generation })));
    renameSync(marker, join(base, pointer));
    return generation;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  if (process.argv.length !== 2) throw new Error('Usage: node scripts/sdk/activate-snapshot.mjs');
  const generation = activate(root, stagingData(), dir => {
    execFileSync(process.execPath, [join(import.meta.dirname, 'check-reference.mjs')], {
      env: { ...process.env, TEYRA_DOC_DATA: dir }, stdio: 'inherit',
    });
  });
  console.log('Activated SDK snapshot ' + generation.slice(0, 12));
}
