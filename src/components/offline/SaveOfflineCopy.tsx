"use client";

// "use client" because the copy is kept in the phone's own storage, which
// only the browser can reach.

import { useEffect } from "react";
import type { Snapshot } from "@/lib/offline/snapshot";
import { saveSnapshot } from "@/lib/offline/storage";

/**
 * Saves the offline copy of the member's own films whenever My films is
 * shown online (R105, design 29.8, task T63). Draws nothing.
 *
 * My films builds the copy on the server from what it has just loaded and
 * hands it here; this only stores it. After a save, My films redraws and
 * the copy is saved again, so it is always as fresh as the last visit.
 */
export function SaveOfflineCopy({ snapshot }: { snapshot: Snapshot }) {
  // Compared as text, so the effect only runs again when the copy really
  // changed, not on every redraw.
  const text = JSON.stringify(snapshot);
  useEffect(() => {
    saveSnapshot(JSON.parse(text) as Snapshot);
  }, [text]);
  return null;
}
