<script setup>
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import { useData, withBase } from 'vitepress';
import { data } from '../guide-index.data.mjs';
import { pageLink } from '../sections.mjs';
import { find } from '../../../scripts/sdk/assets/search.mjs';
import { findTasks } from '../../../scripts/sdk/assets/tasks.mjs';

const { lang } = useData();
const en = computed(() => lang.value === 'en');
const t = (ru, english) => en.value ? english : ru;
const locale = computed(() => en.value ? 'en' : 'ru');
const link = (path, hash = '') => withBase(pageLink(locale.value, 'sdk', ...path.split('/'))) + (hash ? '#' + hash : '');
const kinds = {
  module: ['Модули', 'Modules'], syntax: ['Синтаксис', 'Syntax'], function: ['Функции', 'Functions'], method: ['Методы', 'Methods'],
  event: ['События', 'Events'], struct: ['Структуры', 'Structs'], enum: ['Перечисления', 'Enums'],
  type: ['Типы', 'Types'], constant: ['Константы', 'Constants'], interface: ['Интерфейсы', 'Interfaces'],
  macro: ['Макросы', 'Macros'], entity: ['Сущности', 'Entities'], variable: ['Переменные', 'Variables'],
  field: ['Поля', 'Fields'], variant: ['Варианты', 'Variants'], intrinsic: ['Встроенные', 'Built-ins'],
};
const q = ref(''), version = ref(''), target = ref(''), kind = ref('');
const fields = { q, version, target, kind };
const native = ref(), input = ref(), hits = shallowRef([]), busy = ref(false), error = ref(false);
const searching = computed(() => Boolean(q.value.trim() || target.value || version.value || kind.value));
const max = ref(24), limit = ref(5), sectionLimit = ref(8);
const tasks = computed(() => !kind.value && q.value ? findTasks(data.tasks, q.value, {
  version: version.value, os: target.value.split('-')[0],
}) : []);
const sections = computed(() => {
  const value = q.value.trim().toLowerCase();
  if (kind.value && kind.value !== 'syntax') return [];
  if (!value && kind.value !== 'syntax') return [];
  const base = (version.value || target.value || kind.value) ? [] :
    [...data.roots.std, ...data.roots.native, ...data.directories.filter(name => name.split('/').length > 2)];
  const grammar = version.value === 'preview' ? [] : Object.keys(data.syntax);
  const score = path => path.toLowerCase() === value || data.syntax[path]?.some(k => k.toLowerCase() === value)
    ? 0 : path.toLowerCase().startsWith(value) ? 1 : 2;
  return [...base, ...grammar].filter(path =>
    path.toLowerCase().includes(value) || data.syntax[path]?.some(key => key.toLowerCase() === value) ||
    data.descriptions[path]?.some(label => label.toLowerCase().includes(value)))
    .sort((a, b) => score(a) - score(b));
});

const symbols = computed(() => {
  if (!sections.value.length) return hits.value;
  const listed = new Set(sections.value);
  return hits.value.filter(([path, name]) => name || !listed.has(path));
});

const cache = new Map();
function load(path) {
  if (!cache.has(path)) cache.set(path, fetch(withBase('/assets/sdk/' + path + '.json'))
    .then(response => {
      if (!response.ok) throw new Error('SDK index unavailable');
      return response.json();
    }).catch(error => { cache.delete(path); throw error; }));
  return cache.get(path);
}

let generation = 0, timer;
function focusSearch(event) {
  if (event.key !== '/' || event.metaKey || event.altKey || event.ctrlKey ||
      event.target.closest('input, textarea, select, [contenteditable]')) return;
  event.preventDefault();
  input.value?.focus();
  input.value?.select();
}
function restore() {
  const params = new URLSearchParams(location.search);
  for (const [key, field] of Object.entries(fields)) field.value = params.get(key) ?? '';
  if (!Object.hasOwn(kinds, kind.value)) kind.value = '';
  if (!['main', 'preview'].includes(version.value)) version.value = '';
  if (!data.targets.some(([os, arch]) => os + '-' + arch === target.value)) target.value = '';
  revealNative();
}
function revealNative() {
  if (native.value && location.hash === '#native') native.value.open = true;
}
function reset() {
  for (const field of Object.values(fields)) field.value = '';
  input.value?.focus();
}

async function search() {
  const task = ++generation;
  const url = new URL(location.href);
  for (const [key, field] of Object.entries(fields)) {
    if (field.value.trim()) url.searchParams.set(key, field.value.trim());
    else url.searchParams.delete(key);
  }
  if (location.href !== url.href) history.replaceState(history.state, '', url);
  hits.value = [];
  error.value = false;
  busy.value = searching.value;
  if (!searching.value) return;
  if (kind.value === 'syntax') { busy.value = false; return; }
  const targetIndex = data.targets.findIndex(([os, arch]) => os + '-' + arch === target.value);
  const options = { query: q.value.trim(), kind: kind.value, version: ({main:2, preview:1})[version.value],
    target: targetIndex < 0 ? 0 : 1 << targetIndex };
  try {
    const index = await load('search');
    if (task !== generation) return;
    hits.value = find(index, null, options);
    if (options.query.length > 1 && options.kind !== 'module') {
      const details = await load('descriptions-' + locale.value);
      if (task !== generation) return;
      hits.value = find(index, details, options);
    }
  } catch {
    if (task === generation) error.value = true;
  } finally {
    if (task === generation) busy.value = false;
  }
}
watch([q, version, kind, target, locale], () => {
  generation++;
  busy.value = searching.value;
  error.value = false;
  hits.value = [];
  sectionLimit.value = 8;
  max.value = 24;
  limit.value = 5;
  clearTimeout(timer);
  timer = setTimeout(search, 90);
});
onMounted(() => {
  restore();
  window.addEventListener('keydown', focusSearch);
  window.addEventListener('popstate', restore);
  window.addEventListener('hashchange', revealNative);
});
onUnmounted(() => {
  generation++;
  clearTimeout(timer);
  window.removeEventListener('keydown', focusSearch);
  window.removeEventListener('popstate', restore);
  window.removeEventListener('hashchange', revealNative);
});
</script>

<template>
  <div class="sdk-home" data-directory="sdk">
    <p class="sdk-overview">{{ t('Откройте библиотеку по имени импорта или найдите пример по задаче.', 'Open a library by import path or find an example by task.') }}</p>
    <form role="search" class="sdk-form" @submit.prevent="search">
      <label>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg>
        <input v-model="q" ref="input" type="search" name="q" spellcheck="false" autocomplete="off"
          :aria-label="t('Поиск в SDK', 'Search the SDK')"
          :placeholder="t('std/ui, заголовок окна, Field.bind()…', 'std/ui, title bar, Field.bind()…')" @keydown.esc="reset" />
      </label>
      <select v-model="kind" name="kind" :aria-label="t('Тип объявления', 'Declaration kind')">
        <option value="">{{ t('Весь SDK', 'All SDK') }}</option>
        <option v-for="([ru,eng],name) in kinds" :key="name" :value="name">{{ t(ru,eng) }}</option>
      </select>
      <select v-model="version" name="version" :aria-label="t('Версия', 'Version')">
        <option value="">{{ t('Все версии', 'All versions') }}</option>
        <option value="preview">Preview</option><option value="main">main</option>
      </select>
      <select v-model="target" name="target" :aria-label="t('Платформа', 'Target')">
        <option value="">{{ t('Все платформы', 'All platforms') }}</option>
        <option v-for="[os,arch,label] in data.targets" :key="label" :value="os+'-'+arch">{{ label }}</option>
      </select>
    </form>
    <template v-if="!searching">
      <nav class="sdk-start" :aria-label="t('Быстрый переход', 'Quick access')">
        <a v-for="p in ['std/ui','std/net','std/forms','std/reactivity','std/system','std/ml']" :key="p" :href="link(p)" target="_self">{{ p }}</a>
      </nav>
      <div class="group-heading"><h2 id="std">std</h2><span>{{ data.roots.std.length }}</span></div>
      <ul class="library-grid">
        <li v-for="path in data.roots.std" :key="path">
          <a :href="link(path)" target="_self">
            <span class="lib-label">{{ path }}</span>
            <span class="lib-about">{{ data.descriptions[path]?.[en?1:0] }}</span>
          </a>
        </li>
      </ul>
      <details id="native" ref="native" class="native-fold">
        <summary>native <span>{{ t('Платформенные биндинги', 'Platform bindings') }}</span></summary>
        <ul class="library-grid">
          <li v-for="path in data.roots.native" :key="path">
            <a :href="link(path)" target="_self"><span class="lib-label">{{ path }}</span></a>
          </li>
        </ul>
      </details>
    </template>
    <template v-else>
      <div class="result-header">
        <span role="status">{{ busy ? t('Ищу…', 'Searching…') : t('Найдено', 'Results') + ' · ' + (tasks.length + sections.length + symbols.length) }}</span>
        <button @click="reset">{{ t('Все библиотеки', 'All libraries') }}</button>
      </div>
      <section v-if="sections.length">
        <h3>{{ t('Разделы', 'Libraries') }} · {{ sections.length }}</h3>
        <ul class="sdk-results">
          <li v-for="path in sections.slice(0,sectionLimit)" :key="path"><a :href="link(path)" target="_self">{{ path }}<small>{{ data.descriptions[path]?.[en?1:0]?.replaceAll('`', '') }}</small></a></li>
        </ul>
        <button v-if="sectionLimit<sections.length" @click="sectionLimit += 24">{{ t('Ещё разделы', 'More libraries') }}</button>
      </section>
      <section v-if="tasks.length">
        <h3>{{ t('Примеры', 'Examples') }} · {{ tasks.length }}</h3>
        <ul class="sdk-results">
          <li v-for="task in tasks.slice(0,limit)" :key="task.module + task.id">
            <a :href="link(task.module,task.id)" target="_self">{{ task.question[en ? 1 : 0].replaceAll('`', '') }}
              <small>{{ task.module }}<template v-if="task.main"> · main</template></small>
            </a>
          </li>
        </ul>
        <button v-if="limit<tasks.length" @click="limit += 10">{{ t('Ещё примеры', 'More examples') }}</button>
      </section>
      <section v-if="symbols.length">
        <h3>{{ t('Объявления и модули', 'Declarations and modules') }} · {{ symbols.length }}</h3>
        <ul class="sdk-results">
          <li v-for="[path,name,id,note,issue] in symbols.slice(0,max)" :key="path+'#'+id">
            <a :href="link(path,id)" target="_self">
              <span class="lib-label">{{ name ?? path }}</span>
              <small v-if="name">{{ path }}<template v-if="issue"> · {{ t('Ошибка в Preview', 'Preview issue') }}</template></small>
              <span v-if="note" class="lib-about">{{ note.replaceAll('`','') }}</span>
            </a>
          </li>
        </ul>
        <button v-if="max<symbols.length" @click="max += 40">{{ t('Показать ещё', 'Show more') }}</button>
      </section>
      <p v-if="error">{{ t('Индекс поиска недоступен.', 'Search index unavailable.') }} <button @click="search">{{ t('Повторить', 'Retry') }}</button></p>
      <p v-else-if="!busy && !tasks.length && !symbols.length && !sections.length">{{ t('Попробуйте короткое имя функции или уберите фильтр.', 'Try a shorter name or remove a filter.') }}</p>
    </template>
  </div>
</template>

<style scoped>
.sdk-home { margin: 12px 0 30px; color: var(--vp-c-text-1); }
.sdk-home :is(a,button) { text-decoration: none; transition: background-color .15s, color .15s, border-color .15s; }
.sdk-home :is(a,button,select,summary):focus-visible, .sdk-form label:focus-within { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.sdk-overview { color: var(--vp-c-text-2); }
.sdk-form { display: grid; grid-template-columns: 1fr .9fr 1.2fr; gap: 9px; margin: 20px 0 14px; }
.sdk-form :is(label,select) { display: flex; align-items: center; min-width: 0; border: 1px solid var(--vp-c-divider); background-color: var(--vp-c-bg); border-radius: 10px; }
.sdk-form label { grid-column: 1 / -1; padding: 0 15px; background: var(--vp-c-bg-soft); gap: 12px; }
.sdk-form input { flex: 1; width: 100%; min-width: 0; height: 49px; font: inherit; font-size: 16px; outline: 0; border: none; background: transparent; }
.sdk-form svg { flex: none; width: 21px; stroke: var(--vp-c-text-2); stroke-width: 1.75; fill: none; }
.sdk-form select { padding: 9px 10px; font: inherit; font-size: 14px; cursor: pointer; appearance: auto; color: var(--vp-c-text-2); }
.sdk-start { display: flex; flex-wrap: wrap; gap: 7px; }
.sdk-start a, .sdk-home button { color: var(--vp-c-text-2); background: var(--vp-c-bg-soft); border-radius: 7px; padding: 5px 10px; font: 500 12px/1.5 var(--vp-font-family-mono); }
.sdk-home button { color: var(--vp-c-brand-1); font: 550 14px/1.65 var(--vp-font-family-base); }
.sdk-home :is(a,button):hover { background-color: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.sdk-home :is(h2,h3) { border: none; margin: 0; padding: 0; letter-spacing: -.02em; }
.sdk-home h3 { font-size: 18px; margin-top: 20px; }
.group-heading, .result-header { display: flex; align-items: center; gap: 10px; margin: 30px 0 15px; }
.group-heading h2 { font: 650 23px var(--vp-font-family-mono); }
.group-heading span { font-size: 13px; line-height: 22px; padding: 0 7px; color: var(--vp-c-text-2); background: var(--vp-c-bg-soft); border-radius: 6px; }
.result-header { justify-content: space-between; font-size: 14px; color: var(--vp-c-text-2); }
.sdk-home ul { list-style: none; margin: 12px 0; padding: 0; }
.sdk-home li { margin: 0; }
.library-grid { display: grid; grid-template-columns: repeat(auto-fill,minmax(min(245px,100%),1fr)); gap: 10px; }
.library-grid a, .sdk-results a { display: flex; flex-wrap: wrap; align-content: flex-start; align-items: baseline; gap: 4px 12px; color: var(--vp-c-text-1); line-height: 1.5; font-size: 15px; height: 100%; padding: 12px 15px; border-radius: 12px; overflow-wrap: anywhere; }
.library-grid a { border: 1px solid var(--vp-c-divider); }
.library-grid a:hover { border-color: var(--vp-c-brand-1); }
.lib-label { font: 600 14px/1.55 var(--vp-font-family-mono); }
.lib-about, .sdk-results small { color: var(--vp-c-text-2); font-weight: 400; font-size: 13px; line-height: 1.5; }
.lib-about { width: 100%; }
.sdk-results { border: 1px solid var(--vp-c-divider); border-radius: 12px; }
.sdk-results li + li { border-top: 1px solid var(--vp-c-divider); }
.sdk-results a { border-radius: 6px; }
.sdk-results small { font-family: var(--vp-font-family-mono); }
.native-fold { margin-top: 28px; padding-top: 18px; border-top: 1px solid var(--vp-c-divider); }
.native-fold summary { cursor: pointer; font: 600 18px var(--vp-font-family-mono); }
.native-fold span:not(.lib-label) { font: 400 14px var(--vp-font-family-base); color: var(--vp-c-text-2); }
@media (max-width: 540px) {
  .sdk-form { gap: 6px; grid-template-columns: 1fr 1fr; }
  .sdk-form select:last-child { grid-column: 1 / -1; }
  .sdk-form label { padding: 0 11px; gap: 9px; }
  .sdk-form input::placeholder { font-size: 14px; }
}
</style>
