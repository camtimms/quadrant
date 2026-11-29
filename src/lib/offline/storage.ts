import { POSTER_CACHE, SNAPSHOT_KEY } from "@/lib/offline/key";
import type { Snapshot } from "@/lib/offline/snapshot";

/**
 * Keeping the offline copy on the phone (R105, R107, design 29.8, task
 * T63). Browser only: localStorage is the phone's own small store for this
 * site, kept between visits and never sent to the server.
 *
 * It only stores and removes; checking a copy is readSnapshot() in
 * snapshot.ts, used by the offline page. Every call is wrapped in try/catch. Storage can be full, or blocked
 * entirely (some private-browsing modes); the app then simply has no
 * offline copy, which is the same as a first visit (E89), rather than
 * breaking.
 */

/** Save the copy, replacing any older one. */
export function saveSnapshot(snapshot: Snapshot): void {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // No room or not allowed: no offline copy this time.
  }
}

/** The saved copy as stored text, or null; for OfflineView. */
export function loadSnapshotText(): string | null {
  try {
    return localStorage.getItem(SNAPSHOT_KEY);
  } catch {
    return null;
  }
}

/** Remove the copy (R107: on sign-out). */
export function clearSnapshot(): void {
  try {
    localStorage.removeItem(SNAPSHOT_KEY);
  } catch {
    // Nothing stored, or storage blocked: nothing to remove.
  }
}

/**
 * Remove everything this phone keeps for the member (R107, E91, T64): the
 * offline copy and the posters the service worker saved. Called when they
 * sign out, and again on the sign-in page in case signing out was cut
 * short.
 */
export async function clearOfflineData(): Promise<void> {
  clearSnapshot();
  try {
    // "caches" is missing in old browsers and some private modes.
    if (typeof caches !== "undefined" && caches) {
      await caches.delete(POSTER_CACHE);
    }
  } catch {
    // Not allowed here: there is nothing kept to remove.
  }
}
