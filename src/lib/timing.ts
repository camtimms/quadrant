/**
 * Measuring where a page's time goes (NFR27, design 29.3, task T52).
 *
 *   const { data } = await timed("film.ratings", () =>
 *     supabase.from("ratings").select("...").eq("tmdb_id", id),
 *   );
 *
 * When the environment variable QUADRANT_TIMING is "1", each measured call
 * writes one line to the server log, such as "[timing] film.ratings 58ms".
 * Vercel's logs group lines by request, so a page's lines read as a list of
 * what it waited on. Switched off (the default), it only runs the call.
 *
 * Why not a Server-Timing header, which browsers' developer tools can show?
 * Server Components cannot set response headers, and most of the waiting
 * happens inside them.
 */

/**
 * Run `call`, and log how long it took when timing is switched on.
 *
 * `call` returns a PromiseLike rather than a Promise because Supabase's
 * query builder is "then-able": it runs when awaited but is not a real
 * Promise.
 */
export async function timed<T>(
  label: string,
  call: () => PromiseLike<T>,
  log: (line: string) => void = console.log,
): Promise<T> {
  if (process.env.QUADRANT_TIMING !== "1") return call();
  // performance.now() is a precise clock that only counts forwards, unlike
  // Date.now(), which can jump if the server's clock is adjusted.
  const start = performance.now();
  try {
    return await call();
  } finally {
    // finally: a failed call is still worth timing (a slow timeout, say).
    log(formatTiming(label, performance.now() - start));
  }
}

/** One log line: "[timing] <label> <whole milliseconds>ms". */
export function formatTiming(label: string, milliseconds: number): string {
  return `[timing] ${label} ${Math.round(milliseconds)}ms`;
}
