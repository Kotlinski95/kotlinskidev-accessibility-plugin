import { focusWithoutScroll, prefersReducedMotion } from './focus-target';
import { HOST_ID } from './overlay';

export type LandmarkKind = 'header' | 'main' | 'footer';

export interface Landmark {
  kind: LandmarkKind;
  element: HTMLElement;
  label: string;
}

const LANDMARK_SELECTORS: Readonly<Record<LandmarkKind, string>> = {
  header: 'header, [role="banner"]',
  main: 'main, [role="main"]',
  footer: 'footer, [role="contentinfo"]',
};

const SECTIONING_CONTENT = 'main, [role="main"], article, aside, section, [role="region"], [role="dialog"]';
const FLOATING_POSITIONS: ReadonlySet<string> = new Set(['fixed', 'sticky']);

const isRendered = (element: HTMLElement): boolean =>
  typeof element.checkVisibility === 'function' ? element.checkVisibility() : true;

const isPageLevel = (kind: LandmarkKind, element: HTMLElement): boolean =>
  kind === 'main' || !element.parentElement?.closest(SECTIONING_CONTENT);

const isListed = (kind: LandmarkKind, element: HTMLElement): boolean =>
  element.closest(`[hidden], [inert], #${HOST_ID}`) === null &&
  isPageLevel(kind, element) &&
  isRendered(element);

export const findLandmarks = (root: ParentNode = document): Landmark[] => {
  const seen = new Set<HTMLElement>();
  const landmarks: Landmark[] = [];
  (Object.keys(LANDMARK_SELECTORS) as LandmarkKind[]).forEach((kind) => {
    root.querySelectorAll<HTMLElement>(LANDMARK_SELECTORS[kind]).forEach((element) => {
      if (seen.has(element) || !isListed(kind, element)) return;
      seen.add(element);
      landmarks.push({ kind, element, label: element.getAttribute('aria-label') ?? '' });
    });
  });
  return landmarks;
};

const isFloating = (element: HTMLElement): boolean => {
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (FLOATING_POSITIONS.has(window.getComputedStyle(node).position)) return true;
  }
  return false;
};

export const floatingHeaderOffset = (root: ParentNode = document): number => {
  const header = findLandmarks(root).find((landmark) => landmark.kind === 'header');
  if (!header || !isFloating(header.element)) return 0;
  return Math.max(0, header.element.getBoundingClientRect().bottom);
};

export const landmarkScrollTop = (landmark: Landmark): number => {
  if (landmark.kind === 'header') return 0;
  const top =
    landmark.element.getBoundingClientRect().top +
    window.scrollY -
    floatingHeaderOffset(landmark.element.ownerDocument);
  return Math.max(0, Math.round(top));
};

export const focusLandmark = (landmark: Landmark): void => {
  const top = landmarkScrollTop(landmark);
  focusWithoutScroll(landmark.element);
  window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
};
