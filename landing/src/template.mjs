import { site, pageUrl, assetUrl, repositoryLabel } from "./site.mjs";

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

function highlight(source) {
  const keywords = new Set('import from export fn const let return if else for while break continue match struct enum type interface new defer async await true false null mut move'.split(' '));
  const primitives = new Set('auto bool string int uint i8 i16 i32 i64 i128 u8 u16 u32 u64 u128 f32 f64 float void'.split(' '));
  const pattern = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\.)*"|\b[A-Za-z_]\w*\b|\b\d+(?:\.\d+)?\b/g;
  let output = '', previous = 0;
  for (const match of source.matchAll(pattern)) {
    const value = match[0];
    const type = value.startsWith('//') || value.startsWith('/*') ? 'comment'
      : value.startsWith('"') ? 'string'
      : /^\d/.test(value) ? 'number'
      : keywords.has(value) ? 'keyword'
      : primitives.has(value) || /^[A-Z]/.test(value) ? 'type'
      : /^\s*(?:<[^>\n]+>)?\s*\(/.test(source.slice(match.index + value.length)) ? 'function'
      : null;
    output += esc(source.slice(previous, match.index));
    output += type ? `<span class="token-${type}">${esc(value)}</span>` : esc(value);
    previous = match.index + value.length;
  }
  return output + esc(source.slice(previous));
}

function icon(name) {
  const shapes = {
    native: '<rect x="7" y="7" width="18" height="18" rx="3"/><rect x="12" y="12" width="8" height="8" rx="1"/><path d="M12 3v4m8-4v4M12 25v4m8-4v4M3 12h4m-4 8h4m18-8h4m-4 8h4"/>',
    ownership: '<path d="m16 3 11 5v8c0 6-11 13-11 13S5 22 5 16V8z"/><path d="m11 15 4 4 7-8"/>',
    types: '<path d="m12 7-9 9 9 9M20 7l9 9-9 9M19 3l-6 26"/>',
    state: '<circle cx="16" cy="16" r="4"/><path d="M16 3v5m0 16v5M3 16h5m16 0h5M7 7l4 4m10 10 4 4M7 25l4-4m10-10 4-4"/>',
    async: '<circle cx="16" cy="16" r="12"/><path d="M16 8v9l6 3M7 4l-3 3m21-3 3 3"/>',
    tools: '<rect x="4" y="6" width="24" height="20" rx="3"/><path d="m9 12 4 4-4 4m8 0h6"/>',
    workflow: '<rect x="4" y="4" width="9" height="9" rx="2"/><rect x="19" y="19" width="9" height="9" rx="2"/><path d="M13 8h10v11M19 24H9V13"/>',
    syntax: '<path d="M11 4H8v8l-4 4 4 4v8h3M21 4h3v8l4 4-4 4v8h-3"/><path d="m13 16 3 3 5-6"/>',
  };
  return `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">${shapes[name]}</svg>`;
}

function pulsar(label) {
  return `<div class="pulsar" role="img" aria-label="${esc(label)}" data-pulsar data-renderer="fallback" data-motion="still">
  <div class="pulsar-fallback" aria-hidden="true"></div>
  <canvas class="pulsar-canvas" aria-hidden="true"></canvas>
</div>`;
}

export function renderPage(c) {
  const base = c.lang === 'en' ? '../' : './';
  const canonical = pageUrl(c.lang);
  const book = c.lang === 'en' ? 'The Book' : 'Книга';
  const documentation = c.lang === 'en' ? 'Documentation' : 'Документация';
  const socialImage = assetUrl(`social-${c.lang}.png`);
  const commands = [
    `curl -fsSL ${site.url}install.sh | sh`,
    `irm ${site.url}install.ps1 | iex`,
    'teyra self-update',
  ];
  const imageAlt = c.lang === 'ru'
    ? 'Логотип Teyra и анонс Release Preview'
    : 'Teyra logo and Release Preview announcement';
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite', '@id': site.url + '#website',
        url: site.url, name: site.name, inLanguage: ['ru', 'en'],
        publisher: { '@id': site.url + '#author' },
      },
      {
        '@type': 'WebPage', '@id': canonical + '#webpage',
        url: canonical, name: c.title, description: c.description,
        inLanguage: c.lang, isPartOf: { '@id': site.url + '#website' },
        primaryImageOfPage: {
          '@type': 'ImageObject', url: socialImage, width: 1200, height: 630,
        },
      },
      { '@type': 'Person', '@id': site.url + '#author', name: site.author },
    ],
  };
  return `<!doctype html>
<html lang="${c.lang}" prefix="og: https://ogp.me/ns#">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#08080d" />
  <title>${esc(c.title)}</title>
  <meta name="description" content="${esc(c.description)}" />
  <meta name="author" content="${esc(site.author)}" />
  <meta name="application-name" content="Teyra" />
  <meta name="color-scheme" content="dark" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${esc(canonical)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Teyra" />
  <meta property="og:locale" content="${esc(c.locale)}" />
  <meta property="og:locale:alternate" content="${c.lang === 'ru' ? 'en_US' : 'ru_RU'}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:title" content="${esc(c.title)}" />
  <meta property="og:description" content="${esc(c.description)}" />
  <meta property="og:image" content="${esc(socialImage)}" />
  <meta property="og:image:secure_url" content="${esc(socialImage)}" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${esc(imageAlt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(c.title)}" />
  <meta name="twitter:description" content="${esc(c.description)}" />
  <meta name="twitter:image" content="${esc(socialImage)}" />
  <meta name="twitter:image:alt" content="${esc(imageAlt)}" />
  <link rel="icon" type="image/png" sizes="32x32" href="${base}assets/favicon-32.png" />
  <link rel="icon" type="image/svg+xml" sizes="any" href="${base}assets/logo.svg" />
  <link rel="apple-touch-icon" sizes="180x180" href="${base}assets/apple-touch-icon.png" />
  <link rel="alternate" hreflang="ru" href="${esc(pageUrl('ru'))}" />
  <link rel="alternate" hreflang="en" href="${esc(pageUrl('en'))}" />
  <link rel="alternate" hreflang="x-default" href="${esc(pageUrl('ru'))}" />
  <link rel="sitemap" type="application/xml" href="${esc(new URL('sitemap.xml', site.url).href)}" />
  <script type="application/ld+json">${JSON.stringify(structuredData).replaceAll('<', '\\u003c')}</script>
  <link rel="stylesheet" href="${base}assets/style.css" />
  <script defer src="${base}assets/pulsar-renderer.js"></script>
  <script defer src="${base}assets/app.js"></script>
</head>
<body>
  <a class="skip-link" href="#main">${esc(c.skip)}</a>
  <div class="site" id="top">
    <header class="site-header wrap">
      <a href="#top" class="brand" aria-label="Teyra"><img src="${base}assets/logo.svg" width="34" height="34" alt="" /><span>teyra</span></a>
      <nav class="documentation-nav" aria-label="${documentation}"><a href="./book/">${book}</a><a href="./sdk/">SDK</a></nav>
      <a class="github-button" href="${site.repository}" target="_blank" rel="noopener noreferrer" aria-label="${repositoryLabel(c.lang)}">
        <img src="${base}assets/github.svg" width="18" height="18" alt="" /><span>GitHub</span>
      </a>
      <nav class="languages" aria-label="${esc(c.language)}"><a href="${base}" lang="ru" hreflang="ru" data-language ${c.lang === 'ru' ? 'aria-current="page"' : ''}>RU</a><span aria-hidden="true">/</span><a href="${base}en/" lang="en" hreflang="en" data-language ${c.lang === 'en' ? 'aria-current="page"' : ''}>EN</a></nav>
    </header>
    <main id="main">
      <section class="hero wrap" aria-labelledby="hero-title">
        <div class="hero-copy">
          <p class="hero-wordmark"><img src="${base}assets/logo.svg" width="28" height="28" alt="" />Teyra</p>
          <h1 id="hero-title"><span>${esc(c.hero[0])}</span><span>${esc(c.hero[1])} <span class="accent">${esc(c.hero[2])}</span></span></h1>
          <p class="hero-description">${esc(c.heroText)}</p>
          <div class="hero-actions"><a class="launch-pill" href="#install"><span class="status-dot"></span>${esc(c.primary)}<span class="pill-separator"></span>RELEASE PREVIEW</a><a class="hero-code-link" href="./book/getting-started/">${book}</a></div>
          <p class="hero-signal"><span aria-hidden="true">✦</span>${esc(c.signal)}</p>
        </div>
        <div class="hero-art">${pulsar(c.figureLabel)}<span class="art-coordinate">TEYRA / PREVIEW</span><span class="art-caption">${esc(c.coordinates)}</span></div>
      </section>
      <div class="facts wrap">${c.facts.map(([label, detail]) => `<div><span>${esc(label)}</span><p>${esc(detail)}</p></div>`).join('')}</div>
      <section class="features wrap" id="features" aria-labelledby="features-title">
        <div class="section-heading"><div><p class="eyebrow">${esc(c.featuresEyebrow)}</p><h2 id="features-title">${esc(c.featuresTitle[0])}<br /><span>${esc(c.featuresTitle[1])}</span></h2></div><p>${esc(c.featuresText)}</p></div>
        <div class="feature-grid">${c.features.map(f => `<article class="feature"><div class="feature-meta"><span>${esc(f.tag)}</span>${icon(f.icon)}</div><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p></article>`).join('')}</div>
      </section>
      <section class="code-section wrap" id="code" aria-labelledby="code-title">
        <div class="code-intro"><p class="eyebrow">${esc(c.codeEyebrow)}</p><h2 id="code-title">${esc(c.codeTitle[0])}<br /><span>${esc(c.codeTitle[1])}</span></h2><p>${esc(c.codeText)}</p><div class="code-detail">${c.examples.map((e, i) => `<div data-description="${e.id}" ${i ? 'hidden' : ''}><h3>${esc(e.title)}</h3><p>${esc(e.detail)}</p></div>`).join('')}</div></div>
        <div class="code-window"><div class="code-window-top"><span class="window-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>TEYRA / .te</span><span class="window-symbol" aria-hidden="true">⌘</span></div><div class="code-tabs" role="tablist" aria-label="${esc(c.tabLabel)}">${c.examples.map((e, i) => `<button type="button" role="tab" id="tab-${e.id}" data-tab="${e.id}" aria-selected="${i === 0}" aria-controls="panel-${e.id}" tabindex="${i === 0 ? 0 : -1}">${esc(e.label)}</button>`).join('')}</div>${c.examples.map((e, i) => `<div class="code-panel" role="tabpanel" id="panel-${e.id}" aria-labelledby="tab-${e.id}" tabindex="0" ${i ? 'hidden' : ''}><div class="code-filename">${esc(e.file)}</div><pre><code>${highlight(e.code)}</code></pre><div class="code-output"><span><i></i>${esc(c.output)}</span><code>${esc(e.result)}</code></div></div>`).join('')}</div>
      </section>
      <section class="launch-section wrap" id="install" aria-labelledby="launch-title" data-release-index="${base}releases/preview.txt">
        <div class="launch-inner">
          <div class="launch-orbit" aria-hidden="true"></div>
          <p class="eyebrow" data-release-version>Release Preview</p>
          <h2 id="launch-title">${esc(c.launchTitle)}</h2>
          <p class="launch-description">${esc(c.launchText)}</p>
          <p class="launch-description" data-release-status hidden>${esc(c.installPending)}</p>
          <div data-release-assets>
            <div class="install-commands">
              ${commands.map((command, index) => `<div class="install-command"><div><h3>${esc(c.installPlatforms[index])}</h3><button type="button" data-copy data-copied="${esc(c.copied)}" hidden>${esc(c.copy)}</button></div><pre><code>${esc(command)}</code></pre></div>`).join('')}
            </div>
            <p class="launch-description">${esc(c.installAfter)}</p>
            <p class="install-platforms">${esc(c.platforms)}</p>
          </div>
        </div>
      </section>
    </main>
    <footer class="site-footer wrap"><a class="brand" href="#top"><img src="${base}assets/logo.svg" width="26" height="26" alt=""/><span>teyra</span></a><p>${esc(c.footer)}</p><a href="#top" class="back-top">${esc(c.back)}<span aria-hidden="true">↑</span></a></footer>
  </div>
</body>
</html>`;
}
