<script setup>
import { computed, ref } from 'vue';
import { useData, withBase } from 'vitepress';
import { book, sdk, pageLink } from '../sections.mjs';
import { data } from '../guide-index.data.mjs';

const { lang } = useData();
const english = computed(() => lang.value === 'en');
const locale = computed(() => english.value ? 'en' : 'ru');
const text = (ru, en) => english.value ? en : ru;
const props = defineProps({ kind: { type: String, required: true } });
const query = ref('');
const normalize = value => value.trim().toLowerCase().replaceAll('ё', 'е').replaceAll('_', ' ');
const terms = computed(() => normalize(query.value).split(/\s+/).filter(Boolean));

// A book chapter belongs to the part that begins at the most recent start.
const parts = [
  ['getting-started', 'Первые программы', 'First programs'],
  ['ownership', 'Владение и время жизни', 'Ownership and lifetimes'],
  ['functions', 'Контракты и обработка ошибок', 'Contracts and error handling'],
  ['modules', 'Состав программы', 'Program structure'],
  ['async', 'Выполнение и проверка', 'Execution and testing'],
  ['project', 'Собственный проект', 'Building a project'],
];
const chapters = [];
for (const topic of book) {
  const start = parts.find(([slug]) => slug === topic[0]);
  if (start) chapters.push([...start, []]);
  chapters.at(-1)[3].push(topic);
}

const vocabulary = {
  data: 'enum struct generics виды перечисления структуры обобщения',
  functions: 'fn method operator closure лямбда замыкания параметры',
  references: 'reference ref lifetime место хранения ссылка на поле',
  ownership: 'move borrow clone take copy владелец заимствование',
  errors: 'result ok err nullable null ошибки условие ternary тернарный оператор',
  macros: 'syntax plugin generation макрос плагины',
  animation: 'style transition keyframes анимация стили переходы',
  navigation: 'router route маршрутизация роутер',
  reactivity: 'event store effect события кэш состояние',
  database: 'sqlite postgresql mysql mongodb базы данных',
  providers: 'llama onnx tensorflow torch вывод моделей',
  location: 'gps geolocation геолокация',
  nearby: 'ble gatt устройства',
  library: 'photos gallery фотографии галерея',
};
const sections = computed(() => (props.kind === 'book' ? chapters : sdk)
  .map(([id, ru, en, topics]) => {
    const rows = [];
    for (const [slug, titleRu, titleEn] of topics) {
      const route = props.kind === 'book' ? ['book', slug] : ['sdk', id, slug];
      const paths = data.modules[route.join('/')] ?? [];
      const titles = normalize([ru, en, id, slug, titleRu, titleEn, vocabulary[slug]].join(' '));
      const search = normalize([titles, ...paths].join(' '));
      if (!terms.value.every(term => search.includes(term))) continue;
      const match = terms.value.some(term => !titles.includes(term))
        ? paths.find(path => terms.value.every(term => titles.includes(term) || normalize(path).includes(term)))
        : null;
      rows.push({ href: withBase(pageLink(locale.value, ...route)), title: text(titleRu, titleEn), match });
    }
    return { id, title: text(ru, en), rows };
  })
  .filter(section => section.rows.length));

const count = computed(() => sections.value.reduce((sum, section) => sum + section.rows.length, 0));
const searchApi = computed(() => withBase(pageLink(locale.value, 'sdk', 'api')) +
  (query.value.trim() ? '?q=' + encodeURIComponent(query.value.trim()) : ''));
</script>

<template>
  <div class="directory" :data-directory="kind">
    <div class="directory-filter">
      <label for="guide-query">{{ text('Фильтр по теме или модулю', 'Filter by topic or module') }}</label>
      <input id="guide-query" v-model="query" type="search" autocomplete="off" spellcheck="false"
        :placeholder="kind === 'book' ? text('Владение, enum, std/maps…', 'Ownership, enum, std/maps…') :
          text('Анимация, HTTP, std/gpu…', 'Animation, HTTP, std/gpu…')"
        @keydown.esc="query = ''" />
      <span role="status">{{ text('Найдено', 'Matches') }} {{ count }}</span>
    </div>
    <p v-if="terms.length" class="directory-lookup">
      <a :href="searchApi" target="_self">{{ text('Искать в справочнике API', 'Search the API reference') }} →</a>
    </p>
    <section v-for="section in sections" :key="section.id" class="directory-group">
      <h3 :id="'part-' + section.id" tabindex="-1">
        {{ section.title }}
        <a class="header-anchor" :href="'#part-' + section.id" :aria-label="section.title"></a>
      </h3>
      <ul>
        <li v-for="row in section.rows" :key="row.href">
          <a :href="row.href">{{ row.title }}<small v-if="row.match">{{ row.match }}</small></a>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.directory { margin: 18px 0 32px; }
.directory-filter { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; align-items: baseline; }
.directory-filter label { font-weight: 550; }
.directory-filter span { font-size: 13px; color: var(--vp-c-text-2); font-variant-numeric: tabular-nums; }
.directory-filter input {
  grid-area: 2 / 1 / 3 / 3;
  background: var(--vp-c-bg-alt); color: var(--vp-c-text-1);
  font: inherit; font-size: 16px; border: 1px solid var(--vp-c-divider);
  border-radius: 8px; padding: 8px 14px; width: 100%; min-width: 0;
}
.directory-filter input:focus { outline: 2px solid var(--vp-c-brand-1); outline-offset: 1px; }
.directory-group h3 { font-size: 17px; line-height: 1.4; margin: 24px 0 8px; }
.directory-group ul {
  list-style: none; display: grid; gap: 0 24px; padding: 0; margin: 0;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 245px), 1fr));
}
.directory-group li { border-top: 1px solid var(--vp-c-divider); padding: 0; margin: 0; }
.directory-group li a { font-size: 15px; line-height: 1.4; text-decoration: none; display: block; padding: 10px 0; }
.directory-group li a:hover { text-decoration: underline; text-underline-offset: 3px; }
.directory-group small {
  display: block; color: var(--vp-c-text-2); font: 12px/1.5 var(--vp-font-family-mono); overflow-wrap: anywhere;
}
.directory-lookup { font-size: 14px; }
@media (max-width: 440px) { .directory-filter label { font-size: 14px; } }
</style>
