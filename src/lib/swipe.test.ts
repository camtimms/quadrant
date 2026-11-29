// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { startsSwipeOn, swipeTarget } from "./swipe";

// R114, E96, E97 (design 29.10, task T65): swiping between My films,
// Friends' films and Search.

/** A quick, clearly sideways swipe from `pathname`; dx < 0 is leftwards. */
const swipe = (
  pathname: string,
  dx: number,
  overrides: { dy?: number; ms?: number; fingers?: number } = {},
) =>
  swipeTarget({
    pathname,
    dx,
    dy: overrides.dy ?? 5,
    ms: overrides.ms ?? 250,
    fingers: overrides.fingers ?? 1,
  });

describe("swipeTarget (R114)", () => {
  it("goes to the next page on a swipe left", () => {
    expect(swipe("/", -120)).toEqual({ href: "/friends", direction: "next" });
    expect(swipe("/friends", -120)).toEqual({
      href: "/search",
      direction: "next",
    });
  });

  it("goes to the previous page on a swipe right", () => {
    expect(swipe("/search", 120)).toEqual({
      href: "/friends",
      direction: "back",
    });
    expect(swipe("/friends", 120)).toEqual({ href: "/", direction: "back" });
  });

  // ⚑ No wrap-round.
  it("does nothing past either end", () => {
    expect(swipe("/", 120)).toBeNull();
    expect(swipe("/search", -120)).toBeNull();
  });

  // E96: only the header's three pages.
  it("does nothing on other pages", () => {
    for (const path of ["/film/949", "/members/x", "/welcome", "/about"]) {
      expect(swipe(path, -120)).toBeNull();
    }
  });

  // E97: a scroll stays a scroll.
  it("ignores a drag that is mostly up or down", () => {
    expect(swipe("/", -120, { dy: 80 })).toBeNull();
  });

  it("ignores a short or slow drag", () => {
    expect(swipe("/", -40)).toBeNull();
    expect(swipe("/", -120, { ms: 900 })).toBeNull();
  });

  it("ignores two-finger gestures (pinching, zooming)", () => {
    expect(swipe("/", -120, { fingers: 2 })).toBeNull();
  });
});

describe("startsSwipeOn: where a swipe may begin", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  const element = (html: string, selector: string) => {
    document.body.innerHTML = html;
    return document.querySelector(selector)!;
  };

  it("allows ordinary page content", () => {
    expect(startsSwipeOn(element("<main><p>Hi</p></main>", "p"))).toBe(true);
  });

  it("refuses anything marked no-swipe, such as the chart", () => {
    expect(
      startsSwipeOn(
        element("<div data-no-swipe><svg><circle /></svg></div>", "circle"),
      ),
    ).toBe(false);
  });

  it("refuses sliders and other inputs", () => {
    expect(startsSwipeOn(element('<input type="range" />', "input"))).toBe(
      false,
    );
    expect(startsSwipeOn(element("<textarea></textarea>", "textarea"))).toBe(
      false,
    );
  });

  it("refuses anything that scrolls sideways itself", () => {
    const row = element(
      '<div id="row" style="overflow-x: auto"><span>chip</span></div>',
      "#row",
    ) as HTMLElement;
    // jsdom does no layout, so say how wide it is and how much it holds.
    Object.defineProperty(row, "scrollWidth", { value: 600 });
    Object.defineProperty(row, "clientWidth", { value: 300 });
    expect(startsSwipeOn(row.querySelector("span")!)).toBe(false);
  });

  it("allows a sideways-scrolling box that has nothing to scroll", () => {
    const row = element(
      '<div id="row" style="overflow-x: auto"><span>chip</span></div>',
      "#row",
    ) as HTMLElement;
    Object.defineProperty(row, "scrollWidth", { value: 300 });
    Object.defineProperty(row, "clientWidth", { value: 300 });
    expect(startsSwipeOn(row.querySelector("span")!)).toBe(true);
  });
});
