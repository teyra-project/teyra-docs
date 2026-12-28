import { h } from 'vue';
import { useData } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import { repositoryLabel, site } from '../../../landing/src/site.mjs';
import githubIcon from '../../../landing/src/assets/github.svg';
import './brand.css';

export default {
  extends: DefaultTheme,
  Layout() {
    const { lang } = useData();
    const label = repositoryLabel(lang.value);
    return h(DefaultTheme.Layout, null, {
      'nav-bar-content-after': () => h('a', {
        class: 'github-link',
        href: site.repository,
        target: '_blank',
        rel: 'noopener noreferrer',
        'aria-label': label,
        title: label,
      }, h('img', { src: githubIcon, width: 20, height: 20, alt: '' })),
    });
  },
};
