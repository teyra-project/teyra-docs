export const site = {
  name: 'Teyra',
  url: 'https://movpushmov.dev/teyra-language/',
  author: 'movpushmov',
};

export const pageUrl = lang => new URL(lang === 'en' ? 'en/' : './', site.url).href;
export const assetUrl = file => new URL(`assets/${file}`, site.url).href;
