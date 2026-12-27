import assert from 'node:assert/strict';
import test from 'node:test';
import { kindOf, membersOf, renderType } from '../render-types.mjs';
import { targetTags } from '../render-scenarios.mjs';
import { codeBlock } from '../render-calls.mjs';

test('render actual defaults and event callback types without splitting nested expressions', () => {
  const v = { kind: 'struct', signature: 'export struct Item { key: int; onSend: (fn(&Map<K,V>, bool):void) | null = null; label: string = "a;b=c"; busy: bool = false; }' };
  const members = membersOf(v);
  assert.deepEqual(members.map(m => m.name), ['key', 'onSend', 'label', 'busy']);
  assert.equal(members[1].type, '(fn(&Map<K,V>, bool):void) | null');
  assert.equal(members[1].event, true);
  assert.equal(members[2].initial, '"a;b=c"');
  assert.match(renderType('en', { name: 'Item' }, v, 'variant-x', {}, null, null), /id="variant-x--onSend"/);
});

test('event enums retain payload, discriminants, and their declaration', () => {
  const v = { kind: 'enum', signature: 'export enum FileEvent { Saved(string, Result<int, string>), Closed, Ready=4 }' };
  assert.equal(kindOf({ name: 'FileEvent', variants: [v] }), 'event');
  assert.deepEqual(membersOf(v).map(({ name, type, initial }) => [name,type,initial]), [
    ['Saved', '(string, Result<int, string>)', null], ['Closed', '', null], ['Ready', '', '4'],
  ]);
  assert.equal(kindOf({ name: 'emitEvent', variants: [{ kind: 'function' }] }), 'function');
});

test('do not label one architecture as a whole platform', () => {
  const catalog = { targets: [['linux', 'arm64', 'Linux arm64'], ['linux', 'x64', 'Linux x64'], ['ios', 'arm64', 'iOS arm64']] };
  assert.match(targetTags('ru', 1, catalog), /Linux arm64/);
  assert.match(targetTags('ru', 3, catalog), />Linux</);
  assert.match(targetTags('ru', 7, catalog), /Все цели/);
});

test('a collapsed example still carries its entire, escaped source when scripting is disabled', () => {
  const code = Array.from({ length: 22 }, (_, i) => '// step ' + i).join('\n') + '\n// <script>';
  const html = codeBlock(code, 'en', 'main.te', '', null, { fold: true, file: 'main.te' });
  assert.match(html, /data-fold/);
  assert.match(html, /step 21/);
  assert.match(html, /data-download="main.te"/);
  assert.doesNotMatch(html, /<script>/);
});
