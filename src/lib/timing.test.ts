import { afterEach, describe, expect, it, vi } from "vitest";
import { formatTiming, timed } from "@/lib/timing";

// NFR27 (T52): before any speed work, measure where a page's time goes.
describe("timed", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns what the measured call returns", async () => {
    vi.stubEnv("QUADRANT_TIMING", "1");
    const log = vi.fn();
    await expect(timed("film.titles", async () => 42, log)).resolves.toBe(42);
  });

  it("logs one line with the label and whole milliseconds when switched on", async () => {
    vi.stubEnv("QUADRANT_TIMING", "1");
    const log = vi.fn();
    await timed("member.claims", async () => "ok", log);
    expect(log).toHaveBeenCalledOnce();
    expect(log.mock.calls[0][0]).toMatch(/^\[timing\] member\.claims \d+ms$/);
  });

  it("works with a database query, which is 'then-able' but not a Promise", async () => {
    vi.stubEnv("QUADRANT_TIMING", "1");
    const log = vi.fn();
    // Like Supabase's query builder: it has a then() but is not a Promise.
    const query: PromiseLike<string> = {
      then: (onDone, onFail) => Promise.resolve("rows").then(onDone, onFail),
    };
    await expect(timed("ratings", () => query, log)).resolves.toBe("rows");
    expect(log).toHaveBeenCalledOnce();
  });

  it("still logs when the call fails, and passes the failure on", async () => {
    vi.stubEnv("QUADRANT_TIMING", "1");
    const log = vi.fn();
    await expect(
      timed(
        "tmdb",
        async () => {
          throw new Error("down");
        },
        log,
      ),
    ).rejects.toThrow("down");
    expect(log).toHaveBeenCalledOnce();
  });

  it("logs nothing unless switched on", async () => {
    vi.stubEnv("QUADRANT_TIMING", "");
    const log = vi.fn();
    await timed("member.claims", async () => "ok", log);
    expect(log).not.toHaveBeenCalled();
  });
});

describe("formatTiming", () => {
  it("rounds to whole milliseconds", () => {
    expect(formatTiming("film.ratings", 57.6)).toBe(
      "[timing] film.ratings 58ms",
    );
  });
});
