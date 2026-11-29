import { unstable_rethrow } from "next/navigation";
import { toast } from "sonner";

/**
 * The short messages that say a save worked or failed (R111, design 29.7,
 * task T59), and the safety net for a save that never reaches the server
 * (E92).
 *
 * The messages are drawn by <Toaster> (src/components/ui/Toaster.tsx) in
 * the root layout. It sits above the page, so a message never moves
 * anything, and screen readers announce it.
 *
 * The rule for which messages go here: a message about one particular
 * field ("Choose a Quality score") stays beside that field, where it is
 * needed; everything else (saved, deleted, couldn't reach the server, the
 * session ran out) is a message here.
 */

/** How long "saved" stays up. */
export const SAVED_DURATION_MS = 4_000;
/**
 * How long a failure stays up: longer, since it may ask the member to do
 * something ("Sign in again to save"). It also has a close button.
 */
export const FAILURE_DURATION_MS = 8_000;

export const notify = {
  saved(message: string) {
    toast.success(message, { duration: SAVED_DURATION_MS });
  },
  failed(message: string) {
    toast.error(message, { duration: FAILURE_DURATION_MS });
  },
};

/** What was being done, for the wording of a failure ("Couldn't delete"). */
export type Doing = "save" | "delete";

/** What to say when a save never reached the server (E92). */
export function unreachableMessage(
  online: boolean,
  doing: Doing = "save",
): string {
  return online
    ? `Couldn't ${doing} — try again`
    : `Couldn't ${doing} — you're offline`;
}

/**
 * Call a server action, and if it cannot be reached, hand back
 * `fallback(message)` instead of throwing.
 *
 * Why this is needed: a server action is a request to the server. When the
 * phone has no signal, or the server falls over, the call does not return
 * an error, it THROWS. React sends a thrown error to the nearest error page,
 * which replaces the whole screen and loses everything typed into the form.
 * Caught here, it becomes an ordinary failed answer the form already knows
 * how to show, and the typing stays.
 *
 * It shows no message itself, so the form can treat this failure exactly
 * like one the server sent.
 */
export async function attempt<T>(
  call: () => Promise<T>,
  fallback: (message: string) => T,
  doing: Doing = "save",
): Promise<T> {
  try {
    return await call();
  } catch (error) {
    // Next.js also "throws" its own signals, such as the redirect to My
    // films after a rating is saved. Those are not failures: this sends
    // them on to Next.js untouched.
    unstable_rethrow(error);
    console.error("A save could not reach the server.", error);
    // navigator.onLine is false when the phone knows it has no network. It
    // can say true on a network that goes nowhere, hence "try again".
    return fallback(unreachableMessage(navigator.onLine !== false, doing));
  }
}
