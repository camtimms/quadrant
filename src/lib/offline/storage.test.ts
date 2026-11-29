// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSnapshot, readSnapshot, SNAPSHOT_KEY } from "./snapshot";
import { clearSnapshot, loadSnapshotText, saveSnapshot } from "./storage";

const loadSnapshot = () => readSnapshot(loadSnapshotText());

// R105, R107 (design 29.8, task T63): keeping the copy on the phone.

const COPY = buildSnapshot(
  { userId: "u1", displayName: "Cam", pictureUrl: null },
  [],
  new Date("2026-11-29T04:42:00Z"),
);

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("offline copy storage", () => {
  it("saves a copy and reads it back", () => {
    saveSnapshot(COPY);
    expect(loadSnapshot()).toEqual(COPY);
  });

  // R107: signing out removes it.
  it("removes the copy", () => {
    saveSnapshot(COPY);
    clearSnapshot();
    expect(localStorage.getItem(SNAPSHOT_KEY)).toBeNull();
    expect(loadSnapshot()).toBeNull();
  });

  // Storage can be full, or blocked (private browsing): the app carries on
  // without an offline copy rather than breaking.
  it("carries on when the phone refuses to store anything", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(() => saveSnapshot(COPY)).not.toThrow();
    expect(loadSnapshot()).toBeNull();
  });
});
