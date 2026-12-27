const lower = value => value.toLowerCase().replaceAll('ё', 'е');
const normalize = text => lower(text).replace(/\s*,\s*/g, ',');
const includes = (text, query) => query.every(term => text.includes(term));
const accepts = ([versions, mask], version, target) =>
  (!version || (versions & version)) && (!target || (mask & target));

// Count only top-level arguments. Quoted commas, nested calls, type arguments
// and record literals belong to the current argument.
function argumentsOf(source) {
  const args = [];
  let quote = '', depth = 0, start = 0;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = '';
    } else if ("'\"\x60".includes(ch)) quote = ch;
    else if ('([{<'.includes(ch)) depth++;
    else if (')]}'.includes(ch) || (ch === '>' && source[i - 1] !== '=')) depth--;
    else if (ch === ',' && !depth) {
      args.push(source.slice(start, i).trim());
      start = i + 1;
    }
  }
  const last = source.slice(start).trim();
  if (last) args.push(last);
  return args;
}

function parseQuery(query, modules) {
  const raw = query.trim().replace(/\s*,\s*/g, ',');
  const source = lower(raw);
  // A dot may belong to a module (native.ios), a member or the separator.
  // Explicit # and :: win, otherwise take the longest real module prefix.
  const explicit = source.match(/^((?:std|native|compiler)\/[\w./-]+)(?:#|::)(?:item-)?/u);
  let scope = explicit?.[1];
  if (!scope && /^(std|native|compiler)\//.test(source) && source.includes('.')) {
    for (const [path] of modules) {
      const candidate = lower(path);
      if (source === candidate) {
        scope = undefined;
        break;
      }
      if (candidate.length > (scope?.length ?? 0) && source.startsWith(candidate + '.')) scope = candidate;
    }
  }
  const offset = explicit?.[0].length ?? (scope ? scope.length + 1 : 0);
  const path = scope ? scope + ' ' + raw.slice(offset) : raw;
  const call = path.match(/^((?:[\w./-]+\s+)?[\p{L}_$][\p{L}\p{N}_$.]*)\s*\((.*)\)$/u);
  const words = (call ? call[1] : path).split(/\s+/).filter(Boolean);
  const terms = words.map(lower);
  return {
    terms, scope, combined: terms.join(' '), spelling: words.at(-1),
    args: call ? argumentsOf(lower(call[2])) : null,
  };
}

// An empty pair of parentheses is also common shorthand for a function name.
// Prefer an exact match but retain the closest available overload.
function callScore(args, shape) {
  if (shape == null) return 4;
  const params = shape ? lower(shape).split(',') : [];
  const minimum = params.filter(p => !p.endsWith('?')).length;
  if (args.length < minimum || args.length > params.length) return 3;
  const names = args.every((arg, i) => arg === params[i].replace(/\?$/, ''));
  return names ? 0 : args.length === params.length ? 1 : 2;
}

// Detail rows persist across keystrokes. Fold each signature and localized
// note at most once, without modifying the transport data or retaining pages.
const folded = new WeakMap();
function detail(row) {
  if (!row) return ['', ''];
  if (!folded.has(row)) folded.set(row, [normalize(row[0]), normalize(row[1])]);
  return folded.get(row);
}

export function find(modules, details, { query, kind, version, target }) {
  const { terms, combined, args, scope, spelling } = parseQuery(query, modules);
  const groups = Array.from({ length: args ? 20 : 12 }, () => []);
  for (const [row, [path, symbols]] of modules.entries()) {
    const module = lower(path);
    if (scope && module !== scope) continue;
    const entries = details?.[row];
    if (!args && (!kind || kind === 'module') && includes(module, terms) &&
        symbols.some(s => s[3].some(v => accepts(v, version, target)))) {
      groups[module === combined ? 0 : module.startsWith(combined) ? 2 : 4].push([path, null, null]);
    }
    if (kind === 'module') continue;
    for (const [i, [symbol, type, anchor, variants]] of symbols.entries()) {
      if (kind && kind !== type) continue;
      const title = lower(symbol);
      const label = module + ' ' + title;
      const nameMatch = includes(label, terms);
      if (!nameMatch && (!entries || args)) continue;
      const short = title.slice(title.lastIndexOf('.') + 1);
      const exact = title === combined || label === combined;
      const member = short === combined || module + ' ' + short === combined;
      if (args && !exact && !member) continue;
      const rank = exact ? 0 : member ? 1 : title.startsWith(combined) || short.startsWith(combined) ? 2 : 3;
      let chosen;
      for (const [j, v] of variants.entries()) {
        if (!accepts(v, version, target)) continue;
        const row = entries?.[i]?.[j];
        let score = rank;
        if (!nameMatch) {
          const [note, signature] = detail(row);
          const needle = label + ' ' + signature;
          if (includes(needle, terms)) score = 4;
          else if (includes(needle + ' ' + note, terms)) score = 5;
          else continue;
        }
        const fit = args ? callScore(args, v[3]) : 0;
        if (chosen && (chosen.score < score || (chosen.score === score && chosen.fit <= fit))) continue;
        const overload = version || target || !nameMatch || args;
        const result = [path, symbol, (overload && v[2]) || anchor, row?.[0] ?? ''];
        if (version !== 2 && v[4] === 1) result.push('preview-error');
        chosen = { score, fit, result };
        if (!fit && (nameMatch || score === 4)) break;
      }
      if (!chosen) continue;
      const bucket = args?.length ? chosen.fit * 2 + chosen.score : chosen.score;
      const sameCase = (exact && symbol === spelling) || (member && symbol.slice(symbol.lastIndexOf('.') + 1) === spelling);
      groups[bucket * 2 + (sameCase ? 0 : 1)].push(chosen.result);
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
    for (const [module, symbol, anchor, note, issue] of results.slice(loaded, loaded + pageSize)) {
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
      if (issue === 'preview-error') {
        const warning = document.createElement('span');
        warning.className = 'warning';
        warning.textContent = form.dataset.issue;
        row.append(warning);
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
    count.toggleAttribute('data-no-hits', !hits.length);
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

// Filter the server-rendered compatibility list without fetching the full API
// or hiding useful information when scripting is disabled.
export function issueMatch(text, platform, query, selected) {
  if (selected && selected !== platform) return false;
  const values = text.toLowerCase();
  return query.toLowerCase().split(/[\s#]+/).every(term => values.includes(term));
}

export function setupIssues(form, updateLanguage) {
  const field = form.querySelector('input');
  const select = form.querySelector('select');
  const status = form.querySelector('[role="status"]');
  const groups = [...document.querySelectorAll('[data-issue-group]')].map(section => {
    const module = section.querySelector('h3').textContent;
    const causes = [...section.querySelectorAll('[data-cause]')].map(container => {
      const description = container.querySelector('p').textContent;
      const items = [...container.querySelectorAll('[data-preview-error]')].map(node => ({
        node, platform: node.querySelector('[data-platform]').dataset.platform,
        text: module + ' ' + description + ' ' + node.textContent,
      }));
      return { container, items };
    });
    return { section, causes };
  });
  const params = new URLSearchParams(location.search);
  field.value = params.get('q') || '';
  select.value = params.get('os') || '';
  if (select.selectedIndex < 0) select.selectedIndex = 0;

  function refresh() {
    let total = 0;
    for (const { section, causes } of groups) {
      const start = total;
      for (const { container, items } of causes) {
        const before = total;
        for (const { node, platform, text } of items) {
          node.hidden = !issueMatch(text, platform, field.value, select.value);
          if (!node.hidden) total++;
        }
        container.hidden = before === total;
      }
      section.hidden = start === total;
    }
    status.textContent = total ? status.dataset.found + ' · ' + total : status.dataset.empty;
    const url = new URL(location.href);
    for (const [key, value] of [['q', field.value.trim()], ['os', select.value]]) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) {
      history.replaceState(null, '', url);
      updateLanguage();
    }
  }
  form.hidden = false;
  form.addEventListener('submit', event => event.preventDefault());
  field.addEventListener('input', refresh);
  select.addEventListener('change', refresh);
  refresh();
}
