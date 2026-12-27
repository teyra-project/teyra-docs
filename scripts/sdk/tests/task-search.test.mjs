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

test('resolve an import by path, including secondary imports, instead of matching task words', () => {
  const style = { module: 'std/ui', id: 'use-card', symbols: ['Card'], via: [['std/ui/styles', ['style']]],
    question: ['Стиль карточки', 'Card style'] };
  const unrelated = { module: 'std/net/fetch', id: 'use-other-server', symbols: ['fetch'],
    question: ['Получить ответ от сервера', 'Call an HTTP server'] };
  const routes = { module: 'std/app', id: 'use-config', symbols: ['App'], via: [['std/net/server', ['server']]],
    question: ['Настроить адрес', 'Configure an address'] };
  const input = [style, routes, unrelated, ...data];
  assert.deepEqual(findTasks(input, 'std/ui/styles/'), [style]);
  assert.deepEqual(findTasks(input, 'std/ui/styles#style'), [style]);
  assert.deepEqual(findTasks(input, 'std/net/server'), [routes]);
  assert.deepEqual(findTasks(input, 'std/net/server#fetch'), []);
  assert.deepEqual(findTasks(input, 'std/ui/application::UIApplication.on()'), [data[1]]);
  assert.deepEqual(findTasks(input, 'std/ui/application#item-UIApplication.on'), [data[1]]);
  assert.deepEqual(findTasks(input, 'std/ui'), [style, data[0], data[1]]);
  assert.deepEqual(findTasks(input, 'std/net'), [data[2], unrelated, routes]);
  assert.deepEqual(findTasks(input, 'std/netw'), []);
});
