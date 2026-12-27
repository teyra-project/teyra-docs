const language = document.querySelector('.language');
function preservePosition() {
  const url = new URL(language.href);
  url.hash = location.hash;
  url.search = location.search;
  language.href = url.href;
}
preservePosition();
addEventListener('hashchange', preservePosition);
addEventListener('pageshow', preservePosition);

if (document.querySelector('[data-sdk-search]')) {
  import('./search.js').then(({ setup }) => setup(preservePosition));
}

const input = document.querySelector('[data-local]');
if (input) {
  const tree = input.closest('details');
  const narrow = matchMedia('(max-width: 830px)');
  const labels = [...tree.querySelectorAll('[data-jump]')].map(link => {
    const target = document.getElementById(link.hash.slice(1));
    const name = link.textContent.toLowerCase();
    return { link, target, name };
  });
  const groups = [...tree.querySelectorAll('.index-group')];
  const empty = tree.querySelector('[data-empty]');
  const adjust = () => { tree.open = !narrow.matches; };
  adjust();
  narrow.addEventListener('change', adjust);
  input.parentElement.hidden = false;
  input.addEventListener('input', () => {
    const words = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const row of labels) {
      row.haystack ??= [row.name, ...Array.from(row.target.querySelectorAll('.purpose, .api-types'), p => p.textContent.toLowerCase())].join(' ');
      row.link.hidden = !words.every(word => row.haystack.includes(word));
      if (!row.link.hidden) visible++;
    }
    for (const group of groups) group.hidden = !group.querySelector('[data-jump]:not([hidden])');
    empty.hidden = visible > 0;
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter') tree.querySelector('[data-jump]:not([hidden])')?.click();
    if (event.key === 'Escape' && !input.value) input.blur();
  });
  tree.addEventListener('click', event => {
    if (narrow.matches && event.target.closest('a')) tree.open = false;
  });
  function highlight() {
    const target = document.getElementById(location.hash.slice(1))?.closest('article');
    for (const row of labels) {
      if (row.target === target) {
        row.link.setAttribute('aria-current', 'location');
        const nav = row.link.closest('nav');
        if (!row.link.hidden && tree.open) {
          const delta = row.link.getBoundingClientRect().top - nav.getBoundingClientRect().top;
          if (delta < 0 || delta > nav.clientHeight - row.link.offsetHeight) {
            nav.scrollTop += delta - nav.clientHeight / 3;
          }
        }
      } else row.link.removeAttribute('aria-current');
    }
  }
  addEventListener('hashchange', highlight);
  highlight();
}

document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, select, textarea, [contenteditable]')) return;
  const search = input ?? document.querySelector('[data-sdk-search] input');
  if (!search) return;
  event.preventDefault();
  const details = search.closest('details');
  if (details) details.open = true;
  search.focus();
  search.select();
});

if (navigator.clipboard?.writeText) {
  for (const button of document.querySelectorAll('[data-copy]')) button.hidden = false;
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-copy]');
    if (!button || button.disabled) return;
    const node = button.closest('.snippet').querySelector('pre code');
    const label = button.textContent;
    button.disabled = true;
    try {
      await navigator.clipboard.writeText(node.textContent);
      button.textContent = button.dataset.done;
    } catch {
      const range = document.createRange();
      range.selectNodeContents(node);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(range);
    } finally {
      setTimeout(() => { button.disabled = false; button.textContent = label; }, 1600);
    }
  });
}
