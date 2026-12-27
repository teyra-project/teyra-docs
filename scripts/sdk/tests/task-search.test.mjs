import test from 'node:test';
import assert from 'node:assert/strict';
import { findTasks } from '../assets/tasks.mjs';
const data = [
  { module: 'std/ui/application', id: 'use-window-titlebar', main: true, platforms: ['macos','linux','windows'],
    question: ['Как убрать заголовок окна?', 'How do I remove the title bar?'], symbols: ['UIApplication', 'CompactTitleBar'] },
  { module: 'std/ui/application', id: 'use-window-focus', question: ['Как отследить фокус?', 'How can I track focus?'], symbols: ['UIApplication.on'] },
  { module: 'std/net', id: 'use-fetch', question: ['Код ответа', 'Response code'], symbols: ['fetch'] },
];
test('questions, platform terms and callback names lead to the right task', () => {
  for (const query of ['отключить нативный верхний бар', 'заголовок окна', 'hide native title bar', 'CompactTitleBar']) {
    assert.deepEqual(findTasks(data, query), [data[0]]);
  }
  for (const query of ['события окна', 'UIApplication.on()', 'UIApplication.on', 'focus']) {
    assert.deepEqual(findTasks(data, query), [data[1]]);
  }
  assert.deepEqual(findTasks(data, 'отправить запрос'), [data[2]]);
  assert.deepEqual(findTasks(data, '   '), []);
});
test('task results honour edition and OS filters', () => {
  assert.deepEqual(findTasks(data, 'compactTitleBar', { version: 'preview' }), []);
  assert.deepEqual(findTasks(data, 'title bar', { os: 'ios' }), []);
  assert.deepEqual(findTasks(data, 'title bar', { os: 'linux' }), [data[0]]);
});
