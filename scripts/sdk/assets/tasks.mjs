// The task list is small and independent of the large signature index.
// Search questions and exact imports from the same compact SDK index.
export const omit = new Set(('как что где зачем можно ли нужно мне у в и или для я на из по со без к с ' +
  'how can could do does i my to with is an a the of for on or and what where in').split(' '));
const words = value => value.toLowerCase().replaceAll('ё', 'е').match(/[\p{L}\p{N}]+/gu) ?? [];
function key(word) {
  return word.length < 5 ? word : word.replace(/(?:иями|ями|ами|ого|его|ому|ему|ую|ий|ый|ая|яя|ой|ей|ах|ях|ам|ям|ом|ем|ия|ии|ов|ев|ые|ие|ую|ые|а|е|у|ы|ю|я|и)$/u, '');
}
export const hints = {
  'use-fetch': 'отправить запрос получить ответ сеть HTTP GET ошибка код статуса send request fetch response status code',
  'use-state-search-test': 'ввод поиск отменить запрос задержка debounce search while typing cancellation',
  'use-window-titlebar': 'рамка окна нативный верхний бар скрыть выключить отключить убрать шапка своя панель заголовок titlebar custom frame borderless title bar hide native controls decorations toolbar compactTitleBar',
  'use-window-focus': 'события подписка жизненный цикл окна фокус переключение закрыть закрытие завершение on focus events window mounted active inactive background terminate',
  'use-counter': 'запуск окно открыть приложение создать заголовок окна установить задать desktop start open window set title',
  'use-power-battery-percent': 'сколько осталось заряд батарея батарейки аккумулятор индикатор уровень заряда процент уровень battery level percentage',
  'use-power-battery-watch-test': 'батарея аккумулятор заряд отслеживать подписаться отписаться изменения events subscribe unsubscribe monitor battery level updates',
};
const cache = new WeakMap();
function index(task) {
  if (cache.has(task)) return cache.get(task);
  const tokens = values => words(values.join(' ')).map(key);
  const title = tokens(task.question);
  const names = tokens(task.symbols);
  const rest = tokens([task.module, task.guide ?? '', task.id, hints[task.id] ?? '', ...(task.platforms ?? [])]);
  const value = { title, names, rest };
  cache.set(task, value);
  return value;
}

function importScore(task, path, name) {
  const matches = (pkg, names, direct) => {
    const local = pkg.toLowerCase();
    if (local === path && (!name || names.some(n => n.toLowerCase() === name))) return direct ? 4 : 3;
    if (!name && local.startsWith(path + '/')) return direct ? 2 : 1;
    return 0;
  };
  let score = matches(task.module, task.symbols, true);
  for (const [pkg, names] of task.via ?? []) score = Math.max(score, matches(pkg, names, false));
  return score;
}

export function findTasks(tasks, query, { version, os } = {}) {
  const selector = query.trim().replace(/\(.*\)$/, '').toLowerCase();
  const scope = selector.match(/^((?:std|native)\/[\w./-]+?)\/?(?:(?:#|::)(?:item-)?([\w.]+))?$/);
  const exact = /^[a-z_]+[\w]*\.[a-z_]+[\w]*$/i.test(selector);
  const terms = [...new Set(words(query).filter(term => !omit.has(term)).map(key))];
  if (!terms.length) return [];
  const matches = [];
  for (const task of tasks) {
    if (version === 'preview' && task.main || os && task.platforms && !task.platforms.includes(os)) continue;
    if (scope) {
      const score = importScore(task, scope[1], scope[2]);
      if (score) matches.push([task, score]);
      continue;
    }
    if (exact) {
      if (task.symbols.some(s => s.toLowerCase() === selector)) matches.push([task, 1]);
      continue;
    }
    const { title, names, rest } = index(task);
    let score = 0;
    for (const term of terms) {
      const prefix = w => term.length >= 3 && w.startsWith(term);
      const rank = names.includes(term) ? 10 : title.includes(term) ? 9 : rest.includes(term) ? 7 :
        names.some(prefix) ? 5 : title.some(prefix) ? 4 : rest.some(prefix) ? 3 : 0;
      if (!rank) { score = 0; break; }
      score += rank;
    }
    if (score) matches.push([task, score]);
  }
  return matches.sort((a, b) => b[1] - a[1]).map(pair => pair[0]);
}
