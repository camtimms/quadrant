/**
 * Swiping between My films, Friends' films and Search (R114, E96, E97,
 * design 29.10, task T65). The rules, kept apart from the listener
 * (src/components/SwipeNav.tsx) so they can be tested on their own.
 */

/** The header's three pages, in the header's order. */
const PAGES = ["/", "/friends", "/search"] as const;

/** How far sideways a finger must travel to count as a swipe. */
const MIN_DISTANCE_PX = 60;
/** How many times further sideways than up or down (E97). */
const SIDEWAYS_RATIO = 2;
/** Slower than this is a drag, not a swipe. */
const MAX_DURATION_MS = 600;

export type SwipeTarget = { href: string; direction: "next" | "back" };

/**
 * Where a finished touch should go, or null if it was not a swipe.
 * dx and dy are how far the finger moved (dx < 0 is leftwards).
 */
export function swipeTarget(touch: {
  pathname: string;
  dx: number;
  dy: number;
  ms: number;
  fingers: number;
}): SwipeTarget | null {
  const index = PAGES.indexOf(touch.pathname as (typeof PAGES)[number]);
  // E96: only from the header's three pages.
  if (index === -1) return null;
  if (touch.fingers !== 1) return null;
  if (touch.ms > MAX_DURATION_MS) return null;
  if (Math.abs(touch.dx) < MIN_DISTANCE_PX) return null;
  // E97: mostly up or down is a scroll, and stays one.
  if (Math.abs(touch.dx) < SIDEWAYS_RATIO * Math.abs(touch.dy)) return null;

  // A swipe LEFT pulls the next page in from the right, like turning a page.
  const next = touch.dx < 0;
  const target = PAGES[index + (next ? 1 : -1)];
  // ⚑ Nothing past either end: no wrapping round.
  if (target === undefined) return null;
  return { href: target, direction: next ? "next" : "back" };
}

/**
 * May a swipe start on this element? Not on anything that uses sideways
 * drags itself: the chart and the picture cropper (marked data-no-swipe),
 * sliders and other inputs, or anything that scrolls sideways (a row of
 * chips wider than the screen).
 */
export function startsSwipeOn(start: Element): boolean {
  for (let el: Element | null = start; el; el = el.parentElement) {
    if (el.hasAttribute("data-no-swipe")) return false;
    if (el.matches("input, textarea, select, [contenteditable='true']")) {
      return false;
    }
    if (el instanceof HTMLElement && scrollsSideways(el)) return false;
  }
  return true;
}

/** Set to scroll sideways, and holding more than fits. */
function scrollsSideways(el: HTMLElement): boolean {
  const overflow = getComputedStyle(el).overflowX;
  return (
    (overflow === "auto" || overflow === "scroll") &&
    el.scrollWidth > el.clientWidth
  );
}
