"use client";

// "use client" because what it clears lives on the phone.

import { useEffect } from "react";
import { clearOfflineData } from "@/lib/offline/storage";

/**
 * On the sign-in page: removes anything kept on this phone for a member
 * (R107, E91, task T64). Signing out already does this, but removing the
 * posters takes a moment and can be cut short when the page moves on.
 * Only someone signed out sees the sign-in page, so clearing here never
 * takes anything from a signed-in member. Draws nothing.
 */
export function ClearOfflineData() {
  useEffect(() => {
    void clearOfflineData();
  }, []);
  return null;
}
