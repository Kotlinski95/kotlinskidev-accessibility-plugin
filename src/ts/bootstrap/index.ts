import type { KA11yCommand, RuntimeHandoff, SavedState, StorageConfig } from '../shared/types';

interface BootstrapConfig {
  storage?: StorageConfig;
  css?: string | null;
  hk?: string;
  t?: string;
  pre?: string[];
}

const PRE_PAINT = ['biggerText', 'lineHeight', 'cognitiveReading', 'dyslexicFont'];
const PENDING_LIMIT_MS = 2500;

const config = window.kotlinskidevA11y as unknown as BootstrapConfig | undefined;
const storage = config?.storage;
const recovery = new URLSearchParams(location.search).get('ka11y');
const root = document.documentElement;
const runtime: RuntimeHandoff = (window.kotlinskidevA11yRuntime = window.kotlinskidevA11yRuntime || { s: [], c: [] });
const SELECTOR = '[data-ka11y]:not(html),a[href^="#ka11y/"],a[href="#kotlinskidev-a11y"],.ka11y-open,#ka11y-root';
runtime.q = SELECTOR;
const unsafe = /url|set\(|expr|[;{}]|[^]{201}/i;
const nonce = document.currentScript?.nonce || '';

if (recovery === 'off') {
  window.kotlinskidevA11yOff = true;
  root.dataset.ka11yHidden = '';
} else if (storage) {
  try {
    const key = storage.key;
    const hiddenKey = config?.hk || `${key}-hidden`;
    if (sessionStorage.getItem(hiddenKey) === '1' || +(localStorage.getItem(hiddenKey) as string) > Date.now()) root.dataset.ka11yHidden = '';
    if (recovery === 'reset') {
      document.cookie = `${key}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
      localStorage.removeItem(key);
      sessionStorage.removeItem(hiddenKey);
    } else if (storage.mode !== 'none') {
      const cookie = document.cookie.split('; ').find((part) => part.startsWith(`${key}=`));
      const raw = storage.mode === 'cookie' ? cookie && decodeURIComponent(cookie.slice(key.length + 1)) : localStorage.getItem(key);
      const state: SavedState | null = raw ? JSON.parse(raw) : null;
      if (state && state.exp >= Date.now()) {
        state.classes.forEach((name) => name.startsWith('ka11y-') && root.classList.add(name));
        Object.entries(state.vars).forEach(([name, value]) => name.startsWith('--ka11y-') && !unsafe.test(value) && root.style.setProperty(name, value));
        const levels = state.levels || {};
        runtime.s = Object.keys(levels).filter((name) => levels[name]);
      }
    }
    if (runtime.s.some((name) => PRE_PAINT.includes(name))) {
      root.dataset.ka11yPending = '';
      const head =
        '<style id="ka11y-pending">html[data-ka11y-pending] body{visibility:hidden!important}</style>' +
        (config?.pre || []).map((url) => `<link rel="preload" as="script" fetchpriority="high" nonce="${nonce}" href="${url}">`).join('');
      if (document.readyState === 'loading') document.write(head);
      else document.head.insertAdjacentHTML('beforeend', head);
      setTimeout(() => delete root.dataset.ka11yPending, PENDING_LIMIT_MS);
    }
    if (runtime.s.length > 0 && config?.css) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.id = 'kotlinskidev-a11y-frontend-css';
      link.href = config.css;
      if (document.readyState === 'loading') document.write(link.outerHTML);
      else document.head.append(link);
    }
  } catch {
    root.dataset.ka11y = 'error';
  }
  const push = (command: KA11yCommand): void => void (window.kotlinskidevA11yQueue = window.kotlinskidevA11yQueue || []).push(command);
  const closest = (origin: Element): Element | null => {
    try {
      return origin.closest(config?.t ? `${SELECTOR},${config.t}` : SELECTOR);
    } catch {
      return origin.closest(SELECTOR);
    }
  };
  if (recovery && recovery !== 'reset') push({ action: recovery, source: 'url' });
  runtime.e = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? closest(event.target) : null;
    if (!target) return;
    if (target.id === 'ka11y-root') {
      if (Array.isArray(window.kotlinskidevA11yQueue) || !window.kotlinskidevA11yQueue) push({ action: 'open', source: 'early' });
      return;
    }
    if (target.matches('a,[data-ka11y]')) event.preventDefault();
    push({ action: 'trigger', source: 'trigger', opener: target as HTMLElement });
  };
  document.addEventListener('click', runtime.e, true);
}
