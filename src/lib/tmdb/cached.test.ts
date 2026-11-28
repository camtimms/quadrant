import { beforeEach, describe, expect, it, vi } from "vitest";

// T54 (R109, design 29.3): TMDB's answers are kept in Vercel's shared cache.
// What matters here is HOW LONG each kind is kept, and that the cached
// versions answer exactly as the plain ones do. The cache itself is Next.js's
// job; outside a real server cacheLife() and cacheTag() do nothing useful,
// so they are replaced with recorders.

const mocks = vi.hoisted(() => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  searchMovies: vi.fn(),
  getMovie: vi.fn(),
}));
vi.mock("next/cache", () => ({
  cacheLife: mocks.cacheLife,
  cacheTag: mocks.cacheTag,
}));
vi.mock("@/lib/tmdb/client", () => ({
  searchMovies: mocks.searchMovies,
  getMovie: mocks.getMovie,
}));

import { cachedGetMovie, cachedSearchMovies, SEARCH_CACHE } from "./cached";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("cachedSearchMovies", () => {
  it("answers as a plain search does", async () => {
    mocks.searchMovies.mockResolvedValue([{ tmdbId: 10999 }]);
    await expect(cachedSearchMovies("commando")).resolves.toEqual([
      { tmdbId: 10999 },
    ]);
    expect(mocks.searchMovies).toHaveBeenCalledWith("commando");
  });

  // R109: the same search may be reused for up to one hour, no longer.
  it("is kept for at most an hour", async () => {
    mocks.searchMovies.mockResolvedValue([]);
    await cachedSearchMovies("commando");
    expect(mocks.cacheLife).toHaveBeenCalledWith(SEARCH_CACHE);
    expect(SEARCH_CACHE.expire).toBeLessThanOrEqual(60 * 60);
    // Next.js refuses a profile whose expiry is not after its revalidation.
    expect(SEARCH_CACHE.expire).toBeGreaterThan(SEARCH_CACHE.revalidate);
  });

  it("passes a failure on, so it is not kept", async () => {
    mocks.searchMovies.mockRejectedValue(new Error("TMDB down"));
    await expect(cachedSearchMovies("commando")).rejects.toThrow("TMDB down");
  });
});

describe("cachedGetMovie", () => {
  it("answers as a plain lookup does, null included", async () => {
    mocks.getMovie.mockResolvedValue(null);
    await expect(cachedGetMovie(999999999)).resolves.toBeNull();
    expect(mocks.getMovie).toHaveBeenCalledWith(999999999);
  });

  it("is kept for days, tagged with the film so it can be cleared", async () => {
    mocks.getMovie.mockResolvedValue({ tmdbId: 10999 });
    await cachedGetMovie(10999);
    expect(mocks.cacheLife).toHaveBeenCalledWith("days");
    expect(mocks.cacheTag).toHaveBeenCalledWith("tmdb-movie-10999");
  });
});
