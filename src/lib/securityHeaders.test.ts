import { describe, expect, it } from "vitest";
import { securityHeaders } from "./securityHeaders";

// NFR29 (design 29.4, task T56): the headers sent with every response.

const SUPABASE = "https://abcdefghijklmnop.supabase.co";

const headers = (isDev = false) =>
  new Map(
    securityHeaders({ supabaseUrl: SUPABASE, isDev }).map((h) => [
      h.key,
      h.value,
    ]),
  );

/** The policy's rules as { "img-src": ["'self'", …], … }. */
function directives(policy: string): Record<string, string[]> {
  return Object.fromEntries(
    policy
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [name, ...values] = part.split(/\s+/);
        return [name, values];
      }),
  );
}

describe("securityHeaders (NFR29)", () => {
  it("stops the browser guessing a file's type", () => {
    expect(headers().get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("tells other sites only which site a visitor came from", () => {
    expect(headers().get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
  });

  it("turns off camera, microphone and location", () => {
    expect(headers().get("Permissions-Policy")).toBe(
      "camera=(), microphone=(), geolocation=()",
    );
  });

  // Enforced from day one: nothing legitimate ever puts the app in a frame.
  it("refuses to be shown inside another site's frame", () => {
    expect(headers().get("Content-Security-Policy")).toBe(
      "frame-ancestors 'none'",
    );
  });

  describe("the report-only policy", () => {
    const policy = () =>
      directives(headers().get("Content-Security-Policy-Report-Only")!);

    it("is report-only: the full policy is not enforced yet", () => {
      expect(headers().get("Content-Security-Policy")).not.toContain(
        "script-src",
      );
      expect(policy()["default-src"]).toEqual(["'self'"]);
    });

    it("allows only the app's own scripts, plus Next.js's inline ones", () => {
      expect(policy()["script-src"]).toEqual(["'self'", "'unsafe-inline'"]);
    });

    // A hash would make browsers ignore 'unsafe-inline' (CSP level 2), and
    // so block Next.js's own inline scripts.
    it("lists no script hashes", () => {
      expect(policy()["script-src"].join(" ")).not.toMatch(/sha256-/);
    });

    it("allows eval only while developing (React's dev tools need it)", () => {
      expect(
        directives(headers(true).get("Content-Security-Policy-Report-Only")!)[
          "script-src"
        ],
      ).toContain("'unsafe-eval'");
      expect(policy()["script-src"]).not.toContain("'unsafe-eval'");
    });

    it("allows pictures from TMDB, Google and the picture cropper", () => {
      expect(policy()["img-src"]).toEqual([
        "'self'",
        "data:",
        "blob:",
        "https://image.tmdb.org",
        "https://*.googleusercontent.com",
      ]);
    });

    it("lets the browser talk only to the app itself", () => {
      expect(policy()["connect-src"]).toEqual(["'self'"]);
    });

    // Signing in without JavaScript is a real form post that is redirected
    // to Supabase and then to Google; form-action covers those hops.
    it("lets forms go to the app and on through sign-in", () => {
      expect(policy()["form-action"]).toEqual([
        "'self'",
        SUPABASE,
        "https://accounts.google.com",
      ]);
    });

    it("leaves out a missing Supabase address rather than an empty one", () => {
      const bare = securityHeaders({ supabaseUrl: "", isDev: false }).find(
        (h) => h.key === "Content-Security-Policy-Report-Only",
      )!.value;
      expect(directives(bare)["form-action"]).toEqual([
        "'self'",
        "https://accounts.google.com",
      ]);
    });

    it("shuts the doors nothing here uses", () => {
      expect(policy()["object-src"]).toEqual(["'none'"]);
      expect(policy()["base-uri"]).toEqual(["'self'"]);
      expect(policy()["frame-ancestors"]).toEqual(["'none'"]);
      expect(policy()["worker-src"]).toEqual(["'self'"]);
    });
  });
});
