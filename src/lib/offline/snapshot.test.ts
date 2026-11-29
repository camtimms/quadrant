import { describe, expect, it } from "vitest";
import {
  buildSnapshot,
  offlineView,
  readSnapshot,
  savedAtLabel,
  SNAPSHOT_VERSION,
  type Snapshot,
} from "./snapshot";

// R105, E89, E90 (design 29.8, task T63): the copy of a member's own films
// kept on their phone, and what the offline page shows from it.

const MEMBER = {
  userId: "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b",
  displayName: "Cam",
  pictureUrl: "https://lh3.googleusercontent.com/a/cam",
};

const HEAT = {
  tmdbId: 949,
  title: "Heat",
  year: 1995,
  posterPath: "/heat.jpg",
  point: { quality: 8, enjoyment: 9 },
  ratedAt: "2026-11-20T10:00:00Z",
  review: "Pacino and De Niro.",
};
const JAWS = {
  tmdbId: 578,
  title: "Jaws",
  year: 1975,
  posterPath: null,
  point: { quality: 7, enjoyment: 6 },
  ratedAt: "2026-11-21T10:00:00Z",
  review: null,
};

const NOW = new Date("2026-11-29T04:42:00Z");
const snapshot = (): Snapshot => buildSnapshot(MEMBER, [HEAT, JAWS], NOW);

describe("buildSnapshot (R105)", () => {
  it("keeps who the member is, when, and each own film", () => {
    expect(snapshot()).toEqual({
      version: SNAPSHOT_VERSION,
      savedAt: "2026-11-29T04:42:00.000Z",
      member: MEMBER,
      films: [
        {
          tmdbId: 949,
          title: "Heat",
          year: 1995,
          posterPath: "/heat.jpg",
          quality: 8,
          enjoyment: 9,
          ratedAt: "2026-11-20T10:00:00Z",
          review: "Pacino and De Niro.",
        },
        {
          tmdbId: 578,
          title: "Jaws",
          year: 1975,
          posterPath: null,
          quality: 7,
          enjoyment: 6,
          ratedAt: "2026-11-21T10:00:00Z",
          review: null,
        },
      ],
    });
  });
});

describe("readSnapshot", () => {
  it("reads back what was saved", () => {
    expect(readSnapshot(JSON.stringify(snapshot()))).toEqual(snapshot());
  });

  // E89: nothing saved yet.
  it("finds nothing when nothing was saved", () => {
    expect(readSnapshot(null)).toBeNull();
  });

  // Anything odd is ignored rather than drawn: storage can be edited, cut
  // short, or left by an older version of the app.
  it.each([
    ["not JSON", "{oops"],
    ["another version", JSON.stringify({ ...snapshot(), version: 99 })],
    [
      "a score out of range",
      JSON.stringify({
        ...snapshot(),
        films: [{ ...snapshot().films[0], quality: 11 }],
      }),
    ],
    [
      "a film with no title",
      JSON.stringify({
        ...snapshot(),
        films: [{ ...snapshot().films[0], title: undefined }],
      }),
    ],
    ["a list that is not a list", JSON.stringify({ ...snapshot(), films: 3 })],
  ])("rejects %s", (_, raw) => {
    expect(readSnapshot(raw)).toBeNull();
  });
});

describe("offlineView: what /offline shows for each address (R105)", () => {
  it("says to open the app online first when there is no copy (E89)", () => {
    expect(offlineView("/", null)).toEqual({ kind: "no-copy" });
    expect(offlineView("/film/949", null)).toEqual({ kind: "no-copy" });
  });

  it("shows My films at the home address", () => {
    expect(offlineView("/", snapshot())).toEqual({ kind: "my-films" });
  });

  it("shows one of the member's own films at its address", () => {
    expect(offlineView("/film/949", snapshot())).toEqual({
      kind: "own-film",
      film: snapshot().films[0],
    });
  });

  // E90: rated after the copy was saved, or never rated by this member.
  it("cannot show a film that is not in the copy", () => {
    expect(offlineView("/film/603", snapshot())).toEqual({
      kind: "online-only",
    });
  });

  it("treats every other page as needing a connection (R106)", () => {
    for (const path of ["/friends", "/search", "/members/x", "/film/abc"]) {
      expect(offlineView(path, snapshot())).toEqual({ kind: "online-only" });
    }
  });
});

describe("savedAtLabel: 'showing your films as of …'", () => {
  const zone = { locale: "en-AU", timeZone: "Australia/Sydney" };

  it("gives just the time for a copy from today", () => {
    expect(
      savedAtLabel(
        "2026-11-29T04:42:00Z",
        new Date("2026-11-29T09:00:00Z"),
        zone,
      ),
    ).toBe("3:42 pm");
  });

  it("adds the day for an older copy", () => {
    expect(
      savedAtLabel(
        "2026-11-27T04:42:00Z",
        new Date("2026-11-29T09:00:00Z"),
        zone,
      ),
    ).toBe("27 Nov, 3:42 pm");
  });
});
