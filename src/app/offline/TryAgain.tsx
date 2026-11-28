"use client";

import { buttonMain } from "@/components/ui/styles";

/**
 * Reloads the page. The service worker showed /offline in place of the page
 * the member asked for, but the address bar still holds that page's
 * address, so a reload asks for it again, now that there may be signal.
 */
export function TryAgain() {
  return (
    <button
      type="button"
      className={`${buttonMain} self-start`}
      onClick={() => window.location.reload()}
    >
      Try again
    </button>
  );
}
