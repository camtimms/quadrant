"use client";

import { useEffect } from "react";

/**
 * Installs the service worker (public/sw.js), which lets the app open with
 * no signal (R104, design 29.8, task T62). Draws nothing.
 *
 * Only in a production build: while developing, a worker that keeps copies
 * of files would make changes seem not to appear.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    // Older browsers have no service workers; the site simply works as a
    // normal website there.
    if (!("serviceWorker" in navigator)) return;
    // scope "/": the worker sees requests from every page of the site.
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch((error) => {
        // Not worth troubling the member with; the site works without it.
        console.error("Could not install the service worker.", error);
      });
  }, []);
  return null;
}
