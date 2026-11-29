"use client";

// "use client" because it listens for taps in the browser.

import { useEffect } from "react";
import { shouldLoadFully } from "@/lib/offline/links";

/**
 * While the phone is offline, turns a tap on an in-app link into a full
 * page load (R105, design 29.8, task T63). Draws nothing; placed once in
 * the root layout, so it also works on the offline page itself.
 *
 * Why: Next.js's <Link> fetches only the next page's data, which fails with
 * no connection. A full page load goes through the service worker, which
 * answers with the offline page, and that shows the member's own films.
 * Which taps count is decided by shouldLoadFully (src/lib/offline/links.ts).
 *
 * The listener sits on window in the "capture" phase, which runs before
 * any link's own handler; stopping the tap there means <Link> never sees
 * it. Online, it does nothing at all.
 */
export function OfflineLinks({
  go = (href: string) => location.assign(href),
}: {
  /** How to load a page; replaced in tests, which cannot leave the page. */
  go?: (href: string) => void;
}) {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      const loadFully = shouldLoadFully({
        online: navigator.onLine,
        href: link.href,
        origin: location.origin,
        target: link.target,
        button: event.button,
        modified:
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
        download: link.hasAttribute("download"),
        currentHref: location.href,
      });
      if (!loadFully) return;
      event.preventDefault();
      event.stopPropagation();
      go(link.href);
    }
    window.addEventListener("click", onClick, { capture: true });
    return () =>
      window.removeEventListener("click", onClick, { capture: true });
  }, [go]);
  return null;
}
