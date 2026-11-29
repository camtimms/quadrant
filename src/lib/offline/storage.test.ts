// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POSTER_CACHE } from "./key";
import { buildSnapshot, readSnapshot, SNAPSHOT_KEY } from "./snapshot";
import {
  clearOfflineData,
  clearSnapshot,
  loadSnapshotText,
  saveSnapshot,
} from "./storage";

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

// R107, E91 (task T64): signing out also removes the posters the service
// worker kept (public/sw.js), which say which films were looked at.
describe("clearOfflineData (R107)", () => {
  it("removes the copy and the kept posters", async () => {
    const remove = vi.fn(async () => true);
    vi.stubGlobal("caches", { delete: remove });
    saveSnapshot(COPY);

    await clearOfflineData();

    expect(loadSnapshot()).toBeNull();
    expect(remove).toHaveBeenCalledWith(POSTER_CACHE);
    vi.unstubAllGlobals();
  });

  it("still removes the copy where the browser keeps no caches", async () => {
    vi.stubGlobal("caches", undefined);
    saveSnapshot(COPY);
    await expect(clearOfflineData()).resolves.toBeUndefined();
    expect(loadSnapshot()).toBeNull();
    vi.unstubAllGlobals();
  });

  // The worker names the poster store itself; the two names must match.
  it("uses the same poster store name as the service worker", () => {
    const worker = readFileSync("public/sw.js", "utf8");
    expect(worker).toContain(`const POSTER_CACHE = "${POSTER_CACHE}";`);
  });
});
