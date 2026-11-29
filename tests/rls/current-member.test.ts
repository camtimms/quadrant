import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createTestUser,
  removeAllTestData,
  signedOutClient,
  type TestUser,
} from "./helpers";

/**
 * Access-control tests for current_member() (NFR28, design 29.3.2, task
 * T53): the member check in one call must never tell anyone more than the
 * two calls it replaces did.
 *
 * The cast:
 *  - alice is an invited member with a profile;
 *  - carol is an invited member who has not made a profile yet;
 *  - mallory has an account but was never invited;
 *  - a signed-out visitor has nothing but the public key.
 */
let alice: TestUser;
let carol: TestUser;
let mallory: TestUser;

beforeAll(async () => {
  await removeAllTestData();
  [alice, carol, mallory] = await Promise.all([
    createTestUser("alice"),
    createTestUser("carol"),
    createTestUser("mallory", { invited: false }),
  ]);
  const { error } = await alice.client.from("profiles").insert({
    id: alice.id,
    display_name: "Alice",
    picture_source: "initial",
  });
  if (error) throw error;
});

afterAll(async () => {
  await removeAllTestData();
});

describe("current_member()", () => {
  it("gives a member their own profile in one row", async () => {
    const { data, error } = await alice.client.rpc("current_member");
    expect(error).toBeNull();
    expect(data).toEqual([
      {
        is_member: true,
        display_name: "Alice",
        picture_source: "initial",
        picture_version: 0,
      },
    ]);
  });

  it("gives a member with no profile yet one row of nulls", async () => {
    const { data, error } = await carol.client.rpc("current_member");
    expect(error).toBeNull();
    expect(data).toEqual([
      {
        is_member: true,
        display_name: null,
        picture_source: null,
        picture_version: null,
      },
    ]);
  });

  it("tells a non-member only that they are not a member", async () => {
    const { data, error } = await mallory.client.rpc("current_member");
    expect(error).toBeNull();
    expect(data).toEqual([
      {
        is_member: false,
        display_name: null,
        picture_source: null,
        picture_version: null,
      },
    ]);
  });

  it("refuses a signed-out visitor", async () => {
    const { data, error } = await signedOutClient().rpc("current_member");
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });
});
