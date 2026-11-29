import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentMember } from "./member";

// NFR28 (design 29.3.2, task T53): who the visitor is, whether they are a
// member, and their profile, in ONE database call (current_member()).
//
// The database is replaced with a stand-in: getClaims answers with whatever
// claims the test sets, and the rpc records which function was called and
// answers with the test's row. from() fails the test if it is ever used,
// since a second query is exactly what T53 removes.
const mocks = vi.hoisted(() => ({
  claims: null as Record<string, unknown> | null,
  answer: { data: null, error: null } as { data: unknown; error: unknown },
  calls: [] as string[],
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () => ({
        data: mocks.claims ? { claims: mocks.claims } : null,
        error: null,
      }),
    },
    rpc(name: string) {
      mocks.calls.push(name);
      return { single: async () => mocks.answer };
    },
    from(table: string) {
      throw new Error(`Unexpected second query, on ${table}`);
    },
  }),
}));

const ID = "3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b";
const CLAIMS = {
  sub: ID,
  user_metadata: {
    full_name: "Sam Jones",
    avatar_url: "https://lh3.googleusercontent.com/a/sam",
  },
};

const row = (overrides: Record<string, unknown> = {}) => ({
  is_member: true,
  display_name: "Sam",
  picture_source: "upload",
  picture_version: 3,
  ...overrides,
});

beforeEach(() => {
  mocks.claims = CLAIMS;
  mocks.answer = { data: row(), error: null };
  mocks.calls = [];
});

describe("getCurrentMember (NFR28)", () => {
  it("returns nobody, without asking the database, when signed out", async () => {
    mocks.claims = null;
    expect(await getCurrentMember()).toBeNull();
    expect(mocks.calls).toEqual([]);
  });

  it("reads a member and their profile in one call", async () => {
    expect(await getCurrentMember()).toEqual({
      userId: ID,
      isMember: true,
      displayName: "Sam",
      suggestedName: "Sam Jones",
      pictureSource: "upload",
      pictureVersion: 3,
      googlePicture: "https://lh3.googleusercontent.com/a/sam",
    });
    expect(mocks.calls).toEqual(["current_member"]);
  });

  it("gives a member with no profile yet the defaults", async () => {
    mocks.answer = {
      data: row({
        display_name: null,
        picture_source: null,
        picture_version: null,
      }),
      error: null,
    };
    expect(await getCurrentMember()).toMatchObject({
      isMember: true,
      displayName: null,
      pictureSource: "google",
      pictureVersion: 0,
    });
  });

  it("gives a non-member no profile, even if one came back", async () => {
    mocks.answer = { data: row({ is_member: false }), error: null };
    expect(await getCurrentMember()).toMatchObject({
      userId: ID,
      isMember: false,
      displayName: null,
      pictureSource: "google",
      pictureVersion: 0,
    });
  });

  it("reads an unknown picture choice as the initial", async () => {
    mocks.answer = { data: row({ picture_source: "other" }), error: null };
    expect((await getCurrentMember())?.pictureSource).toBe("initial");
  });

  // A failed check is not "not a member": showing the error page is better
  // than wrongly treating a real member as a stranger.
  it("lets a database failure surface as an error", async () => {
    mocks.answer = { data: null, error: { message: "down" } };
    await expect(getCurrentMember()).rejects.toThrow(
      "Could not check membership.",
    );
  });
});
