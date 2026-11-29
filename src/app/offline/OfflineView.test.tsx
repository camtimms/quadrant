// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildSnapshot } from "@/lib/offline/snapshot";
import { saveSnapshot } from "@/lib/offline/storage";
import { OfflineView } from "./OfflineView";

// R105, E89, E90 (design 29.8, task T63): what /offline shows, from the
// copy on the phone, for the address that was asked for.

const COPY = buildSnapshot(
  {
    userId: "u1",
    displayName: "Cam",
    pictureUrl: null,
  },
  [
    {
      tmdbId: 949,
      title: "Heat",
      year: 1995,
      posterPath: null,
      point: { quality: 8, enjoyment: 9 },
      ratedAt: "2026-11-20T10:00:00Z",
      review: "Pacino and De Niro.",
    },
    {
      tmdbId: 578,
      title: "Jaws",
      year: 1975,
      posterPath: null,
      point: { quality: 7, enjoyment: 3 },
      ratedAt: "2026-11-21T10:00:00Z",
      review: null,
    },
  ],
  new Date(),
);

/** Show the offline page as if the phone had asked for `path`. */
async function showAt(path: string) {
  window.history.replaceState(null, "", path);
  await act(async () => {
    render(<OfflineView />);
  });
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("OfflineView", () => {
  it("asks to open the app online first when there is no copy (E89)", async () => {
    await showAt("/");
    expect(
      screen.getByText(/open Quadrant once with a connection first/),
    ).toBeTruthy();
  });

  it("shows My films from the copy, saying it is offline and from when", async () => {
    saveSnapshot(COPY);
    await showAt("/");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "My films",
    );
    expect(
      screen.getByText(/You're offline — showing your films as of/),
    ).toBeTruthy();
    // The member's own name, as last seen online.
    expect(screen.getByText("Cam")).toBeTruthy();
    // Both films, in the list (and on the chart).
    expect(
      screen.getAllByRole("link", { name: /^Heat/ }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("link", { name: /^Jaws/ }).length,
    ).toBeGreaterThan(0);
    // Nothing to change offline: no in-place editor.
    expect(screen.queryByRole("button", { name: /update scores/i })).toBeNull();
  });

  it("shows one of the member's own films, with the review", async () => {
    saveSnapshot(COPY);
    await showAt("/film/949");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Heat");
    expect(screen.getByText("1995")).toBeTruthy();
    expect(
      screen.getByText("Quality 8 · Enjoyment 9 · Masterpieces"),
    ).toBeTruthy();
    expect(screen.getByText("Pacino and De Niro.")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /My films/ }).getAttribute("href"),
    ).toBe("/");
  });

  // E90, R106: a film not in the copy, or any other page.
  it("says a page needs a connection when the copy cannot show it", async () => {
    saveSnapshot(COPY);
    await showAt("/friends");
    expect(
      screen.getByRole("heading", { level: 1, name: "You're offline" }),
    ).toBeTruthy();
    // R106 (T64): names the part of the app, and says it comes back.
    expect(screen.getByText("Friends' films need a connection.")).toBeTruthy();
    expect(
      screen.getByText("It will work again as soon as you're back online."),
    ).toBeTruthy();
    // A way back to what does work.
    expect(
      screen.getByRole("link", { name: /My films/ }).getAttribute("href"),
    ).toBe("/");
  });

  // E90 (T64): a film rated after the copy was saved.
  it("explains why a film is not in the copy", async () => {
    saveSnapshot(COPY);
    await showAt("/film/603");
    expect(
      screen.getByText("This film's page needs a connection."),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Only films you had rated when you were last online are kept on this phone.",
      ),
    ).toBeTruthy();
  });
});
