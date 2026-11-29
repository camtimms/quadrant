// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

// R110, E95 (design 29.7, task T60): the fade between pages.

const where = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => where.pathname }));

import { PageTransition } from "./PageTransition";

afterEach(cleanup);

/** Something with its own state, to see whether it was swapped or kept. */
function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>count {count}</button>;
}

const page = () => (
  <PageTransition>
    <Counter />
  </PageTransition>
);

describe("PageTransition (R110)", () => {
  // A new address means a new page: the old one leaves and the new one
  // arrives, which is what the browser fades between.
  it("swaps the content when the page address changes", () => {
    where.pathname = "/";
    const { rerender } = render(page());
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button").textContent).toBe("count 1");

    where.pathname = "/friends";
    act(() => rerender(page()));

    expect(screen.getByRole("button").textContent).toBe("count 0");
  });

  // A filter, a sort, or the redraw after a like keeps the address, so the
  // page is kept as it is and nothing fades.
  it("keeps the content when the address stays the same", () => {
    where.pathname = "/";
    const { rerender } = render(page());
    fireEvent.click(screen.getByRole("button"));

    act(() => rerender(page()));

    expect(screen.getByRole("button").textContent).toBe("count 1");
  });
});
