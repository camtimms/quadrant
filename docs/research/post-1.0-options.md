# After 1.0: options and recommendations

_Research only, 28 Nov 2026. Nothing here is adopted. Anything you pick goes
through the usual spec workflow (requirements → design → tasks) first._

Written for a phone: short sections, a verdict at the top of each.

---

## The short version

| # | Topic | Recommendation |
|---|---|---|
| 1 | Phone app | **Make it a proper installable PWA.** Skip app stores for now. |
| 2 | Speed | **Measure, then cut database round trips, cache TMDB, fix region.** No TanStack Query. |
| 3 | After 1.0 | **CI on GitHub Actions + error tracking (Sentry) + Dependabot.** |
| 4 | Security | Strong already. **One real bug: an open redirect after sign-in.** Add security headers. |
| 5 | Polish | **View Transitions + Sonner toasts + fix light-mode yellow** (values below). |
| 6 | Growing | Learn by doing the above; the speed work teaches the most. |

### Suggested order of work

1. **Fix the open redirect** (small, real security bug, §4.1).
2. **CI pipeline** (lint, typecheck, tests, audit on every push, §3.1). It protects everything after it.
3. **Measure speed**, then the round-trip and region fixes (§2.3, steps 1–3).
4. **Light-mode yellow fix** (§5.1), a quick visible win.
5. **Security headers** (§4.2) and **error tracking** (§3.2).
6. **PWA: offline-friendly navigation and an install prompt** (§1).
7. **TMDB caching, prefetching, View Transitions, toasts** (§2, §5).
8. Bigger directions (§6) once the above feel done.

---

## 1. Getting it onto your phone

### What you already have

More than you might think. `src/app/manifest.ts` already gives a name, icons
and `display: "standalone"`, so **"Add to Home Screen" already works**: on both
iPhone and Android it opens without the browser bar and with your icon. What
is missing is a **service worker** (code that runs in the background and can
answer requests when the network is slow or gone) and any offline behaviour.

### The options

**A. Progressive Web App (PWA): manifest + service worker** ✅ _recommended_

- **Code reuse:** 100%. Same app, same URL your friends already use.
- **Offline:** a service worker can show the app shell and cached pages offline.
  Next.js 16 also has an experimental `useOffline` setting (bundled docs,
  `02-guides/offline-support.md`): when the signal drops mid-navigation or
  mid-save, Next.js **waits and retries** instead of showing an error, and a
  `useOffline()` hook lets you say "You're offline, this will finish when
  you're back". Your config already has the two settings it builds on
  (`cacheComponents` and `partialPrefetching` in `next.config.ts`).
- **Installing:** "Add to Home Screen". No store, no review, no fees. Updates
  arrive instantly with each Vercel deploy.
- **Push notifications:** possible (iOS 16.4+, once installed), if you ever want
  "Sam rated a film you've seen". The bundled guide `progressive-web-apps.md`
  walks through it.
- **Cons:** iPhone users must find "Share → Add to Home Screen" themselves
  (no install button on iOS). Safari is stricter than Chrome about how much it
  stores. A full **reload** while offline needs the service worker; Next's
  `useOffline` alone only covers navigations within an already open app.
- **Tooling:** [Serwist](https://serwist.pages.dev/docs/next/getting-started) is
  the maintained successor to `next-pwa`. Check first: some guides say it needs
  `next build --webpack`, and Serwist's own docs describe a newer
  [Turbopack path](https://serwist.pages.dev/docs/next/turbo). Confirm which one
  works with Next 16.4 before writing the design. A hand-written service worker
  in `public/sw.js` that only caches static files and an offline page is also
  fine, and easier to read.
- **Cost:** £0. **Effort:** small (a few tasks).

**B. Capacitor (wrap the site in a native shell)**

- Puts a web view inside a real iOS/Android app. Your app uses **Server
  Components and Server Actions**, which need a server, so Capacitor would have
  to load the live Vercel site (`server.url`). Capacitor's maintainers say that
  setting is meant for development, and Apple often rejects such apps under
  guideline 4.2 ("just a website") ([Ionic forum](https://forum.ionicframework.com/t/capacitor-server-url/240196/2),
  [Apple forum](https://developer.apple.com/forums/thread/812889),
  [Capawesome](https://capawesome.io/blog/the-right-way-to-update-your-capacitor-app-remotely/)).
- The "proper" Capacitor way is a static export, which would mean rewriting
  every page to fetch from the browser. That throws away the design you have.
- **Cost:** Apple Developer Program $99/year; Google Play $25 once.
- **Verdict:** not worth it unless you need a native feature a PWA can't do.

**C. Expo / React Native rewrite, sharing logic**

- Real native app, best feel. Your pure functions in `src/lib/quadrant/` (the
  maths, with tests) could be shared as they are. Everything else (pages, SVG
  charts, Tailwind styling) is rewritten: SVG via `react-native-svg`, styling
  via something like NativeWind. Auth moves to Supabase's native client.
- **Effort:** large, effectively a second app to maintain. Same store costs.
- **Verdict:** a great _learning_ project later (see §6), not a way to "get it
  on my phone".

**D. Tauri mobile**

- Like Capacitor (a web view), but with a Rust core. It also wants static
  files, so it has Capacitor's problems plus a less mature mobile story.
- **Verdict:** no.

**E. Trusted Web Activity (Android only)**

- Puts your PWA in the Play Store with almost no code (PWABuilder or Bubblewrap
  generate it). Needs the PWA first. Option if Android friends want "a real
  app". $25 once.

### Recommendation

**A, a proper PWA.** It keeps one codebase, costs nothing, and fixes the
thing that actually hurts on a phone (flaky signal). Consider E later for
Android if anyone asks.

**Your call:**
- Q1.1 What should work **offline**: only "you're offline" messaging and
  already-opened pages, or browsing your own films with no signal? (The second
  means keeping a copy of your ratings on the phone, which is much more work.)
- Q1.2 Do you want **push notifications** at all? (The original brief put
  notifications out of scope.)
- Q1.3 Is an **app-store listing** a goal in itself (for example, for showing
  people)? If not, skip B–E.

---

## 2. Why it feels slow, and what to do about it

### 2.1 What the code actually does on each tap

I traced a tap on a film from the list. The server waits on these **one after
another**:

1. **`src/proxy.ts:62`**: `getClaims()` checks the session. If your Supabase
   project still uses the old shared-secret JWT signing, this is a **network
   call to Supabase Auth**; with the newer asymmetric "JWT signing keys" it is
   checked locally. _Worth checking in the Supabase dashboard → Settings → JWT
   Keys._
2. **`src/lib/auth/member.ts:56`**: `getClaims()` again (same as above).
3. **`member.ts:58`**: `rpc("is_current_user_member")`: round trip.
4. **`member.ts:72`**: select from `profiles`: round trip, and it waits for 3.
5. **`src/lib/data/filmPage.ts:79`**: select from `titles`: round trip.
6. **`filmPage.ts:121`**: select ratings: round trip, waits for 5.
7. If the film is **unrated**, `getMovie()` asks **TMDB** live every time
   (`src/lib/tmdb/client.ts:58`, `cache: "no-store"`). If it is stale (over 30
   days), TMDB plus a database write happen _during_ the page load
   (`filmPage.ts:115`).

That is **4–6 round trips in a row** before anything but the skeleton shows.
Each costs the distance between Vercel and Supabase. **If they are on
different continents** (Vercel's default function region is Washington DC,
`iad1`; your Supabase region is whatever was picked at sign-up), each trip
can be 80–150 ms, so 0.5–1 s per page before any work is done. Nothing in
`vercel.json` or the docs records either region.

Other things I found:

- **Nothing is cached between taps.** `src/lib/supabase/server.ts:37` calls
  `connection()`, which tells Next.js "never cache anything from here on". That
  was the right fix for the prerender error described there, but it also rules
  out every caching option below. In Next 16 the client router keeps dynamic
  pages for **0 seconds** by default (`staleTimes.dynamic`), so going back to
  My films re-fetches everything.
- **The prefetched shell is nearly empty.** The `(app)` layout wraps every page
  in a `<Suspense>` around `MembersOnly` (`src/app/(app)/layout.tsx:56`), so
  what `<Link>` prefetches ahead of time is the header plus "Loading…". The
  tap _feels_ responsive (good: you added `loading.tsx` skeletons), but the
  real content always waits for the server.
- **Saving a rating** calls `refresh()` and then redirects to My films. Per the
  bundled `cacheLife.md` docs, `refresh()` clears the whole client cache, so
  the next page is a full reload of data. `LikeButton` already uses
  `useOptimistic` (instant feedback); the rating form doesn't.
- **Good already:** search is debounced and cancels old requests
  (`SearchBox.tsx:78–144`); the film page has a shaped skeleton; React
  `cache()` stops the member lookup running three times per request.

### 2.2 The options compared

| Option | What it does | Fit here |
|---|---|---|
| **Fix the region** | Put Vercel functions next to the Supabase database | **Biggest, cheapest win** if they differ. One setting. |
| **Fewer round trips** | One database function returning membership + profile; run independent queries in parallel (`Promise.all`) | High. Pure server change, easy to test. |
| **`use cache` for TMDB** | Cache `getMovie()` on the server for hours/days (`cacheLife("days")`) | High. TMDB data is the same for everyone and public. Allowed by TMDB's terms (6-month limit, design §4.3). |
| **`use cache: private`** | Lets the _browser_ keep a member's page for a while (default 5 min `stale`), so back/forward and prefetched links are instant | Medium–high, but needs the `connection()` call reworked: the docs say `use cache: private` can't call `connection()`. Needs a careful spike. |
| **`<Link prefetch={true}>`** | Fetches the real page data for a link before it's tapped | Medium. Costs one server call per link, so only for the nav and a few top films, not every card. |
| **Optimistic updates** (`useOptimistic`) | Show the new score instantly, save in the background | Medium. You already do this for likes. |
| **More Suspense boundaries** | Stream the poster and title first, ratings after | Medium. The film page could show the TMDB part while ratings load. |
| **`experimental.useOffline`** | Retry instead of erroring when signal drops | Good for phones; experimental flag. |
| **TanStack Query / SWR** | Client-side data cache | **Not recommended.** Your data is loaded by Server Components; these libraries are for data fetched in the browser. Adding one means a second way of loading data and duplicated rules. The bundled docs cover them for client-fetched data only. |
| **Service-worker caching** | Serve pages/assets from the phone | Later, with the PWA (§1). Caching private HTML in a service worker needs care (sign-out must clear it). |

### 2.3 Recommended plan

1. **Measure first.** Add [Vercel Speed Insights](https://vercel.com/docs/speed-insights)
   (free tier) for real-phone timings, and log a simple timer around each
   query on the server (or a `Server-Timing` header) to see which step costs
   most. One afternoon. Without this, the rest is guesswork.
2. **Check the regions** (Supabase dashboard → project settings; Vercel →
   project → Settings → Functions). If they differ, move the Vercel function
   region next to the database. (Moving Supabase means a new project.)
3. **Check the JWT signing keys** (above). If you're on the legacy secret,
   moving to asymmetric keys makes `getClaims()` local. Supabase supports
   rotating without signing everyone out, but read their guide first.
4. **Merge member lookup into one call** (`is_member` + profile in one RPC) and
   start the page's own query alongside it where it doesn't depend on it.
5. **Cache TMDB `getMovie()`** with `use cache` + `cacheLife("days")` +
   `cacheTag("tmdb-movie-<id>")`. Move the stale-copy refresh off the page
   load (`after()` from `next/server` runs it once the page is sent).
6. **Spike `use cache: private`** on My films to make back/forward instant.
   Treat it as an experiment with a written result.
7. **Optimistic rating save** and `prefetch={true}` on the nav links.

**Your call:**
- Q2.1 Search results are "never stored" (design §4.2). Caching identical
  searches for an hour on the server would make repeat searches instant and
  spare TMDB. Is that OK, or was "never stored" a product promise?
- Q2.2 How stale may a friend's new rating be when you look? (For example,
  "up to a minute" makes caching much easier than "always live".)

---

## 3. What projects usually do after 1.0

| Practice | Today | Suggestion |
|---|---|---|
| **CI** (checks on every push) | None (no `.github/`). Checks run only locally. | GitHub Actions: `lint`, `typecheck`, `test`, `format:check`, `npm audit`. Free for public repos. Run `test:rls` and `test:e2e` on a manual trigger or nightly (they need dev secrets as GitHub secrets). |
| **Error tracking** | `console.error` to Vercel logs; you'd only know if you went looking. | [Sentry](https://docs.sentry.io/platforms/javascript/guides/nextjs/) free tier: emails you when a page errors, with the stack. Turn off session replay and scrub personal data. |
| **Uptime** | Keep-alive cron (good). | A free uptime monitor (e.g. UptimeRobot, Better Stack) pinging `/login` tells you when the site is down. |
| **Analytics** | None. | For 2–15 friends you barely need it. If curious: Vercel Web Analytics (cookie-free). Ask friends first. |
| **Dependency updates** | Manual. `npm audit` today: **0 known vulnerabilities**. | Dependabot (free, GitHub). Group minor updates weekly so it isn't noisy; CI tells you if an update breaks something. |
| **Backups** | `npm run backup:prod` (manual, needs Docker). | Put a monthly reminder in the calendar, or a GitHub Action that dumps prod to an encrypted artifact. Practise a **restore** to dev once; an untested backup is a hope. |
| **Release process** | Every push to `main` deploys to prod. | Keep it, but: push to a branch → Vercel preview URL → check on your phone → merge. Tag releases (`v1.0.0`) and keep a short `CHANGELOG.md`. |
| **Feature flags** | None. | Not needed at this size. A plain env var (`NEXT_PUBLIC_…`) or a `members.flags` column is enough if you want to show a new feature only to yourself. |
| **User feedback** | Word of mouth. | A "Send feedback" link (a `mailto:` or a small `feedback` table with RLS). Cheap and gets you the stories behind "it's slow". |
| **Docs** | Excellent specs. | Add a short "how to run it" `README` section for a future you, and a runbook: "the site is down / Supabase paused / TMDB down: what to do". |

**Recommendation:** CI first, then Sentry, then Dependabot. Everything else
is optional at this size.

**Your call:** Q3.1 Are you OK with friends' errors (which may include film
titles or display names) going to a third party like Sentry?

---

## 4. Security review

Overall this is **well built**. The database is the real gate, as it should
be. One genuine bug found; the rest are hardening.

### 4.1 Findings, one by one

**🔴 Open redirect after sign-in: needs fixing**
`safeNextPath` (`src/lib/auth/paths.ts:62`) checks the text starts with one
`/` and not `//` or `/\`. But browsers **delete tab and newline characters**
from addresses before reading them. I tested it with the same URL parser
Next.js uses:

```
"/\t/evil.example"  → passes the check → new URL(...) → https://evil.example/
```

So a link like `https://quadrant-db.vercel.app/login?next=%2F%09%2Fevil.example`
would, after a real Google sign-in, land a friend on another site
(`src/app/auth/callback/route.ts:63`). Low impact for a friends-only app,
but it is exactly the "look-alike site" case the comment describes.
**Fix:** resolve the path with `new URL(next, origin)` and accept it only if
the resulting `origin` equals yours, then return `pathname + search + hash`;
also reject any control character. Add the tab/newline cases to
`paths.test.ts`. (The rating action's `return_to`, `rating.ts:186`, is
**safe**: it keeps only the pathname of the parsed URL.)

**🟡 No security headers**
`next.config.ts` sets no `headers()`. Add at least:
`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
`Content-Security-Policy: frame-ancestors 'none'` (stops other sites framing
the app), and `Permissions-Policy` turning off camera/mic/location. The
bundled PWA guide shows the pattern. A full Content-Security-Policy is a
good learning task: start in **Report-Only** mode. Your one inline script
(the theme script, `src/app/layout.tsx:40`) needs a nonce or hash.

**✅ Row-level security gaps: avoided**
Every table enables RLS and grants only what's needed, down to single
columns: `members.sql:35,102,108–109`, `titles_ratings.sql:45–58,113–161`,
`review_likes.sql:29–64`, `profile_picture.sql:75–78`. Every policy checks
`is_member()`. Security-definer functions all set `search_path = ''`.
`npm run test:rls` tests it. _Extra:_ run Supabase's **Security Advisor**
(dashboard → Advisors) on prod now and then; it catches things like a
future table without RLS.

**✅ Secret (service-role) key exposure: avoided**
`src/lib/supabase/admin.ts` is `server-only`, and a test
(`src/lib/server-only.test.ts`) fails if anything but `titles/store.ts`
imports it.

**✅ `NEXT_PUBLIC_` leaks: avoided**
Only `NEXT_PUBLIC_SUPABASE_URL`, `…_PUBLISHABLE_KEY` and `…_SITE_URL` are
public; all three are meant to be. The TMDB token is server-only
(`src/lib/tmdb/client.ts:3`).

**✅ Auth checked only in the proxy: avoided**
`proxy.ts:15–21` says so itself: the proxy is for experience, not security.
Pages check again (`film/[tmdbId]/page.tsx`), the layout checks
(`layout.tsx:91`), and the database refuses non-members regardless.

**✅ Server Actions without authorisation: avoided**
Each action checks the member itself: `rating.ts:97,219`, `like.ts:48`,
`picture.ts:48,92`, `profile.ts:41`. Next.js also checks the request's
origin on Server Actions, which blocks cross-site form posts.

**✅ XSS via TMDB data: avoided**
TMDB text is rendered as plain React text (escaped). The only
`dangerouslySetInnerHTML` is the fixed theme script (`layout.tsx:40`).
_Small hardening:_ `poster_path` is used as-is in an image address
(`src/lib/tmdb/poster.ts:40`); validating it as `^/[A-Za-z0-9._-]+$` in
`schema.ts` costs nothing.

**🟡 Rate limiting: partly**
`/api/search` is members-only (`api/search/route.ts:22`) so strangers can't
use your TMDB quota; Supabase Auth has its own limits. A member (or a stolen
session) could still hammer search. With friends only, this is low risk.
If wanted: a Vercel Firewall rate-limit rule on `/api/search` (check what
your plan includes), or a tiny per-user counter.

**✅ Cron secret: avoided** `src/lib/keepAlive.ts` compares with
`timingSafeEqual` and refuses when the secret is unset.

**✅ Dependency CVEs: none today** `npm audit --omit=dev` → 0. Add
Dependabot + `npm audit` in CI so it stays that way.

**✅ Secrets in git history: clean** The repo is **public**, so this
matters. I scanned all 144 commits for Supabase secret keys and JWTs; the
only hits are placeholders in `.env.example` (`sb_secret_xxxx…`, `eyJxxxx…`).
`.gitignore:35` ignores all `.env*` except the example. _Extra:_ turn on
GitHub **secret scanning + push protection** (free for public repos) and/or
`gitleaks` in CI.

**ℹ️ Not secret, but public:** the prod Supabase project ref is in
`package.json` (`db:push:prod`). That's fine (it's in every browser request
anyway), but it is why RLS matters.

**ℹ️ Storage bucket:** private, size and type limited
(`own_picture.sql:13`), with per-member folder policies. Good.

---

## 5. Polish without a redesign

### 5.1 Light mode: the yellow on sand

**Measured** with WCAG's formula (same as `src/lib/contrast.ts`):

| Pair | Ratio | Needed |
|---|---|---|
| Yellow `#f5e400` on page `#f8efcc` | **1.14 : 1** | 3 : 1 to be seen as a shape |
| Yellow on card `#fffaea` | 1.26 : 1 | 3 : 1 |
| Yellow on well `#efe4b8` | **1.03 : 1** | 3 : 1 |
| Ink text `#1d1a0a` on yellow | 13.27 : 1 | 4.5 : 1 ✅ |
| Yellow on ink `#1d1a0a` | 13.27 : 1 | ✅ |

**Why no tweak of the sand will fix it:** bright yellow is nearly as light
as white. Even on pure white it only reaches **1.31 : 1**. So the fix has to
be a different _pairing_, not a different background. (The logo file itself
is yellow on a black tile, `public/icons/icon-192.png`, so it already looks
right; it's the yellow _fills_, such as the current-page pill and the main
buttons, that vanish.)

Three ways, which you can combine:

**Option A: "Logo chip" (recommended).** In light mode, flip the accent:
**ink fill with yellow text and icons**, exactly like the logo. Yellow on ink
is 13.27 : 1, and the dark pill stands out on sand at 15 : 1. Dark mode stays
as it is. As tokens, light mode only:

```
--accent:          #1d1a0a   /* was #f5e400: the fill */
--on-accent:       #f5e400   /* was #1d1a0a: text on the fill */
--accent-outline:  transparent  /* the outline is no longer needed */
```

It keeps the brand's two colours, and arguably makes light mode look _more_
like the logo.

**Option B: a deeper gold for yellow that must be seen.** If you want to keep
yellow fills, add a light-mode-only `accent-strong` for things that must
stand out from sand (chart markers, the outline instead of black):

| Gold | On page | On card | Ink text on it |
|---|---|---|---|
| `#a87d00` | 3.25 ✅ | 3.59 ✅ | 4.65 ✅ |
| `#aa7f00` | 3.17 ✅ | 3.50 ✅ | 4.77 ✅ |
| `#a37a00` | 3.41 ✅ | 3.77 ✅ | 4.43 ❌ (just under) |

`#a87d00` is the one value that passes both ways. Note it reads as ochre, not
sunshine yellow.

**Option C: keep the yellow fill, always outline it.** This is what
`pillCurrent` already does (`ring-1 ring-accent-outline`, `styles.ts`), but
`buttonMain` has **no outline**. Adding the same 1 px ink ring to
`buttonMain` is the smallest possible fix, and it is what WCAG's
"non-text contrast" rule cares about.

**Option D (optional): a cooler page.** A less yellow background such as
`#f5f3ee` keeps every text pair passing (ink 15.7, muted 6.6, edge 3.9,
spoke 5.3) and lets yellow stand out by _hue_ even though the measured ratio
barely changes. It gives up the "Butter" look you chose in T32e, so this is
taste, not a fix.

**Recommendation:** C now (tiny), then try A on a preview deploy and look at
it on your phone. Either way, add the pairs to `EDGE_PAIRS` in
`src/lib/theme.ts` so the tests guard it.

### 5.2 Packages and approaches

| Idea | Package | Verdict |
|---|---|---|
| Page transitions, shared elements (poster morphs from list to film page) | React's built-in `<ViewTransition>` (stable in your React 19.3; bundled guide `02-guides/view-transitions.md`) | **Yes.** No new dependency; respects reduced motion with a CSS rule. |
| Small animations (chips, cards appearing, the like heart) | [Motion](https://motion.dev) (`motion/react`) | **Maybe.** Your chart zoom is already pure CSS. Add Motion only if CSS transitions run out. It adds about 30 KB+ to the browser bundle. |
| "Saved", "Couldn't save" messages | [Sonner](https://sonner.emilkowal.ski) | **Yes.** Small, accessible toasts; replaces ad-hoc status lines. Style it with your tokens. |
| Dialogs, popovers, menus (delete confirm, the point panel) | Radix primitives or [shadcn/ui](https://ui.shadcn.com) | **Selectively.** shadcn copies code _into_ your repo (no lock-in) on top of Radix. Use it for one or two hard widgets (a proper dialog with focus trapping); don't restyle everything. |
| Bottom sheet on phones (rate a film without leaving the list) | [Vaul](https://vaul.emilkowal.ski) | Nice on mobile; a product decision. |
| Skeletons | You have them | Make them match each page's shape (the film page's already does). |
| Haptics | `navigator.vibrate` (Android only) | A 10 ms buzz on saving a rating feels native. iOS ignores it. |
| Pull to refresh, safe areas | CSS `env(safe-area-inset-*)` | Needed once installed as a PWA with no browser bar (iPhone notch, home bar). |

**Your call:** Q5.1 Light mode: A (ink chip), B (deeper gold), C (outline
only), or a mix? Q5.2 Any animation you'd _love_, for example the poster
flying into the film page?

---

## 6. Directions, and how this grows your skills

Product ideas are yours; these are ideas, with what each teaches.

| Direction | What you'd learn |
|---|---|
| **The speed work (§2)** | The most valuable skill here: **measuring before fixing**, network latency, caching and invalidation (one of the "two hard problems"), how the Next.js server/client split really works. |
| **PWA + offline (§1)** | Service workers, browser storage, what "offline-first" costs. |
| **CI + Sentry (§3)** | How real teams ship: automated checks, reading production errors, YAML pipelines. |
| **Content-Security-Policy (§4)** | How browsers defend pages; nonces; reading violation reports. |
| **Notifications** ("Alex rated Dune") | Push APIs, database triggers or Supabase Realtime, background jobs, consent. |
| **Stats page** (your taste over time, who you agree with most) | More pure maths with tests (correlation, distributions), SQL views vs TypeScript. |
| **Watchlist / "what should we watch together?"** | Data modelling, ranking, a new RLS policy. |
| **TV series** (already "room to grow", NFR19–21) | Migrations on live data, generalising a model without breaking it. |
| **Expo app sharing `src/lib/quadrant`** | Monorepos, package boundaries, native development. A big but very educational project. |
| **Open-source it as a template** | Writing for other people: docs, setup scripts, licences. |

**How to learn most from it:**
- Before each task, write down what you _expect_ the change to do (for example,
  "film page 40% faster"), then measure. Being wrong is where learning happens.
- Read the bundled Next.js docs alongside each task; they are versioned to
  your exact Next.js.
- Try writing one small task yourself (tests first), then ask Claude to review
  it rather than write it.
- Keep `DECISIONS.md` going. Rereading why you chose things is a skill
  interviewers love.

---

## All open questions in one place

- **Q1.1** Offline: messaging only, or browse your films with no signal?
- **Q1.2** Push notifications: wanted at all?
- **Q1.3** Is an app-store listing a goal in itself?
- **Q2.1** May identical film searches be cached for an hour on the server?
- **Q2.2** How stale may friends' ratings be (live / a minute / five minutes)?
- **Q3.1** OK to send errors to a third party (Sentry)?
- **Q5.1** Light-mode yellow: A, B, C, or a mix?
- **Q5.2** Any specific animation you'd love?
- **Check yourself:** Supabase and Vercel regions; Supabase JWT signing-key type.

## Sources

- Next.js 16.4 bundled docs (`node_modules/next/dist/docs/01-app/`):
  `02-guides/offline-support.md`, `authentication-with-cache-components.md`,
  `progressive-web-apps.md`, `view-transitions.md`,
  `03-api-reference/01-directives/use-cache-private.md`,
  `04-functions/cacheLife.md`, `05-config/01-next-config-js/staleTimes.md`.
- Serwist: [getting started](https://serwist.pages.dev/docs/next/getting-started),
  [Turbopack](https://serwist.pages.dev/docs/next/turbo),
  [LogRocket: Next.js 16 PWA](https://blog.logrocket.com/nextjs-16-pwa-offline-support/).
- Capacitor and App Store review: [Ionic forum on server.url](https://forum.ionicframework.com/t/capacitor-server-url/240196/2),
  [Apple forum 4.2 rejection](https://developer.apple.com/forums/thread/812889),
  [Capawesome on remote updates](https://capawesome.io/blog/the-right-way-to-update-your-capacitor-app-remotely/).
- iOS web apps: [Apple forum on Web Push](https://developer.apple.com/forums/thread/732594),
  [MagicBell iOS PWA guide](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide).
- Contrast figures: computed with WCAG 2 relative luminance (the same formula
  as `src/lib/contrast.ts`).
