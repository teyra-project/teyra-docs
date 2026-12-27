const lower = value => value.toLowerCase().replaceAll('ё', 'е');
const includes = (text, query) => query.every(term => text.includes(term));
const accepts = ([versions, mask], version, target) =>
  (!version || (versions & version)) && (!target || (mask & target));

export function find(modules, details, { query, kind, version, target }) {
  const terms = lower(query).split(/\s+/).filter(Boolean);
  const combined = terms.join(' ');
  const groups = [[], [], [], [], []];
  for (const [row, [path, symbols]] of modules.entries()) {
    const module = lower(path);
    const entries = details?.[row];
    if ((!kind || kind === 'module') && includes(module, terms) &&
        symbols.some(s => s[3].some(v => accepts(v, version, target)))) {
      groups[module === combined ? 0 : module.startsWith(combined) ? 1 : 2].push([path, null, null]);
    }
    if (kind === 'module') continue;
    for (const [i, [symbol, type, anchor, variants]] of symbols.entries()) {
      if (kind && kind !== type) continue;
      const title = lower(symbol);
      const label = module + ' ' + title;
      const nameMatch = includes(label, terms);
      if (!nameMatch && !entries) continue;
      const short = title.slice(title.lastIndexOf('.') + 1);
      const rank = title === combined || short === combined ? 0 :
        title.startsWith(combined) || short.startsWith(combined) ? 1 : nameMatch ? 2 : 4;
      let chosen;
      for (const [j, v] of variants.entries()) {
        if (!accepts(v, version, target)) continue;
        const [note, signature] = entries?.[i]?.[j] ?? ['', ''];
        const needle = nameMatch ? '' : label + ' ' + lower(signature);
        const score = nameMatch ? rank : includes(needle, terms) ? 3 :
          includes(needle + ' ' + lower(note), terms) ? 4 : 5;
        if (score === 5 || (chosen && chosen.score <= score)) continue;
        const overload = version || target || !nameMatch;
        chosen = { score, result: [path, symbol, (overload && v[2]) || anchor, note] };
        if (nameMatch || score === 3) break;
      }
      if (chosen) groups[chosen.score].push(chosen.result);
    }
  }
  return groups.flat();
}

export function setup(updateLanguage) {
  const form = document.querySelector('[data-sdk-search]');
  const { q: input, kind, version, target } = form.elements;
  const list = form.querySelector('[data-results]');
  const count = form.querySelector('[data-count]');
  const more = form.querySelector('[data-more]');
  const pageSize = 55;
  const initial = new URLSearchParams(location.search);
  const fields = [input, kind, version, target];
  for (const field of fields) {
    field.value = initial.get(field.name) ?? '';
    if (field.selectedIndex === -1) field.selectedIndex = 0;
  }
  let results = [];
  let loaded = 0;
  let generation = 0;
  const cache = new Map();
  function load(key) {
    if (!cache.has(key)) {
      const response = fetch(form.dataset[key]).then(r => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      }).catch(error => { cache.delete(key); throw error; });
      cache.set(key, response);
    }
    return cache.get(key);
  }
  function appendPage() {
    const batch = document.createDocumentFragment();
    for (const [module, symbol, anchor, note] of results.slice(loaded, loaded + pageSize)) {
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
      if (note) {
        const description = document.createElement('span');
        description.className = 'result-note';
        description.textContent = note.replace(/\x60/g, '');
        row.append(description);
      }
      batch.append(row);
    }
    list.append(batch);
    loaded += pageSize;
    more.hidden = loaded >= results.length;
  }
  function display(hits) {
    results = hits;
    loaded = 0;
    list.replaceChildren();
    list.hidden = !hits.length;
    count.textContent = hits.length ? form.dataset.found + ' ' + hits.length.toLocaleString() : form.dataset.empty;
    appendPage();
  }
  async function render() {
    const current = ++generation;
    const url = new URL(location.href);
    for (const field of fields) {
      if (field.value.trim()) url.searchParams.set(field.name, field.value.trim());
      else url.searchParams.delete(field.name);
    }
    history.replaceState(null, '', url);
    updateLanguage();
    const query = input.value.trim();
    const filters = { query, kind: kind.value, version: ({ main: 2, preview: 1 })[version.value],
      target: target.selectedIndex > 0 ? 1 << (target.selectedIndex - 1) : 0 };
    if (!query && !filters.kind && !filters.version && !filters.target) {
      display([]);
      count.textContent = '';
      return;
    }
    try {
      const modules = await load('index');
      if (current !== generation) return;
      const names = find(modules, null, filters);
      display(names);
      if (query.length < 2 || filters.kind === 'module') return;
      const details = await load('details');
      if (current !== generation || loaded > pageSize) return;
      display(find(modules, details, filters));
    } catch {
      if (current === generation) count.textContent = form.dataset.failure;
    }
  }
  let timer;
  const schedule = () => {
    generation++;
    clearTimeout(timer);
    timer = setTimeout(render, 85);
  };
  input.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('submit', event => { event.preventDefault(); void render(); });
  more.addEventListener('click', appendPage);
  void render();

  function revealGroup() {
    if (!location.hash.startsWith('#group-')) return;
    const details = document.getElementById(location.hash.slice(1))?.querySelector('details');
    if (details) details.open = true;
  }
  addEventListener('hashchange', revealGroup);
  revealGroup();
}
