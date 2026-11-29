import { describe, expect, it } from "vitest";
import { onlineOnlyMessage } from "./messages";

// R106, E90 (design 29.8, task T64): offline, a page that needs a
// connection says which it is and that it works again once back online.

describe("onlineOnlyMessage (R106)", () => {
  it.each([
    ["/friends", "Friends' films need a connection."],
    ["/search", "Search needs a connection."],
    ["/members/abc", "Friends' pages need a connection."],
    ["/members/abc/compare", "Friends' pages need a connection."],
    ["/welcome", "Changing your name or picture needs a connection."],
    ["/about", "This page needs a connection."],
  ])("names %s", (path, first) => {
    expect(onlineOnlyMessage(path).needs).toBe(first);
  });

  it("says it all works again once back online", () => {
    expect(onlineOnlyMessage("/friends").back).toBe(
      "It will work again as soon as you're back online.",
    );
  });

  // E90: a film rated after the copy was saved, or someone else's film.
  it("explains a film that is not in the copy", () => {
    const message = onlineOnlyMessage("/film/603");
    expect(message.needs).toBe("This film's page needs a connection.");
    expect(message.note).toBe(
      "Only films you had rated when you were last online are kept on this phone.",
    );
  });

  it("adds no note elsewhere", () => {
    expect(onlineOnlyMessage("/friends").note).toBeNull();
  });
});
