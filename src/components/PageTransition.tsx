"use client";

// "use client" because it reads the page's address (usePathname), which
// only the browser-side router knows as the member moves around.

import { usePathname } from "next/navigation";
import { type ReactNode, ViewTransition } from "react";

/**
 * A short fade between pages (R110, design 29.7, task T60). Wraps the
 * signed-in pages in the app layout, below the header, so the header stays
 * put while the page under it changes.
 *
 * How it works: React's <ViewTransition> asks the browser to take a picture
 * of the page before and after a change and fade between the two (the
 * browser's View Transitions API). `key={pathname}` tells React that a new
 * address is a different page: the old one "exits" and the new one
 * "enters", and the "page-fade" animations in globals.css play.
 *
 * Only a new address fades. A filter or sort (same address, new ?query),
 * or the page redrawing after a like or a save, keeps the key, so nothing
 * moves. default="none" means no other kind of change animates either.
 *
 * Reduced motion (E95): globals.css switches every such animation off, and
 * the page simply changes at once. A browser without the API also just
 * changes the page at once.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <ViewTransition
      key={pathname}
      // A swipe (R114, T65) tags its move "swipe-next" or "swipe-back", and
      // the page slides that way; every other move keeps the plain fade.
      enter={MOVES}
      exit={MOVES}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}

/** Which animation (a class in globals.css) each kind of move gets. */
const MOVES = {
  "swipe-next": "slide-next",
  "swipe-back": "slide-back",
  default: "page-fade",
};
