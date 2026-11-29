// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// R114 (design 29.10, task T65): the swipe listener in the app layout.

const router = vi.hoisted(() => ({ push: vi.fn(), pathname: "/" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: router.push }),
  usePathname: () => router.pathname,
}));

import { SwipeNav } from "./SwipeNav";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  router.push.mockReset();
});

/** A one-finger swipe across `element`, from x=300 to x=300+dx. */
function swipeAcross(element: Element, dx: number) {
  fireEvent.touchStart(element, {
    touches: [{ clientX: 300, clientY: 200 }],
  });
  fireEvent.touchEnd(element, {
    touches: [],
    changedTouches: [{ clientX: 300 + dx, clientY: 205 }],
  });
}

function page() {
  render(
    <>
      <SwipeNav />
      <main>
        <p>My films</p>
        <div data-no-swipe>
          <p>chart</p>
        </div>
      </main>
    </>,
  );
}

describe("SwipeNav (R114)", () => {
  it("moves to the next page on a swipe left, sliding", () => {
    router.pathname = "/";
    page();
    swipeAcross(screen.getByText("My films"), -150);
    expect(router.push).toHaveBeenCalledWith("/friends", {
      transitionTypes: ["swipe-next"],
    });
  });

  it("does nothing when the swipe starts on the chart", () => {
    router.pathname = "/";
    page();
    swipeAcross(screen.getByText("chart"), -150);
    expect(router.push).not.toHaveBeenCalled();
  });

  // R105: offline, a full page load, so the offline page can answer.
  it("loads the page in full when offline", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const go = vi.fn();
    router.pathname = "/friends";
    render(
      <>
        <SwipeNav go={go} />
        <p>Friends</p>
      </>,
    );
    swipeAcross(screen.getByText("Friends"), 150);
    expect(go).toHaveBeenCalledWith("/");
    expect(router.push).not.toHaveBeenCalled();
  });
});
