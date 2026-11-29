// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// R107, E91 (design 29.8, task T63): signing out removes the offline copy
// from the phone, so the next person to use it never sees it.

const signOut = vi.hoisted(() => vi.fn());
vi.mock("@/app/(app)/actions/auth", () => ({ signOut }));

import { SNAPSHOT_KEY } from "@/lib/offline/snapshot";
import { SignOutForm } from "./SignOutForm";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("SignOutForm (R107)", () => {
  it("removes the offline copy and signs out", async () => {
    localStorage.setItem(SNAPSHOT_KEY, "{}");
    render(<SignOutForm />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    });

    expect(localStorage.getItem(SNAPSHOT_KEY)).toBeNull();
    expect(signOut).toHaveBeenCalled();
  });

  // T64: and the posters the phone kept.
  it("also removes the kept posters", async () => {
    const remove = vi.fn(async () => true);
    vi.stubGlobal("caches", { delete: remove });
    render(<SignOutForm />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    });

    expect(remove).toHaveBeenCalledWith("quadrant-posters");
    vi.unstubAllGlobals();
  });
});
