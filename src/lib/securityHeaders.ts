/**
 * The security headers sent with every response (NFR29, design 29.4, task
 * T56). next.config.ts attaches them to every path. A plain function with
 * no Next.js in it, so securityHeaders.test.ts can check each value.
 */

type Header = { key: string; value: string };

export function securityHeaders({
  supabaseUrl,
  isDev,
}: {
  /** The Supabase project's address, which sign-in passes through. */
  supabaseUrl: string;
  /** `next dev`, which needs eval for React's debugging help. */
  isDev: boolean;
}): Header[] {
  return [
    // Never guess a file's type from its contents: a file sent as a picture
    // can then never be run as a script.
    { key: "X-Content-Type-Options", value: "nosniff" },
    // When a member follows a link to another site (TMDB, say), that site
    // learns only "quadrant-db.vercel.app", never the page's full address.
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // The app never needs these, so nothing on its pages may ask for them.
    // (Choosing a photo to upload uses the phone's own picker, which this
    // does not affect.)
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
    // Enforced now: no other site may show the app inside a frame, which is
    // how "clickjacking" tricks someone into tapping a hidden button.
    { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
    // The full policy, in report-only mode first (NFR29): the browser
    // reports what it WOULD block, in its console, and blocks nothing.
    // Once normal use shows no reports, a later task enforces it.
    {
      key: "Content-Security-Policy-Report-Only",
      value: contentSecurityPolicy({ supabaseUrl, isDev }),
    },
  ];
}

function contentSecurityPolicy({
  supabaseUrl,
  isDev,
}: {
  supabaseUrl: string;
  isDev: boolean;
}): string {
  const rules: Record<string, string[]> = {
    // Anything not listed below may only come from the app itself.
    "default-src": ["'self'"],
    // 'unsafe-inline': Next.js writes each page's data into the page as
    // small inline scripts, so without per-visit "nonces" they must be
    // allowed. Nonces would force every page to be built fresh on each
    // visit, losing the fast prebuilt shell (Next.js's CSP guide). No hash
    // for the theme script either: in browsers that understand hashes, any
    // hash makes them IGNORE 'unsafe-inline', which would block Next.js's
    // own scripts.
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    // React writes some styles straight onto elements (the chart's dots).
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": [
      "'self'",
      // data: and blob: are pictures made inside the page itself, e.g. the
      // preview while cropping an upload.
      "data:",
      "blob:",
      "https://image.tmdb.org",
      // Google profile pictures come from lh3, lh4, … googleusercontent.com.
      "https://*.googleusercontent.com",
    ],
    // Fonts are served by the app itself (next/font).
    "font-src": ["'self'"],
    // The browser only ever talks to the app; the app talks to Supabase
    // and TMDB from the server.
    "connect-src": ["'self'"],
    // The service worker (public/sw.js).
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    // Signing in: the sign-in form is sent to the app, which sends the
    // browser on to Supabase and Supabase on to Google.
    // (No Supabase address in GitHub's checks, which have no .env file.)
    "form-action": [
      "'self'",
      ...(supabaseUrl ? [supabaseUrl] : []),
      "https://accounts.google.com",
    ],
    // No plug-ins (Flash and the like), and no rewriting of where the
    // page's relative links point.
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(rules)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}
