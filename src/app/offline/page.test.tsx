// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isPublicPath } from "@/lib/auth/paths";
import OfflinePage from "./page";

afterEach(cleanup);

// T62 (R104, E89): what the service worker shows instead of the browser's
// "no internet" screen. T63 adds the member's own films to it.
describe("Offline page", () => {
  it("says the member is offline", () => {
    render(<OfflinePage />);
    expect(
      screen.getByRole("heading", { level: 1, name: "You're offline" }),
    ).toBeTruthy();
  });

  it("offers to try again, which reloads the page that was asked for", () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    render(<OfflinePage />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reload).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });

  // It is saved on the phone ahead of time, before anyone is signed in.
  it("can be seen without signing in", () => {
    expect(isPublicPath("/offline")).toBe(true);
  });
});
