// Shared by the static reference and by the guide's inline API reader.
export function activateCards(root) {
  for (const button of root.querySelectorAll('[data-copy], .expand-code, [data-download]')) button.hidden = false;
  for (const snippet of root.querySelectorAll('.snippet[data-fold]')) {
    snippet.classList.add('folded');
    snippet.querySelector('pre')?.setAttribute('tabindex', '-1');
  }
  const timers = new Set();
  async function act(event) {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const snippet = button.closest('.snippet');
    const content = snippet?.querySelector('pre code');
    if (!content) return;
    if (button.matches('.expand-code')) {
      const folded = snippet.classList.toggle('folded');
      button.setAttribute('aria-expanded', String(!folded));
      button.textContent = folded ? button.dataset.moreLabel : button.dataset.lessLabel;
      content.parentElement.setAttribute('tabindex', folded ? '-1' : '0');
      if (folded && snippet.getBoundingClientRect().top < 0) snippet.scrollIntoView({ block: 'start' });
      return;
    }
    if (button.hasAttribute('data-download')) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([content.textContent + '\n'], { type: 'text/plain;charset=utf-8' }));
      link.download = button.dataset.download;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      return;
    }
    if (!button.hasAttribute('data-copy')) return;
    const label = button.textContent;
    button.disabled = true;
    try {
      await navigator.clipboard.writeText(content.textContent);
      button.textContent = button.dataset.done;
      button.classList.add('copied');
    } catch {
      if (snippet.classList.contains('folded')) snippet.querySelector('.expand-code')?.click();
      const range = document.createRange();
      range.selectNodeContents(content);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      button.textContent = document.documentElement.lang.startsWith('ru') ? 'Код выделен' : 'Code selected';
    } finally {
      const timer = setTimeout(() => {
        button.disabled = false;
        button.textContent = label;
        button.classList.remove('copied');
        timers.delete(timer);
      }, 1700);
      timers.add(timer);
    }
  }
  root.addEventListener('click', act);
  return () => {
    for (const timer of timers) clearTimeout(timer);
    root.removeEventListener('click', act);
  };
}
