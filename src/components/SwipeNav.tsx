"use client";

// "use client" because it listens for touches in the browser.

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { startsSwipeOn, swipeTarget } from "@/lib/swipe";

/**
 * Swipe left or right to move between My films, Friends' films and Search
 * (R114, E96, E97, design 29.10, task T65). Placed once in the app layout;
 * draws nothing. The rules are in src/lib/swipe.ts.
 *
 * The listeners are "passive": they only watch, and never stop the page
 * from scrolling, so a touch that is not a swipe behaves exactly as before.
 * A swipe moves on with router.push, tagged "swipe-next" or "swipe-back"
 * so PageTransition slides the page the right way (globals.css).
 */
export function SwipeNav({
  go = (href: string) => location.assign(href),
}: {
  /** How to load a page in full when offline; replaced in tests. */
  go?: (href: string) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let start: { x: number; y: number; at: number; fingers: number } | null =
      null;

    function onStart(event: TouchEvent) {
      const touch = event.touches[0];
      const allowed =
        event.target instanceof Element && startsSwipeOn(event.target);
      start =
        touch && allowed
          ? {
              x: touch.clientX,
              y: touch.clientY,
              at: Date.now(),
              fingers: event.touches.length,
            }
          : null;
    }

    function onEnd(event: TouchEvent) {
      const touch = event.changedTouches[0];
      if (!start || !touch) return;
      const target = swipeTarget({
        pathname,
        dx: touch.clientX - start.x,
        dy: touch.clientY - start.y,
        ms: Date.now() - start.at,
        fingers: start.fingers,
      });
      start = null;
      if (!target) return;
      // Offline, an in-app move would fail; a full load reaches the
      // service worker's offline page instead (R105, as OfflineLinks).
      if (navigator.onLine === false) {
        go(target.href);
        return;
      }
      router.push(target.href, {
        transitionTypes: [
          target.direction === "next" ? "swipe-next" : "swipe-back",
        ],
      });
    }

    // A second finger landing turns the gesture into a pinch, not a swipe.
    function onMore(event: TouchEvent) {
      if (start && event.touches.length > start.fingers) {
        start.fingers = event.touches.length;
      }
    }

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMore, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMore);
      document.removeEventListener("touchend", onEnd);
    };
  }, [pathname, router, go]);

  return null;
}
