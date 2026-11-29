"use client";

// "use client" because the offline copy lives in the phone's own storage,
// which only the browser can clear.

import { signOut } from "@/app/(app)/actions/auth";
import { pill } from "@/components/ui/styles";
import { clearSnapshot } from "@/lib/offline/storage";

/**
 * The header's "Sign out" button (R8). Before the form is sent, it removes
 * the offline copy of the member's films from this phone (R107, E91), so
 * whoever uses the phone next cannot see them, even with no connection.
 * onSubmit runs in the browser first; the form's action (the server's
 * sign-out) runs after it.
 */
export function SignOutForm() {
  return (
    <form action={signOut} onSubmit={() => clearSnapshot()}>
      <button type="submit" className={`${pill} whitespace-nowrap`}>
        Sign out
      </button>
    </form>
  );
}
