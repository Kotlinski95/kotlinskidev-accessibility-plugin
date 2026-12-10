import { createStore } from '../../../../src/ts/frontend/store';
import { createApplier, registerFeature, unregisterFeature } from '../../../../src/ts/frontend/apply';
import {
  bindContrastExclusivity,
  colorOrientationFeatures,
} from '../../../../src/ts/frontend/features/color-orientation';
import { highContrast } from '../../../../src/ts/frontend/features/color-orientation/high-contrast';
import { monochrome } from '../../../../src/ts/frontend/features/color-orientation/monochrome';
import { saturation } from '../../../../src/ts/frontend/features/color-orientation/saturation';
import { resetDocument } from './helpers';

const buildPage = (): void => {
  document.body.innerHTML =
    '<header id="h"></header><main id="m" style="color: red;"></main><div id="ka11y-root"></div><script id="s"></script>';
};

describe('filters', () => {
  beforeEach(() => {
    resetDocument();
    buildPage();
  });

  afterEach(() => {
    highContrast.off();
    monochrome.off();
    saturation.off();
  });

  it('filters through one backdrop overlay and never touches page elements, html or body', () => {
    highContrast.on(true);
    expect(document.querySelectorAll('.ka11y-overlay--filter')).toHaveLength(1);
    const overlay = document.querySelector('.ka11y-overlay--filter');
    expect(overlay?.hasAttribute('data-ka11y-overlay')).toBe(true);
    expect(overlay?.getAttribute('aria-hidden')).toBe('true');
    ['h', 'm', 'ka11y-root', 's'].forEach((id) => {
      expect(document.getElementById(id)?.style.filter).toBe('');
    });
    expect(document.body.style.filter).toBe('');
    expect(document.documentElement.style.filter).toBe('');
    expect(document.documentElement.style.getPropertyValue('--ka11y-filter')).toBe('contrast(1.5)');
  });

  it('reuses the overlay across filters and removes it with the last one', () => {
    const before = document.documentElement.outerHTML;
    highContrast.on(true);
    monochrome.on(true);
    expect(document.querySelectorAll('.ka11y-overlay--filter')).toHaveLength(1);
    highContrast.off();
    expect(document.querySelectorAll('.ka11y-overlay--filter')).toHaveLength(1);
    monochrome.off();
    expect(document.querySelectorAll('.ka11y-overlay--filter')).toHaveLength(0);
    expect(document.documentElement.outerHTML).toBe(before);
  });

  it('recreates the overlay when the page removes it', () => {
    highContrast.on(true);
    document.querySelector('.ka11y-overlay--filter')?.remove();
    monochrome.on(true);
    expect(document.querySelectorAll('.ka11y-overlay--filter')).toHaveLength(1);
  });

  it('combines all filters into one custom property in fixed order', () => {
    saturation.on(2);
    monochrome.on(true);
    highContrast.on(true);
    expect(document.documentElement.style.getPropertyValue('--ka11y-filter')).toBe(
      'contrast(1.5) grayscale(1) saturate(2)'
    );
    monochrome.off();
    expect(document.documentElement.style.getPropertyValue('--ka11y-filter')).toBe('contrast(1.5) saturate(2)');
  });

  it('maps saturation levels', () => {
    saturation.on(1);
    expect(document.documentElement.style.getPropertyValue('--ka11y-filter')).toBe('saturate(0.5)');
    saturation.on(2);
    expect(document.documentElement.style.getPropertyValue('--ka11y-filter')).toBe('saturate(2)');
  });

  it('leaves an existing inline filter on a page element untouched', () => {
    const main = document.getElementById('m') as HTMLElement;
    main.style.setProperty('filter', 'blur(1px)');
    const before = main.outerHTML;
    monochrome.on(true);
    expect(main.outerHTML).toBe(before);
    monochrome.off();
    expect(main.outerHTML).toBe(before);
  });
});

describe('contrast exclusivity', () => {
  const keys = colorOrientationFeatures.map((module) => module.key);

  beforeEach(() => {
    resetDocument();
    keys.forEach(unregisterFeature);
  });

  it('exposes every expected feature key', () => {
    expect(keys).toEqual([
      'darkContrast',
      'lightContrast',
      'highContrast',
      'monochrome',
      'saturation',
      'readingLine',
      'readingMask',
      'readPage',
      'keyboardNavigation',
      'hideImages',
      'muteSounds',
      'highlightTitles',
      'highlightAll',
      'stopAnimations',
      'skipToContent',
    ]);
  });

  it('turns the other contrast modes off through the store', () => {
    const store = createStore();
    bindContrastExclusivity(store);
    store.setLevel('darkContrast', true);
    store.setLevel('lightContrast', true);
    expect(store.getState().levels).toEqual({ lightContrast: true });
    store.setLevel('highContrast', true);
    expect(store.getState().levels).toEqual({ highContrast: true });
    expect([...store.getState().classes]).toEqual(['ka11y-high-contrast']);
  });

  it('keeps unrelated features and resolves simultaneous activation to the last one', () => {
    const store = createStore();
    bindContrastExclusivity(store);
    store.setLevel('monochrome', true);
    store.set({ levels: { darkContrast: true, highContrast: true, monochrome: true } });
    expect(store.getState().levels).toEqual({ highContrast: true, monochrome: true });
  });

  it('drives the DOM through the applier', () => {
    colorOrientationFeatures.forEach(registerFeature);
    const store = createStore();
    bindContrastExclusivity(store);
    const applier = createApplier(store);
    store.setLevel('darkContrast', true);
    expect(document.documentElement.classList.contains('ka11y-dark-contrast')).toBe(true);
    store.setLevel('lightContrast', true);
    expect(document.documentElement.classList.contains('ka11y-dark-contrast')).toBe(false);
    expect(document.documentElement.classList.contains('ka11y-light-contrast')).toBe(true);
    applier.destroy();
    expect(document.documentElement.hasAttribute('class')).toBe(false);
  });

  it('stops enforcing after unbind', () => {
    const store = createStore();
    const unbind = bindContrastExclusivity(store);
    unbind();
    store.setLevel('darkContrast', true);
    store.setLevel('lightContrast', true);
    expect(Object.keys(store.getState().levels).sort()).toEqual(['darkContrast', 'lightContrast']);
  });
});
