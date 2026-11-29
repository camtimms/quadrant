/**
 * Where on the phone the offline copy is kept (R105, task T63). In a file
 * of its own so that code which only saves or removes the copy (My films,
 * the sign-out button) does not pull in the rules that check it, and with
 * them the Zod library, on every page.
 */
export const SNAPSHOT_KEY = "quadrant-offline";
