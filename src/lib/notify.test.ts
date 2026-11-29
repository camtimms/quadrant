// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";

// R111, E92 (design 29.7, task T59): the short messages after a save, and
// what happens when the server cannot be reached at all.

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import {
  attempt,
  FAILURE_DURATION_MS,
  notify,
  SAVED_DURATION_MS,
  unreachableMessage,
} from "./notify";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("notify (R111)", () => {
  it("says a save worked, briefly", () => {
    notify.saved("Rating deleted");
    expect(toast.success).toHaveBeenCalledWith("Rating deleted", {
      duration: SAVED_DURATION_MS,
    });
  });

  // Longer, because a failure may ask the member to do something.
  it("says a save failed, for longer", () => {
    notify.failed("Couldn't save — try again");
    expect(toast.error).toHaveBeenCalledWith("Couldn't save — try again", {
      duration: FAILURE_DURATION_MS,
    });
    expect(FAILURE_DURATION_MS).toBeGreaterThan(SAVED_DURATION_MS);
  });
});

describe("unreachableMessage (E92)", () => {
  it("says so when the phone is offline", () => {
    expect(unreachableMessage(false)).toBe("Couldn't save — you're offline");
  });

  it("names what failed, when it was not a save", () => {
    expect(unreachableMessage(false, "delete")).toBe(
      "Couldn't delete — you're offline",
    );
  });

  it("asks for another go when it is online but the server did not answer", () => {
    expect(unreachableMessage(true)).toBe("Couldn't save — try again");
  });
});

describe("attempt (E92)", () => {
  const fallback = (message: string) => ({ status: "error", message });

  it("hands back the action's own answer when it is reached", async () => {
    const answer = { status: "ok" };
    expect(await attempt(async () => answer, fallback)).toBe(answer);
  });

  // A dropped connection makes the call THROW, which would otherwise
  // replace the whole page with the error page and lose what was typed.
  it("turns a call that never arrived into an ordinary failed answer", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const result = await attempt(async () => {
      throw new TypeError("Failed to fetch");
    }, fallback);
    expect(result).toEqual({
      status: "error",
      message: "Couldn't save — you're offline",
    });
    online.mockRestore();
  });

  it("words the message for what was being done", async () => {
    const result = await attempt(
      async () => {
        throw new TypeError("Failed to fetch");
      },
      fallback,
      "delete",
    );
    expect(result.message).toBe("Couldn't delete — try again");
  });

  it("does not show a message itself: the caller decides", async () => {
    await attempt(async () => {
      throw new TypeError("Failed to fetch");
    }, fallback);
    expect(toast.error).not.toHaveBeenCalled();
  });

  // Next.js's own signals (a redirect after saving, "not found") are thrown
  // too, and must reach Next.js untouched.
  it("lets Next.js's redirect signal through", async () => {
    const redirect = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/;307;",
    });
    await expect(
      attempt(async () => {
        throw redirect;
      }, fallback),
    ).rejects.toBe(redirect);
  });
});
