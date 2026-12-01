import { findLandmarks, focusLandmark } from '../../../../src/ts/frontend/features/color-orientation';
import type { Landmark } from '../../../../src/ts/frontend/features/color-orientation';
import { releaseTemporaryFocusTargets } from '../../../../src/ts/frontend/features/color-orientation/focus-target';
import {
  floatingHeaderOffset,
  landmarkScrollTop,
} from '../../../../src/ts/frontend/features/color-orientation/landmarks';
import { resetDocument } from './helpers';

const rect = (top: number, bottom: number): DOMRect =>
  ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;

const landmarkOf = (kind: Landmark['kind']): Landmark => {
  const landmark = findLandmarks().find((item) => item.kind === kind);
  if (!landmark) throw new Error(`missing ${kind}`);
  return landmark;
};

const stubRect = (id: string, top: number, bottom: number): void => {
  jest.spyOn(document.getElementById(id) as HTMLElement, 'getBoundingClientRect').mockReturnValue(rect(top, bottom));
};

describe('landmarks', () => {
  let scrollTo: jest.SpyInstance;

  beforeEach(() => {
    resetDocument();
    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  afterEach(() => {
    releaseTemporaryFocusTargets();
    jest.restoreAllMocks();
  });

  it('finds page-level header, main and footer landmarks once each', () => {
    document.body.innerHTML = `
      <header id="h" aria-label="Site"></header>
      <div id="h2" role="banner"></div>
      <main id="m"><article><header id="article-header"></header><footer id="article-footer"></footer></article></main>
      <div id="m2" role="main"></div>
      <footer id="f"></footer>
      <div id="f2" role="contentinfo"></div>
      <header id="hidden" hidden></header>
      <div id="ka11y-root"><footer id="inside"></footer></div>`;
    const found = findLandmarks();
    expect(found.map((landmark) => `${landmark.kind}:${landmark.element.id}`)).toEqual([
      'header:h',
      'header:h2',
      'main:m',
      'main:m2',
      'footer:f',
      'footer:f2',
    ]);
    expect(found.find((landmark) => landmark.element.id === 'h')?.label).toBe('Site');
  });

  it('skips landmarks the browser reports as not rendered', () => {
    document.body.innerHTML = '<header id="h"></header><footer id="f"></footer>';
    Object.defineProperty(document.getElementById('h') as HTMLElement, 'checkVisibility', { value: () => false });
    expect(findLandmarks().map((landmark) => landmark.element.id)).toEqual(['f']);
  });

  it('returns nothing when no landmark exists', () => {
    document.body.innerHTML = '<div></div>';
    expect(findLandmarks()).toEqual([]);
  });

  it('focuses a landmark with a temporary tabindex', () => {
    document.body.innerHTML = '<main id="m"></main>';
    focusLandmark(landmarkOf('main'));
    expect(document.activeElement?.id).toBe('m');
    expect(document.getElementById('m')?.getAttribute('tabindex')).toBe('-1');
    releaseTemporaryFocusTargets();
    expect(document.getElementById('m')?.hasAttribute('tabindex')).toBe(false);
  });

  it('scrolls to the very top for the header', () => {
    document.body.innerHTML = '<header id="h"></header><main id="m"></main>';
    expect(landmarkScrollTop(landmarkOf('header'))).toBe(0);
    focusLandmark(landmarkOf('header'));
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
  });

  it('scrolls the start of main to the top of the viewport when the header is static', () => {
    document.body.innerHTML = '<header id="h"></header><main id="m"></main>';
    stubRect('m', 900, 3000);
    expect(floatingHeaderOffset()).toBe(0);
    expect(landmarkScrollTop(landmarkOf('main'))).toBe(900);
  });

  it('keeps main and footer below a floating header', () => {
    document.body.innerHTML =
      '<div style="position: fixed"><header id="h"></header></div><main id="m"></main><footer id="f"></footer>';
    stubRect('h', 0, 80);
    stubRect('m', 600, 2600);
    stubRect('f', 2600, 3000);
    expect(floatingHeaderOffset()).toBe(80);
    expect(landmarkScrollTop(landmarkOf('main'))).toBe(520);
    expect(landmarkScrollTop(landmarkOf('footer'))).toBe(2520);
  });
});
