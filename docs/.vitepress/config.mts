import { defineConfig } from 'vitepress';
import { book, sdk, pageLink } from './sections.mjs';
import teyra from './teyra.mjs';
import { site } from '../../landing/src/site.mjs';

const base = new URL(site.url).pathname;
const sitemapPath = (url: string) => base + url.replace(/(^|\/)index\.html$/, '$1');
const landingPath = /^\/(?:en\/?)?(?:[?#]|$)/;
const apiPath = /^\/(?:en\/)?sdk\/api(?:\/|$)/;

function locale(lang: 'ru' | 'en') {
  const en = lang === 'en';
  const bookTitle = en ? 'The Teyra Book' : 'Книга Teyra';
  const home = pageLink(lang);
  const bookRoute = pageLink(lang, 'book');
  const sdkRoute = pageLink(lang, 'sdk');
  const item = (text, ...path) => {
    const link = pageLink(lang, ...path);
    return apiPath.test(link) ? { text, link, target: '_self' } : { text, link };
  };
  return {
    label: en ? 'English' : 'Русский',
    lang: en ? 'en' : 'ru-RU',
    description: en
      ? 'Learn Teyra through programs for the terminal, servers, native interfaces and data processing.'
      : 'Изучайте Teyra на примерах консольных утилит, серверов, нативных интерфейсов и обработки данных.',
    themeConfig: {
      logoLink: { link: base + home.slice(1), target: '_self' },
      nav: [
        item(bookTitle, 'book'),
        item('SDK', 'sdk'),
        item('API', 'sdk', 'api'),
        { text: en ? 'Install' : 'Установка', link: home + '#install', target: '_self' },
      ],
      sidebar: {
        [bookRoute]: [{
          text: bookTitle,
          link: bookRoute,
          items: book.map(([slug, ru, english]) => item(en ? english : ru, 'book', slug)),
        }],
        [sdkRoute]: [
          { text: en ? 'SDK overview' : 'Обзор SDK', link: sdkRoute },
          ...sdk.map(([id, ru, english, topics]) => ({
            text: en ? english : ru,
            collapsed: true,
            items: topics.map(([slug, labelRU, labelEN]) => item(en ? labelEN : labelRU, 'sdk', id, slug)),
          })),
          item(en ? 'API reference' : 'Справочник API', 'sdk', 'api'),
        ],
      },
      outline: { level: [2, 3], label: en ? 'On this page' : 'На этой странице' },
      sidebarMenuLabel: en ? 'Menu' : 'Меню',
      returnToTopLabel: en ? 'Back to top' : 'К началу',
      langMenuLabel: en ? 'Change language' : 'Переключить язык',
      docFooter: en ? { prev: 'Previous', next: 'Next' } : { prev: 'Назад', next: 'Далее' },
      footer: { message: 'Teyra · Release Preview' },
    },
  };
}

export default defineConfig({
  base,
  title: 'Teyra',
  outDir: '../dist',
  appearance: 'dark',
  locales: { root: locale('ru'), en: locale('en') },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: base + 'logo.svg' }],
    ['meta', { name: 'theme-color', content: '#0d0b12' }],
  ],
  sitemap: {
    hostname: new URL(site.url).origin,
    transformItems: items => items.map(item => ({
      ...item,
      url: sitemapPath(item.url),
      links: item.links?.map(link => ({ ...link, url: sitemapPath(link.url) })),
    })),
  },
  markdown: {
    languages: [teyra],
    config(markdown) {
      const renderLink = markdown.renderer.rules.link_open!;
      markdown.renderer.rules.link_open = (tokens, index, options, env, self) => {
        const link = tokens[index].attrGet('href');
        // The landing and API are rendered outside VitePress.
        if (link && (landingPath.test(link) || apiPath.test(link))) {
          tokens[index].attrSet('href', base + link.slice(1));
          tokens[index].attrSet('target', '_self');
        }
        return renderLink(tokens, index, options, env, self);
      };
    },
  },
  ignoreDeadLinks: [/^\/(?:teyra-language\/)?(?:en\/)?sdk\/api(?:\/|$)/],
  transformHead({ page }) {
    if (page === '404.md') return [];
    const route = page.replace(/index\.md$/, '');
    const subpath = route.replace(/^en\//, '');
    return [
      ['link', { rel: 'canonical', href: new URL(route, site.url).href }],
      ['link', { rel: 'alternate', hreflang: 'ru', href: new URL(subpath, site.url).href }],
      ['link', { rel: 'alternate', hreflang: 'en', href: new URL('en/' + subpath, site.url).href }],
    ];
  },
  themeConfig: {
    logo: '/logo.svg',
    search: {
      provider: 'local',
      options: {
        locales: {
          root: {
            translations: {
              button: { buttonText: 'Поиск' },
              modal: {
                displayDetails: 'Показать подробности',
                resetButtonTitle: 'Очистить поиск',
                backButtonTitle: 'Назад',
                noResultsText: 'Результатов нет для',
                footer: { selectText: 'выбрать', navigateText: 'перемещение', closeText: 'закрыть' },
              },
            },
          },
        },
      },
    },
  },
});
