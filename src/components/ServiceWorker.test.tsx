// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ServiceWorker } from "./ServiceWorker";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function stubServiceWorkers() {
  const register = vi.fn().mockResolvedValue({});
  vi.stubGlobal("navigator", { ...navigator, serviceWorker: { register } });
  return register;
}

// T62 (R104): the component that installs public/sw.js.
describe("ServiceWorker", () => {
  it("installs the worker for the whole site in a production build", () => {
    vi.stubEnv("NODE_ENV", "production");
    const register = stubServiceWorkers();
    render(<ServiceWorker />);
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/" });
  });

  // While developing, a worker that keeps old files would hide changes.
  it("does nothing while developing", () => {
    vi.stubEnv("NODE_ENV", "development");
    const register = stubServiceWorkers();
    render(<ServiceWorker />);
    expect(register).not.toHaveBeenCalled();
  });

  it("does nothing in a browser without service workers", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubGlobal("navigator", {});
    expect(() => render(<ServiceWorker />)).not.toThrow();
  });

  it("draws nothing", () => {
    vi.stubEnv("NODE_ENV", "production");
    stubServiceWorkers();
    const { container } = render(<ServiceWorker />);
    expect(container.innerHTML).toBe("");
  });
});
