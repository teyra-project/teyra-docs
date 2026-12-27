const form = document.querySelector('[data-sdk-search]');
const input = form.querySelector('input');
const picker = form.querySelector('select');
const list = form.querySelector('[data-results]');
const count = form.querySelector('[data-count]');
const more = form.querySelector('[data-more]');
const pageSize = 80;
const initial = new URLSearchParams(location.search);
input.value = initial.get('q') ?? '';
picker.value = initial.get('kind') ?? '';

let index;
let results = [];
let loaded = 0;
let generation = 0;

const lower = text => text.toLowerCase();

function appendPage() {
  const batch = document.createDocumentFragment();
  for (const [module, symbol, anchor] of results.slice(loaded, loaded + pageSize)) {
    const row = document.createElement('li');
    const link = document.createElement('a');
    const code = document.createElement('code');
    code.textContent = symbol ?? module;
    link.href = form.dataset.root + module.split('/').map(encodeURIComponent).join('/') + '/' + (anchor ? '#' + anchor : '');
    link.append(code);
    row.append(link);
    if (symbol !== null) {
      const hint = document.createElement('span');
      hint.className = 'muted';
      hint.textContent = module;
      row.append(hint);
    }
    batch.append(row);
  }
  list.append(batch);
  loaded += pageSize;
  more.hidden = loaded >= results.length;
}

const includes = (text, query) => query.every(term => text.includes(term));

async function render() {
  const current = ++generation;
  const query = lower(input.value.trim()).split(/\s+/).filter(Boolean);
  const filter = picker.value;
  list.replaceChildren();
  list.hidden = true;
  more.hidden = true;
  count.textContent = '';
  const link = new URL(location.href);
  if (input.value.trim()) link.searchParams.set('q', input.value.trim());
  else link.searchParams.delete('q');
  if (filter) link.searchParams.set('kind', filter);
  else link.searchParams.delete('kind');
  history.replaceState(null, '', link);
  if (!query.length && !filter) return;
  index ??= fetch(form.dataset.index).then(response => {
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  });
  let modules;
  try {
    modules = await index;
  } catch {
    if (current === generation) {
      index = undefined;
      count.textContent = form.dataset.failure;
    }
    return;
  }
  if (current !== generation) return;
  const exact = [];
  const other = [];
  for (const [path, symbols] of modules) {
    const module = lower(path);
    if ((!filter || filter === 'module') && includes(module, query)) exact.push([path, null, null]);
    if (filter === 'module' || !query.length && !filter) continue;
    for (const [symbol, kind, anchor] of symbols) {
      if (filter && filter !== kind) continue;
      const title = lower(symbol);
      if (!includes(module + ' ' + title, query)) continue;
      const rows = query.length && title.startsWith(query.join(' ')) ? exact : other;
      rows.push([path, symbol, anchor]);
    }
  }
  results = [...exact, ...other];
  loaded = 0;
  count.textContent = results.length ? form.dataset.found + ' ' + results.length.toLocaleString() : form.dataset.empty;
  list.hidden = results.length === 0;
  appendPage();
}

let timer;
const schedule = () => {
  clearTimeout(timer);
  timer = setTimeout(render, 70);
};
input.addEventListener('input', schedule);
picker.addEventListener('change', schedule);
form.addEventListener('submit', event => { event.preventDefault(); void render(); });
more.addEventListener('click', appendPage);
void render();

function revealGroup() {
  if (!location.hash.startsWith('#group-')) return;
  const section = document.getElementById(location.hash.slice(1));
  const details = section?.querySelector('details');
  if (details) details.open = true;
}
addEventListener('hashchange', revealGroup);
revealGroup();
