import { describe, expect, it } from "vitest";
import { shouldLoadFully } from "./links";

// R105 (design 29.8, task T63): moving around while offline. An in-app
// link normally fetches only the next page's data, which fails with no
// connection; a full page load instead reaches the service worker, which
// answers with the offline page.

const ORIGIN = "https://quadrant-db.vercel.app";
const tap = (overrides: Partial<Parameters<typeof shouldLoadFully>[0]> = {}) =>
  shouldLoadFully({
    online: false,
    href: `${ORIGIN}/film/949`,
    origin: ORIGIN,
    target: "",
    button: 0,
    modified: false,
    download: false,
    ...overrides,
  });

describe("shouldLoadFully", () => {
  it("loads a page of this site fully when offline", () => {
    expect(tap()).toBe(true);
  });

  it("leaves every tap alone when online", () => {
    expect(tap({ online: true })).toBe(false);
  });

  it("leaves links to other sites alone", () => {
    expect(tap({ href: "https://www.themoviedb.org/movie/949" })).toBe(false);
  });

  it("leaves new-tab, modified and non-left clicks alone", () => {
    expect(tap({ target: "_blank" })).toBe(false);
    expect(tap({ modified: true })).toBe(false);
    expect(tap({ button: 1 })).toBe(false);
  });

  it("leaves downloads alone", () => {
    expect(tap({ download: true })).toBe(false);
  });

  // A link to a part of the same page just scrolls; nothing to load.
  it("leaves a jump within the same page alone", () => {
    expect(tap({ href: `${ORIGIN}/#films`, currentHref: `${ORIGIN}/` })).toBe(
      false,
    );
  });
});
