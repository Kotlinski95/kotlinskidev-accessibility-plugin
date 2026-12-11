import { createOverlay } from './overlay';

const FILTER_VAR = '--ka11y-filter';
const FILTER_ORDER = ['highContrast', 'monochrome', 'saturation'] as const;

const parts = new Map<string, string>();
let overlay: HTMLElement | null = null;

const clearAll = (): void => {
  overlay?.remove();
  overlay = null;
  const root = document.documentElement;
  root.style.removeProperty(FILTER_VAR);
  if (root.getAttribute('style') === '') root.removeAttribute('style');
};

const composeFilter = (): string =>
  FILTER_ORDER.map((key) => parts.get(key))
    .filter((value): value is string => value !== undefined)
    .join(' ');

const refresh = (): void => {
  if (parts.size === 0 || !document.body) {
    clearAll();
    return;
  }
  document.documentElement.style.setProperty(FILTER_VAR, composeFilter());
  if (!overlay?.isConnected) overlay = createOverlay('ka11y-overlay ka11y-overlay--filter');
};

export const setFilterPart = (key: string, value: string): void => {
  parts.set(key, value);
  refresh();
};

export const clearFilterPart = (key: string): void => {
  parts.delete(key);
  refresh();
};
