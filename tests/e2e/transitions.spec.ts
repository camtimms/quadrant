import { expect, test, type Page } from "@playwright/test";
import { submitScores } from "./support/rating";

// Signed in as E2E Alice (the default in playwright.config.ts).

// R110 (design 29.7, task T60): moving between pages fades, through the
// browser's View Transitions API; staying on a page (a filter) does not.
// A stand-in counts each time React asks the browser for a transition, so
// the test sees exactly when one starts. (How it LOOKS is checked by eye on
// the phone.)

/** Count calls to document.startViewTransition from page load on. */
async function countTransitions(page: Page) {
  await page.addInitScript(() => {
    const original = document.startViewTransition?.bind(document);
    if (!original) return;
    (window as unknown as { transitions: number }).transitions = 0;
    document.startViewTransition = ((...args: Parameters<typeof original>) => {
      (window as unknown as { transitions: number }).transitions += 1;
      return original(...args);
    }) as typeof document.startViewTransition;
  });
}

const transitions = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { transitions: number }).transitions,
  );

test("moving to another page fades; a filter on the same page does not", async ({
  page,
}) => {
  await countTransitions(page);
  const nav = page.getByRole("navigation", { name: "Main" });

  // A rating, so Friends' films has a film and its quarter chips are links.
  // Rocky (1976).
  await page.goto("/film/1366");
  await submitScores(page, { quality: 7, enjoyment: 8 }, "Save rating");

  await page.goto("/friends");
  // Let the page finish starting up first (see freshness.spec.ts).
  await page.waitForLoadState("networkidle");
  const before = await transitions(page);

  // Same address, new ?filter: no fade.
  const chips = page.getByRole("navigation", { name: "Filter by placement" });
  // A quarter's chip (the first chip, "All films", is plain /friends).
  const chip = chips.locator('a[href*="quarter="]').first();
  await chip.click();
  await expect(page).toHaveURL(/\/friends\?/);
  await page.waitForLoadState("networkidle");
  expect(await transitions(page)).toBe(before);

  // A new page: a fade.
  await nav.getByRole("link", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.getByLabel("Search films")).toBeVisible();
  expect(await transitions(page)).toBeGreaterThan(before);
});
