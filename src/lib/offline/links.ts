/**
 * Moving around while offline (R105, design 29.8, task T63).
 *
 * An in-app link (Next.js's <Link>) does not load a whole page: it fetches
 * only the next page's data and swaps it in. With no connection that fetch
 * fails, and the member would see an error instead of their films. A full
 * page load, on the other hand, goes through the service worker, which
 * answers with the offline page (public/sw.js). So while the phone is
 * offline, a plain tap on a link to another page of this site is turned
 * into a full page load. Online, nothing changes.
 *
 * The decision is this pure function, tested in links.test.ts; the
 * listener that applies it is src/components/OfflineLinks.tsx.
 */
export function shouldLoadFully(tap: {
  /** navigator.onLine: false when the phone knows it has no network. */
  online: boolean;
  /** Where the link goes, as a full address. */
  href: string;
  /** This site's origin (location.origin). */
  origin: string;
  /** The link's target attribute: "_blank" opens a new tab. */
  target: string;
  /** Which mouse button: 0 is an ordinary tap or left click. */
  button: number;
  /** Ctrl, Shift, Alt or Cmd held: the browser's own shortcuts. */
  modified: boolean;
  /** A download link. */
  download: boolean;
  /** The current page's address, to spot a jump within the same page. */
  currentHref?: string;
}): boolean {
  if (tap.online) return false;
  if (tap.button !== 0 || tap.modified || tap.download) return false;
  if (tap.target && tap.target !== "_self") return false;
  let url: URL;
  try {
    url = new URL(tap.href);
  } catch {
    return false;
  }
  if (url.origin !== tap.origin) return false;
  if (tap.currentHref && url.hash) {
    const here = new URL(tap.currentHref);
    if (url.pathname === here.pathname && url.search === here.search) {
      return false;
    }
  }
  return true;
}
