import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

// T62 (R104, E89, design 29.8): the service worker is a plain script in
// public/sw.js, run by the phone's browser, not by Next.js. These tests run
// the real file with stand-ins for the browser's worker features, so what is
// tested is exactly what phones get.

type Listener = (event: FakeEvent) => void;
type FakeEvent = {
  request?: FakeRequest;
  respondWith?: (response: Promise<Response>) => void;
  waitUntil?: (work: Promise<unknown>) => void;
};
type FakeRequest = { method: string; url: string; mode: string };

const ORIGIN = "https://quadrant.example";

/** A tiny in-memory stand-in for the browser's Cache Storage. */
function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    const key = (r: string | FakeRequest) =>
      new URL(typeof r === "string" ? r : r.url, ORIGIN).href;
    return {
      match: async (r: string | FakeRequest) => store.get(key(r))?.clone(),
      put: async (r: string | FakeRequest, response: Response) => {
        store.set(key(r), response);
      },
      keys: async () => [...store.keys()].map((url) => ({ url })),
      delete: async (r: string | { url: string }) =>
        store.delete(key(typeof r === "string" ? r : r.url)),
    };
  };
  return {
    stores,
    api: {
      open,
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
      match: async (r: string) => {
        for (const store of stores.values()) {
          const hit = store.get(new URL(r, ORIGIN).href);
          if (hit) return hit.clone();
        }
        return undefined;
      },
    },
  };
}

function loadWorker() {
  const listeners: Record<string, Listener> = {};
  const caches = fakeCaches();
  const fetchMock = vi.fn<typeof fetch>();
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, listener: Listener) => {
      listeners[type] = listener;
    },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
    quadrantRules: undefined as unknown as {
      strategyFor: (request: FakeRequest, origin: string) => string;
      staticAssetsIn: (html: string) => string[];
    },
  };
  const code = readFileSync(
    path.join(process.cwd(), "public", "sw.js"),
    "utf8",
  );
  // Run the file as the browser would, with our stand-ins as its globals.
  new Function("self", "caches", "fetch", "Response", code)(
    self,
    caches.api,
    fetchMock,
    Response,
  );
  return { self, listeners, caches, fetchMock };
}

/** Send a request through the worker's fetch listener. */
async function through(
  worker: ReturnType<typeof loadWorker>,
  request: FakeRequest,
): Promise<Response | "not handled"> {
  let answer: Promise<Response> | undefined;
  worker.listeners.fetch({
    request,
    respondWith: (response) => {
      answer = response;
    },
  });
  return answer ? await answer : "not handled";
}

const page = (p: string): FakeRequest => ({
  method: "GET",
  url: `${ORIGIN}${p}`,
  mode: "navigate",
});
const POSTER: FakeRequest = {
  method: "GET",
  url: "https://image.tmdb.org/t/p/w185/abc.jpg",
  mode: "no-cors",
};

let worker: ReturnType<typeof loadWorker>;
beforeEach(() => {
  worker = loadWorker();
});

describe("which requests the worker handles", () => {
  const strategy = (request: FakeRequest) =>
    worker.self.quadrantRules.strategyFor(request, ORIGIN);

  it("handles opening a page of ours", () => {
    expect(strategy(page("/film/603"))).toBe("page");
  });

  it("handles our build's fixed files", () => {
    expect(
      strategy({
        method: "GET",
        url: `${ORIGIN}/_next/static/chunks/app-1a2b.js`,
        mode: "no-cors",
      }),
    ).toBe("static");
  });

  it("handles TMDB posters", () => {
    expect(strategy(POSTER)).toBe("poster");
  });

  // Design 29.8 (d): no private data is ever stored by the worker.
  it.each([
    ["page data fetched inside the app", `${ORIGIN}/film/603?_rsc=xyz`, "cors"],
    ["our search API", `${ORIGIN}/api/search?q=alien`, "cors"],
    ["a member's uploaded picture", `${ORIGIN}/api/avatar/1?v=2`, "no-cors"],
    ["the database", "https://abc.supabase.co/rest/v1/ratings", "cors"],
    ["another site's page", "https://example.org/", "navigate"],
  ])("leaves alone %s", (_what, url, mode) => {
    expect(strategy({ method: "GET", url, mode })).toBe("pass");
  });

  it("leaves alone anything that is not a GET (saving a rating)", () => {
    expect(strategy({ ...page("/film/603"), method: "POST" })).toBe("pass");
  });
});

describe("opening a page", () => {
  it("goes to the network when there is a connection, and stores nothing", async () => {
    worker.fetchMock.mockResolvedValue(new Response("live page"));
    const answer = await through(worker, page("/"));
    expect(await (answer as Response).text()).toBe("live page");
    expect(await worker.caches.api.match("/")).toBeUndefined();
  });

  it("shows the saved offline page when there is no connection (E89)", async () => {
    const shell = await worker.caches.api.open("quadrant-shell-2");
    await shell.put("/offline", new Response("offline page"));
    worker.fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const answer = await through(worker, page("/film/603"));
    expect(await (answer as Response).text()).toBe("offline page");
  });

  it("passes an error page from the server through unchanged", async () => {
    worker.fetchMock.mockResolvedValue(new Response("oops", { status: 500 }));
    const answer = (await through(worker, page("/"))) as Response;
    expect(answer.status).toBe(500);
  });
});

describe("posters", () => {
  it("are kept after the first load and then served without the network", async () => {
    worker.fetchMock.mockResolvedValue(new Response("jpeg"));
    await through(worker, POSTER);
    worker.fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const again = await through(worker, POSTER);
    expect(await (again as Response).text()).toBe("jpeg");
  });

  it("are asked for with CORS, so the stored copy is readable and small", async () => {
    worker.fetchMock.mockResolvedValue(new Response("jpeg"));
    await through(worker, POSTER);
    const asked = worker.fetchMock.mock.calls[0][0] as Request;
    expect(asked.mode).toBe("cors");
    expect(asked.credentials).toBe("omit");
  });

  it("keep at most 300", async () => {
    worker.fetchMock.mockImplementation(async () => new Response("jpeg"));
    for (let i = 0; i < 305; i++) {
      await through(worker, { ...POSTER, url: `${POSTER.url}?n=${i}` });
    }
    expect(worker.caches.stores.get("quadrant-posters")!.size).toBe(300);
    // The oldest go first.
    expect(
      worker.caches.stores.get("quadrant-posters")!.has(`${POSTER.url}?n=0`),
    ).toBe(false);
  });
});

describe("finding the offline page's own files", () => {
  it("lists each of our fixed files the page refers to, once", () => {
    const html = `<link href="/_next/static/css/a1.css" rel="stylesheet">
      <script src="/_next/static/chunks/b2.js"></script>
      <script src="/_next/static/chunks/b2.js"></script>
      <script>self.__next_f.push("/_next/static/chunks/c3.js")</script>
      <img src="https://image.tmdb.org/t/p/w92/x.jpg">`;
    expect(worker.self.quadrantRules.staticAssetsIn(html)).toEqual([
      "/_next/static/css/a1.css",
      "/_next/static/chunks/b2.js",
      "/_next/static/chunks/c3.js",
    ]);
  });
});
