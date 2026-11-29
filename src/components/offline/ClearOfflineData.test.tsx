// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SNAPSHOT_KEY } from "@/lib/offline/key";
import { ClearOfflineData } from "./ClearOfflineData";

// R107 (task T64): the sign-in page clears anything left on the phone, in
// case signing out did not get to finish (the page was gone first).

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("ClearOfflineData", () => {
  it("removes the copy and the kept posters when shown", async () => {
    const remove = vi.fn(async () => true);
    vi.stubGlobal("caches", { delete: remove });
    localStorage.setItem(SNAPSHOT_KEY, "{}");

    await act(async () => {
      render(<ClearOfflineData />);
    });

    expect(localStorage.getItem(SNAPSHOT_KEY)).toBeNull();
    expect(remove).toHaveBeenCalledWith("quadrant-posters");
  });
});
