// The task list is small and independent of the large signature index.
// The same ranking handles the handbook directory and the reference.
const omit = new Set(('как что где зачем можно ли нужно мне у в и или для я на из по со без ' +
  'how can could do does i my to with is an a the of for on or and what where in').split(' '));
const words = value => value.toLowerCase().replaceAll('ё', 'е').match(/[\p{L}\p{N}]+/gu) ?? [];
function key(word) {
  return word.length < 5 ? word : word.replace(/(?:иями|ями|ами|ого|его|ому|ему|ую|ий|ый|ая|яя|ой|ей|ах|ях|ам|ям|ом|ем|ия|ии|ов|ев|ые|ие|ую|ые|а|е|у|ы|ю|я|и)$/u, '');
}
const hints = {
  'use-fetch': 'отправить запрос получить ответ сеть HTTP GET ошибка код статуса send request fetch response status code',
  'use-state-search-test': 'ввод поиск отменить запрос задержка debounce search while typing cancellation',
  'use-window-titlebar': 'рамка окна нативный верхний бар скрыть выключить отключить убрать шапка своя панель заголовок titlebar custom frame borderless title bar hide native controls decorations toolbar compactTitleBar',
  'use-window-focus': 'события подписка жизненный цикл окна фокус переключение закрыть закрытие завершение on focus events window mounted active inactive background terminate',
  'use-counter': 'запуск окно открыть приложение создать desktop start open window',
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

export function findTasks(tasks, query, { version, os } = {}) {
  const selector = query.trim().replace(/\(.*\)$/, '').toLowerCase();
  const exact = /^[a-z_]+[\w]*\.[a-z_]+[\w]*$/i.test(selector);
  const terms = [...new Set(words(query).filter(term => !omit.has(term)).map(key))];
  if (!terms.length) return [];
  const matches = [];
  for (const task of tasks) {
    if (version === 'preview' && task.main || os && task.platforms && !task.platforms.includes(os)) continue;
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

export function setupTasks(form) {
  const region = form.querySelector('[data-task-results]');
  if (!region) return;
  const { q, version, target, kind } = form.elements;
  const ru = document.documentElement.lang === 'ru';
  const heading = region.querySelector('h2');
  const list = region.querySelector('ul');
  const more = region.querySelector('button');
  let pending, revision = 0, data, choices, shown;
  function showPage() {
    for (const item of choices.slice(shown, shown + 5)) {
      const li = document.createElement('li'), link = document.createElement('a'), source = document.createElement('small');
      link.textContent = item.question[ru ? 0 : 1].replace(/\x60/g, '');
      link.href = form.dataset.root + item.module + '/#' + item.id;
      source.textContent = item.module + (item.main ? ' · main' : '');
      li.append(link, source);
      list.append(li);
    }
    shown += 5;
    more.hidden = choices.length <= shown;
  }
  async function refresh() {
    const current = ++revision, query = q.value.trim();
    region.hidden = true;
    if (!query || kind.value) return;
    try {
      data ??= fetch(region.dataset.taskResults).then(r => {
        if (!r.ok) throw new Error('Task index unavailable');
        return r.json();
      });
      const tasks = await data;
      if (current !== revision) return;
      choices = findTasks(tasks, query, { version: version.value, os: target.value.split('-')[0] });
      shown = 0;
      list.replaceChildren();
      heading.textContent = (ru ? 'Примеры' : 'Examples') + ' · ' + choices.length;
      region.hidden = !choices.length;
      showPage();
    } catch {
      // Leave the independent declaration search usable and retry next time.
      data = undefined;
    }
  }
  more.addEventListener('click', showPage);
  form.addEventListener('input', () => {
    revision++;
    clearTimeout(pending);
    pending = setTimeout(refresh, 60);
  });
  form.addEventListener('change', refresh);
  form.addEventListener('submit', refresh);
  refresh();
}
