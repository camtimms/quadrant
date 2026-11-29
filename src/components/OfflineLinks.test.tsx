// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OfflineLinks } from "./OfflineLinks";

// R105 (design 29.8, task T63): offline, a tap on an in-app link loads the
// whole page, so the service worker can answer with the offline page.

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A link that, like Next.js's <Link>, handles the tap itself. */
function setUp() {
  const go = vi.fn();
  const linkHandled = vi.fn();
  render(
    <>
      <OfflineLinks go={go} />
      {/* A plain <a> on purpose: it stands in for <Link>, whose own tap
          handling is exactly what the listener must get in front of. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/film/949" onClick={(e) => (e.preventDefault(), linkHandled())}>
        Heat
      </a>
    </>,
  );
  return { go, linkHandled };
}

describe("OfflineLinks", () => {
  it("loads the whole page when the phone is offline", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const { go, linkHandled } = setUp();
    fireEvent.click(screen.getByRole("link", { name: "Heat" }));
    expect(go).toHaveBeenCalledWith(`${location.origin}/film/949`);
    expect(linkHandled).not.toHaveBeenCalled();
  });

  it("leaves the tap to the link when online", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    const { go, linkHandled } = setUp();
    fireEvent.click(screen.getByRole("link", { name: "Heat" }));
    expect(go).not.toHaveBeenCalled();
    expect(linkHandled).toHaveBeenCalled();
  });
});
