/**
 * What the offline page says about a page that needs a connection (R106,
 * E90, design 29.8, task T64): which part of the app it is, and that it
 * works again once the member is back online. Nothing is saved for later
 * (R106's ⚑): the message only explains.
 *
 * Pure, tested in messages.test.ts.
 */
export function onlineOnlyMessage(pathname: string): {
  /** "Friends' films need a connection." */
  needs: string;
  /** That it comes back by itself. */
  back: string;
  /** Anything extra worth knowing here, or null. */
  note: string | null;
} {
  const back = "It will work again as soon as you're back online.";
  if (/^\/film\/\d+$/.test(pathname)) {
    return {
      needs: "This film's page needs a connection.",
      back,
      note: "Only films you had rated when you were last online are kept on this phone.",
    };
  }
  return { needs: needsFor(pathname), back, note: null };
}

function needsFor(pathname: string): string {
  if (pathname === "/friends") return "Friends' films need a connection.";
  if (pathname === "/search") return "Search needs a connection.";
  if (pathname.startsWith("/members/")) {
    return "Friends' pages need a connection.";
  }
  if (pathname === "/welcome") {
    return "Changing your name or picture needs a connection.";
  }
  return "This page needs a connection.";
}
