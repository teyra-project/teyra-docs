<script setup>
import { computed, ref, watch, onMounted, onUnmounted } from 'vue';
import { useData, withBase } from 'vitepress';
import { data } from '../guide-index.data.mjs';
import { pageLink } from '../sections.mjs';
import { activateCards } from '../../../scripts/sdk/assets/cards.mjs';
import '../../../scripts/sdk/assets/cards.css';

const props = defineProps({ jump: Boolean });
const { lang, page } = useData();
const en = computed(() => lang.value === 'en');
const t = (ru, english) => en.value ? english : ru;
const route = computed(() => page.value.relativePath.replace(/^en\//, '').replace(/\/index\.md$/, ''));
const paths = computed(() => data.modules[route.value] ?? []);
const examples = computed(() => data.tasks.filter(task => 'sdk/' + task.guide === route.value));
function address(path) {
  return withBase(pageLink(en.value ? 'en' : 'ru', 'sdk', 'api', ...path.split('/')));
}
const selected = ref('');
const current = computed(() => paths.value.includes(selected.value) ? selected.value : paths.value[0]);
const active = ref(false), status = ref('idle'), reader = ref(), topic = ref();
const query = ref(''), matches = ref(0);
let observer, request, deactivate;
let symbols = [];
function filter() {
  const words = query.value.toLowerCase().trim().split(/\s+/);
  matches.value = 0;
  for (const [card, label] of symbols) {
    card.hidden = !words.every(w => label.includes(w));
    if (!card.hidden) matches.value++;
  }
  for (const group of reader.value?.querySelectorAll('.api-section') ?? []) {
    group.hidden = !group.querySelector('article:not([hidden])');
  }
}

async function populate() {
  if (!active.value || !current.value || !reader.value) return;
  request?.abort();
  const next = new AbortController();
  request = next;
  const url = address(current.value);
  status.value = 'loading';
  query.value = '';
  deactivate?.();
  symbols = [];
  reader.value.replaceChildren();
  try {
    // Use the very same generated cards as the standalone reference. In a
    // guide with many related modules only the requested one is downloaded.
    const response = await fetch(url, { signal: next.signal, redirect: 'error' });
    if (!response.ok) throw new Error('Unavailable reference');
    const html = await response.text();
    if (next.signal.aborted) return;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const content = doc.querySelector('.api-entries [data-declarations]');
    if (!content || content.querySelector('script,iframe,form,object,embed,style,link,base')) throw new Error('Expected static API cards');
    content.querySelector('#api')?.remove();
    // Keep a shared deep link stable after a reload or a module switch.
    for (const a of content.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href');
      if (href.startsWith('#kind-')) {
        a.href = '#reference-' + href.slice(1);
      } else {
        if (href.startsWith('#')) a.setAttribute('href', url + href);
        a.target = '_self';
      }
    }
    for (const el of content.querySelectorAll('[id]')) el.id = 'reference-' + el.id;
    reader.value.append(document.importNode(content, true));
    symbols = [...reader.value.querySelectorAll('.declaration')].map(card =>
      [card, card.textContent.toLowerCase()]);
    filter();
    deactivate = activateCards(reader.value);
    status.value = 'ready';
  } catch {
    if (!next.signal.aborted) status.value = 'error';
  }
}
watch([active, current, en], populate);
watch(query, filter);
onMounted(() => {
  if (props.jump) return;
  if (location.hash.startsWith('#api') || !window.IntersectionObserver) {
    active.value = true;
    return;
  }
  observer = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) {
      active.value = true;
      observer.disconnect();
    }
  }, { rootMargin: '700px 0px' });
  observer.observe(topic.value);
});
onUnmounted(() => {
  observer?.disconnect();
  request?.abort();
  deactivate?.();
});
</script>

<template>
  <div v-if="jump" class="guide-jump vp-raw">
    <a href="#api">{{ t('Перейти к API', 'Jump to API') }} ↓</a>
    <details v-if="examples.length">
      <summary>{{ t('Примеры', 'Examples') }} <span>{{ examples.length }}</span></summary>
      <ul>
        <li v-for="example in examples" :key="example.id">
          <a :href="address(example.module) + '#' + example.id" target="_self">
            {{ example.question[en ? 1 : 0].replaceAll('`', '') }}
          </a>
          <small v-if="example.main">main</small>
        </li>
      </ul>
    </details>
  </div>
  <section v-else ref="topic" class="guide-reader vp-raw" data-guide-api>
    <div class="reference-controls">
      <select v-if="paths.length > 1" :value="current" :aria-label="t('Модуль', 'Module')"
        @change="selected = $event.target.value">
        <option v-for="path in paths" :key="path" :value="path">{{ path }}</option>
      </select>
      <code v-else>{{ current }}</code>
      <a v-if="current" :href="address(current)" target="_self">{{ t('Открыть модуль', 'Open module') }} ↗</a>
      <input v-if="status === 'ready' && symbols.length" v-model="query" type="search"
        :placeholder="t('Найти функцию, событие или тип', 'Find a function, event or type')"
        :aria-label="t('Поиск в модуле', 'Search this module')" autocomplete="off" spellcheck="false"
        @keydown.esc="query = ''" />
    </div>
    <p v-if="status === 'loading'" role="status">{{ t('Загрузка API…', 'Loading API…') }}</p>
    <p v-else-if="status === 'error'" role="status">
      {{ t('Не удалось загрузить карточки.', 'Unable to load the reference.') }}
      <button @click="populate">{{ t('Повторить', 'Retry') }}</button>
    </p>
    <p v-else-if="query && !matches" role="status">{{ t('Совпадений нет', 'No matches') }}</p>
    <div ref="reader" class="sdk-cards" :class="{ filtering: query.trim() }" @click="e => { if (e.target.closest('.api-links a')) query = ''; }"></div>
    <details v-if="status === 'idle' && paths.length > 1" class="guide-fallback">
      <summary>{{ t('Все модули главы', 'All modules in this guide') }}</summary>
      <a v-for="p in paths" :key="p" :href="address(p)" target="_self">{{ p }}</a>
    </details>
  </section>
</template>

<style>
.vp-doc .guide-jump { display: flex; align-items: baseline; flex-wrap: wrap; gap: 10px 24px; font-size: 14px; margin: 16px 0 22px; }
.vp-doc .guide-jump details { flex-grow: 1; }
.vp-doc .guide-jump details[open] { flex-basis: 100%; }
.vp-doc .guide-jump details :is(small,span) { color: var(--vp-c-text-2); margin-left: 4px; font: 12px var(--sdk-mono); }
.vp-doc .guide-jump summary { cursor: pointer; color: var(--vp-c-text-2); }
.vp-doc .guide-jump a, .vp-doc .reference-controls a { text-decoration: none; color: var(--vp-c-brand-1); }
.vp-doc .guide-jump a:hover, .vp-doc .reference-controls a:hover { text-decoration: underline; }
.vp-doc .guide-reader { margin-top: 20px; }
.reference-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; font-size: 14px; }
.reference-controls :is(input,select) { padding: 8px 12px; background: var(--vp-c-bg-soft); border-radius: 10px; border: 1px solid var(--vp-c-divider); min-width: 0; max-width: 100%; color: var(--vp-c-text-1); }
.reference-controls input { flex-basis: 100%; }
.reference-controls select { appearance: auto; flex: 1 1 200px; font: 14px/1.7 var(--sdk-mono); }
.reference-controls :focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.guide-fallback a { display: block; padding: 3px 0; }
.guide-reader .sdk-cards { margin-top: 14px; }
.vp-doc .guide-reader .sdk-cards h3 code { background: none; padding: 0; color: inherit; font-size: 1em; }
.vp-doc .guide-reader .sdk-cards h2 { margin: 28px 0 15px; font-size: 22px; }
.vp-doc .guide-reader .sdk-cards :is(h2,h3) a { font-weight: inherit; }
.vp-doc .guide-reader .sdk-cards .signature code { color: inherit; }
.vp-doc .guide-reader .sdk-cards .signature { white-space: pre; }
.vp-doc .guide-reader .sdk-cards :is(.origin-links,.api-links) { line-height: 1.7; }
.guide-reader .sdk-cards .declaration { content-visibility: auto; contain-intrinsic-size: auto 440px; }
.guide-reader .sdk-cards.filtering :is(.api-links,.import-block,.callback-list,.scope-info) { display: none; }
@media (max-width: 600px) { .reference-controls input { font-size: 16px; } }
</style>
