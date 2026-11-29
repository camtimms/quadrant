import { z } from "zod";
import { SNAPSHOT_KEY } from "@/lib/offline/key";
import type { Point } from "@/lib/quadrant";

// The copy is checked in the browser, on the offline page. Zod normally
// tests once whether the page may turn text into code ("eval"), to check
// faster; the site's security policy reports even that test (T56). The
// copy is small, so the plain way is quick enough. (T63)
z.config({ jitless: true });

/**
 * The offline copy of a member's own films (R105, design 29.8, task T63).
 *
 * While online, My films saves this on the member's phone (localStorage,
 * under SNAPSHOT_KEY). With no connection, the offline page (/offline)
 * reads it back and draws My films and the member's own film pages from it.
 * Only the member's OWN information is kept: never friends' ratings.
 * Signing out removes it (R107).
 *
 * Pure functions, no React and no browser, tested in snapshot.test.ts.
 */

export { SNAPSHOT_KEY };
/**
 * Bumped whenever the shape below changes. A copy saved by an older
 * version is then ignored (as if there were none) until the member next
 * opens My films online, rather than being misread.
 */
export const SNAPSHOT_VERSION = 1;

/**
 * The rules a copy must pass to be shown. Storage can be edited by hand,
 * cut short, or left by an older version of the app, so what comes back is
 * checked like anything else from outside (Zod), and refused if odd.
 */
const score = z.number().min(0).max(10);
const SnapshotSchema = z.object({
  version: z.literal(SNAPSHOT_VERSION),
  /** When the copy was made (shown as "as of 3:42 pm"). */
  savedAt: z.string(),
  member: z.object({
    userId: z.string(),
    displayName: z.string(),
    /** Their picture's address, or null for "just my initial". */
    pictureUrl: z.string().nullable(),
  }),
  films: z.array(
    z.object({
      tmdbId: z.number().int().positive(),
      title: z.string(),
      year: z.number().int().nullable(),
      posterPath: z.string().nullable(),
      quality: score,
      enjoyment: score,
      ratedAt: z.string(),
      review: z.string().nullable(),
    }),
  ),
});

export type Snapshot = z.infer<typeof SnapshotSchema>;
export type SnapshotFilm = Snapshot["films"][number];

/** A film as My films loads it, with the member's review. */
type OwnFilm = {
  tmdbId: number;
  title: string;
  year: number | null;
  posterPath: string | null;
  point: Point;
  ratedAt: string;
  review: string | null;
};

/** Make the copy from what My films has just loaded. */
export function buildSnapshot(
  member: Snapshot["member"],
  films: readonly OwnFilm[],
  now: Date,
): Snapshot {
  return {
    version: SNAPSHOT_VERSION,
    savedAt: now.toISOString(),
    member,
    films: films.map((film) => ({
      tmdbId: film.tmdbId,
      title: film.title,
      year: film.year,
      posterPath: film.posterPath,
      quality: film.point.quality,
      enjoyment: film.point.enjoyment,
      ratedAt: film.ratedAt,
      review: film.review,
    })),
  };
}

/** Read a saved copy back, or null if there is none or it is not right. */
export function readSnapshot(raw: string | null): Snapshot | null {
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = SnapshotSchema.safeParse(parsed);
  return result.success ? result.data : null;
}

/** What the offline page should show. */
export type OfflineView =
  /** E89: no copy on this phone yet. */
  | { kind: "no-copy" }
  /** R105: the member's own films, at "/". */
  | { kind: "my-films" }
  /** R105: one of the member's own films, at "/film/<id>". */
  | { kind: "own-film"; film: SnapshotFilm }
  /** R106, E90: anything else needs a connection. */
  | { kind: "online-only" };

/**
 * Decide what /offline shows. The service worker answers ANY page it
 * cannot fetch with /offline, but the address bar still says which page
 * was asked for: that address is `pathname` here.
 */
export function offlineView(
  pathname: string,
  snapshot: Snapshot | null,
): OfflineView {
  if (!snapshot) return { kind: "no-copy" };
  if (pathname === "/") return { kind: "my-films" };
  const filmId = pathname.match(/^\/film\/(\d+)$/)?.[1];
  const film = filmId
    ? snapshot.films.find((f) => f.tmdbId === Number(filmId))
    : undefined;
  return film ? { kind: "own-film", film } : { kind: "online-only" };
}

/**
 * "3:42 pm" for a copy made today, "27 Nov, 3:42 pm" for an older one, in
 * the phone's own language and time zone unless the tests say otherwise.
 */
export function savedAtLabel(
  savedAt: string,
  now: Date,
  { locale, timeZone }: { locale?: string; timeZone?: string } = {},
): string {
  const saved = new Date(savedAt);
  const day = (date: Date) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "short", timeZone }).format(
      date,
    );
  const sameDay = day(saved) === day(now);
  const label = new Intl.DateTimeFormat(locale, {
    ...(sameDay ? {} : { day: "numeric", month: "short" }),
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(saved);
  // Some systems put a narrow no-break space before "pm"; an ordinary
  // space reads the same and keeps the text predictable.
  return label.replace(/[  ]/g, " ");
}
