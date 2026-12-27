<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import { useData } from 'vitepress';
import { activateCards } from '../../../scripts/sdk/assets/cards.mjs';
import '../../../scripts/sdk/assets/cards.css';

const { lang } = useData();
const props = defineProps({ file: { type: String, required: true }, fold: Boolean });
const root = ref();
const t = (ru, en) => lang.value === 'en' ? en : ru;
let dispose;
onMounted(() => { dispose = activateCards(root.value); });
onUnmounted(() => dispose?.());
</script>

<template>
  <div ref="root" class="guide-code sdk-cards">
    <div class="snippet" :data-fold="fold ? '' : null">
      <div class="code-head">
        <span class="code-title">{{ file.split('/').at(-1) }}</span>
        <span v-if="file.startsWith('main/')" class="api-tag">main</span>
        <button hidden type="button" data-copy :data-done="t('Скопировано', 'Copied')">{{ t('Копировать', 'Copy') }}</button>
        <button hidden type="button" :data-download="file.split('/').at(-1)" :aria-label="t('Скачать файл', 'Download file')"
          :title="t('Скачать файл', 'Download file')"></button>
      </div>
      <slot />
      <button v-if="fold" type="button" hidden class="expand-code" aria-expanded="false"
        :data-more-label="t('Показать весь код', 'Show more')" :data-less-label="t('Свернуть код', 'Show less')">
        {{ t('Показать весь код', 'Show more') }}
      </button>
    </div>
  </div>
</template>

<style>
.vp-doc .guide-code { margin: 19px 0; }
.vp-doc .guide-code div.language-te { margin: 0; padding: 0; border-radius: 0; border: none; background: var(--sdk-code); }
.vp-doc .guide-code div.language-te button.copy, .vp-doc .guide-code div.language-te span.lang { display: none; }
.vp-doc .guide-code div.language-te pre { padding: 0; margin: 0; }
.vp-doc .guide-code .snippet div.language-te pre code { padding: 16px; font-size: 13px; line-height: 1.7; font-family: var(--sdk-mono); }
.vp-doc .guide-code .snippet .expand-code { z-index: 3; }
.vp-doc .guide-code .snippet.folded::after { z-index: 2; }
.vp-doc .guide-code .snippet.folded div.language-te pre { overflow: hidden; }
.vp-doc .guide-code .snippet .code-head { line-height: 1.5; }
@media (max-width: 480px) {
  .vp-doc .guide-code .snippet [data-copy] { font-size: 0; gap: 0; }
  .vp-doc .guide-code .snippet [data-copy].copied { font-size: 11px; }
}
</style>
