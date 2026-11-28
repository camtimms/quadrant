import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { getMovie, searchMovies } from "@/lib/tmdb/client";
import type { TmdbFilm, TmdbFilmDetails } from "@/lib/tmdb/schema";

/**
 * TMDB's answers, kept for a while so the same question is not asked twice
 * (R109, design 29.3, task T54).
 *
 * Why "use cache: remote" and not plain "use cache"? Plain "use cache"
 * keeps results in the server's memory. On Vercel each request may run on a
 * different short-lived copy of the server, so that memory is usually empty
 * and nothing is saved. "remote" keeps them in Vercel's Runtime Cache, which
 * every copy in a region shares. (The free plan includes 1M reads and 200K
 * writes a month; this app uses a tiny fraction.)
 *
 * Is sharing safe? These functions take only a film id or search words,
 * never anything about who is asking, and TMDB's answer is the same for
 * everyone. Nothing private can end up in the cache.
 *
 * A failure is thrown, not returned, and Next.js never keeps a thrown
 * failure, so a TMDB outage is not remembered.
 */

/**
 * Searches: answered from the cache for 30 minutes, then refreshed in the
 * background on the next request; never older than one hour (R109).
 * `stale` is how long a phone may reuse it without asking the server.
 * Seconds throughout.
 */
export const SEARCH_CACHE = {
  stale: 5 * 60,
  revalidate: 30 * 60,
  expire: 60 * 60,
};

export async function cachedSearchMovies(query: string): Promise<TmdbFilm[]> {
  "use cache: remote";
  cacheLife(SEARCH_CACHE);
  return searchMovies(query);
}

/**
 * One film's details: Next.js's built-in "days" profile (refreshed after a
 * day, kept at most a week). A film's title and poster rarely change, and
 * the stored copy of a rated film is refreshed separately (ensureTitle).
 * The tag lets one film be cleared by hand with revalidateTag if needed.
 */
export async function cachedGetMovie(
  tmdbId: number,
): Promise<TmdbFilmDetails | null> {
  "use cache: remote";
  cacheLife("days");
  cacheTag(`tmdb-movie-${tmdbId}`);
  return getMovie(tmdbId);
}
