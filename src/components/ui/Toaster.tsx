"use client";

// "use client" because the messages appear and go in the browser, after
// the page has been drawn.

import type { CSSProperties } from "react";
import { Toaster as SonnerToaster } from "sonner";

/**
 * Where the short "saved" and "couldn't save" messages appear (R111,
 * design 29.7, task T59). Placed once, in the root layout; the messages
 * themselves are sent by src/lib/notify.ts.
 *
 * Sonner draws them floating above the page at the bottom of the screen,
 * so nothing on the page moves, inside a region marked aria-live="polite":
 * screen readers read each message when they finish what they are saying.
 * It leaves out its slide-in when the device asks for reduced motion
 * (E95).
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-center"
      closeButton
      // Clear of a phone's home bar in the installed app (R104), as the
      // page itself is (globals.css).
      offset={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)" }}
      mobileOffset={{
        bottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)",
      }}
      containerAriaLabel="Messages"
      // Sonner's own colours come from these variables; pointing them at
      // the theme's means the messages follow light and dark mode exactly
      // like everything else (NFR24). The success and failure icons (a
      // tick, a cross) say which is which without relying on colour.
      style={
        {
          "--normal-bg": "var(--card)",
          "--normal-text": "var(--ink)",
          "--normal-border": "var(--edge)",
        } as CSSProperties
      }
    />
  );
}
