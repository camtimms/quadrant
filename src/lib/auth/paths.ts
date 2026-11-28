/**
 * Which pages may be seen without signing in (R1).
 *
 * This is an allow-list: it names what is public, and everything else is
 * private. That way a page added next month is protected by default, and
 * forgetting to update this file fails safe (a page is wrongly private, which
 * someone notices at once) rather than unsafe (a page is wrongly public,
 * which nobody notices).
 *
 * Remember what this is for: sending signed-out visitors to the sign-in page
 * so they get a sensible experience. It is NOT what protects the data. That
 * is the database's row-level security (design section 3.5).
 */
const PUBLIC_PATHS = [
  "/login", // the sign-in page itself
  "/auth/callback", // where Google sends people back to
  "/auth/not-invited", // signs an uninvited person out again (task T12)
  "/about", // TMDB attribution (task T18)
  "/robots.txt", // must be readable by the crawlers it is addressed to
  // The site's name and icons for phones (task T27a). Browsers fetch it
  // without the member's cookies, so behind sign-in it would never load.
  "/manifest.webmanifest",
  // Called by Vercel's scheduler, which has no member's session (task T40).
  // The route refuses anyone without the scheduler's secret.
  "/api/keep-alive",
  // The service worker (task T62). The browser fetches it to install it,
  // and a redirect to the sign-in page would make installing fail. It is
  // the same fixed file for everyone.
  "/sw.js",
  // The page the service worker shows when there is no connection (E89).
  // It is fixed text saved on the phone ahead of time, so it cannot depend
  // on who is signed in.
  "/offline",
] as const;

export function isPublicPath(pathname: string): boolean {
  // "/login/" and "/login" are the same page.
  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;

  // Exact match, or something inside that folder ("/about/credits").
  // Checking for the "/" is what stops "/loginx" passing as "/login".
  return PUBLIC_PATHS.some(
    (publicPath) => path === publicPath || path.startsWith(`${publicPath}/`),
  );
}

/**
 * Is this one of our data endpoints (such as /api/search) rather than a page?
 *
 * They are called by JavaScript, not visited by a person, so a signed-out
 * request gets a short "401" answer instead of a redirect to the sign-in
 * page. A redirect would hand the calling code a page of HTML where it
 * expected data.
 */
export function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

/**
 * Where to send someone after they sign in.
 *
 * The destination comes from the URL (?next=/film/603), which means anyone
 * can write anything there. Without a check, a link to OUR sign-in page could
 * bounce a member to a look-alike site afterwards (an "open redirect"). So
 * only a plain path within this site is accepted; anything else becomes "/".
 *
 * Rather than listing bad patterns (which is how a tab once slipped past:
 * browsers delete tabs and newlines, so "/<tab>/evil.example" turns into
 * "//evil.example"), we ask the same URL parser the browser uses where the
 * address actually leads, and keep it only if that is still this site.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next) return "/";
  // Must start with "/": a relative "film/603" or "evil.example" is refused.
  if (!next.startsWith("/")) return "/";
  // No control characters at all (tab, newline, null, delete...). No real
  // page address in this app contains one, so refusing is simplest.
  if (CONTROL_CHARACTER.test(next)) return "/";

  // Resolve against a made-up origin. If the result is on a different
  // origin, the browser would have left our site ("//evil.example",
  // "/\evil.example" and friends all end up here).
  const base = "https://this-site.invalid";
  let url: URL;
  try {
    url = new URL(next, base);
  } catch {
    return "/";
  }
  if (url.origin !== base) return "/";
  // Return the parsed form, so we send exactly what the browser would read.
  return url.pathname + url.search + url.hash;
}

// U+0000–U+001F and U+007F. Written as escapes so the file holds no
// invisible characters.
const CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/;
