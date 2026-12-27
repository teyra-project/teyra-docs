const tabs = [...document.querySelectorAll('[data-tab]')];

function selectTab(tab, focus = false) {
  const id = tab.dataset.tab;
  for (const item of tabs) {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
  }
  for (const panel of document.querySelectorAll('[role="tabpanel"]')) panel.hidden = panel.id !== `panel-${id}`;
  for (const detail of document.querySelectorAll('[data-description]')) detail.hidden = detail.dataset.description !== id;
  if (focus) tab.focus();
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next !== undefined) { event.preventDefault(); selectTab(tabs[next], true); }
  });
});

const languageLinks = [...document.querySelectorAll('[data-language]')];
function keepSection() {
  for (const link of languageLinks) {
    const target = new URL(link.href);
    target.hash = window.location.hash;
    link.href = target.href;
  }
}
keepSection();
window.addEventListener('hashchange', keepSection);

const pulsar = document.querySelector('[data-pulsar]');
function mountPulsar(element) {
  const canvas = element.querySelector('canvas');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)');
  let renderer = null;
  let mounted = true;
  let visible = false;
  let failed = false;
  let contextLost = false;
  let frame = 0;
  let previous = 0;
  let lastDraw = 0;
  let elapsed = 0;
  let pointerX = 0, pointerY = 0, currentX = 0, currentY = 0;
  const frameDuration = 1000 / 30;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
    lastDraw = 0;
    element.dataset.motion = 'still';
  }
  function draw() { renderer?.draw(elapsed, currentX, currentY); }
  function resize() {
    if (!renderer) return;
    const bounds = element.getBoundingClientRect();
    renderer.resize(bounds.width, bounds.height);
    draw();
  }
  function tick(now) {
    if (!mounted || !visible || motion.matches || document.hidden || contextLost) { stop(); return; }
    frame = requestAnimationFrame(tick);
    if (previous && now - previous < frameDuration) return;
    const delta = lastDraw ? Math.min(now - lastDraw, 100) / 1000 : 0;
    elapsed += delta;
    lastDraw = now;
    previous = now - ((now - previous) % frameDuration);
    const ease = 1 - Math.exp(-delta * 2.8);
    currentX += (pointerX - currentX) * ease;
    currentY += (pointerY - currentY) * ease;
    draw();
  }
  function sync() {
    if (!mounted || !visible || document.hidden || failed || contextLost) { stop(); return; }
    if (!renderer) {
      renderer = window.TeyraPulsar?.createPulsarRenderer(canvas) ?? null;
      if (!renderer) { failed = true; return; }
      resize();
      element.dataset.renderer = 'webgl';
    }
    if (motion.matches) { stop(); draw(); return; }
    if (!frame) {
      element.dataset.motion = 'playing';
      frame = requestAnimationFrame(tick);
    }
  }
  function pointer(event) {
    if (!finePointer.matches || motion.matches || !visible) return;
    const bounds = element.getBoundingClientRect();
    pointerX = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
    pointerY = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
  }
  function lost(event) {
    event.preventDefault();
    contextLost = true;
    stop();
    renderer?.dispose();
    renderer = null;
    element.dataset.renderer = 'fallback';
  }
  function restored() { contextLost = false; failed = false; sync(); }

  const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  const observer = new ResizeObserver(resize);
  intersection.observe(element);
  observer.observe(element);
  window.addEventListener('pointermove', pointer, { passive: true });
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  return () => {
    mounted = false;
    stop();
    intersection.disconnect();
    observer.disconnect();
    window.removeEventListener('pointermove', pointer);
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
    renderer?.dispose();
    renderer = null;
    element.dataset.renderer = 'fallback';
  };
}

if (pulsar) {
  let cleanup = mountPulsar(pulsar);
  window.addEventListener('pagehide', () => cleanup());
  window.addEventListener('pageshow', event => {
    if (event.persisted) cleanup = mountPulsar(pulsar);
  });
}

for (const button of document.querySelectorAll('[data-copy]')) {
  if (!navigator.clipboard) continue;
  button.hidden = false;
  const label = button.textContent;
  button.addEventListener('click', async () => {
    const command = button.closest('.install-command')?.querySelector('code');
    if (!command) return;
    try {
      await navigator.clipboard.writeText(command.textContent);
      button.textContent = button.dataset.copied;
      setTimeout(() => { button.textContent = label; }, 1400);
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(command);
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  });
}


const install = document.querySelector('[data-release-index]');
if (install) {
  fetch(install.dataset.releaseIndex, { cache: 'no-cache' })
    .then(async response => {
      if (!response.ok) throw new Error('Release channel is unavailable');
      const [format, version, ...archives] = (await response.text()).trimEnd().split(/\r?\n/);
      const match = /^version (v\d+\.\d+\.\d+-preview\.[1-9]\d*)$/.exec(version);
      if (format !== 'teyra-preview-v1' || !match || !archives.length) {
        throw new Error('Invalid preview manifest');
      }
      install.querySelector('[data-release-version]').textContent = 'Teyra ' + match[1];
    })
    .catch(() => {
      install.querySelector('[data-release-assets]').hidden = true;
      install.querySelector('[data-release-status]').hidden = false;
    });
}
