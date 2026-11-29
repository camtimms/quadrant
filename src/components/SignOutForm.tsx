"use client";

// "use client" because the offline copy lives in the phone's own storage,
// which only the browser can clear.

import { signOut } from "@/app/(app)/actions/auth";
import { pill } from "@/components/ui/styles";
import { clearOfflineData } from "@/lib/offline/storage";

/**
 * The header's "Sign out" button (R8). Before the form is sent, it removes
 * the offline copy of the member's films and the posters the phone kept
 * (R107, E91, T63/T64), so whoever uses the phone next cannot see them,
 * even with no connection. onSubmit runs in the browser first; the form's
 * action (the server's sign-out) runs after it. Removing the posters takes
 * a moment and may be cut short when the page moves on, so the sign-in
 * page clears again on arrival (ClearOfflineData).
 */
export function SignOutForm() {
  return (
    <form action={signOut} onSubmit={() => void clearOfflineData()}>
      <button type="submit" className={`${pill} whitespace-nowrap`}>
        Sign out
      </button>
    </form>
  );
}
