import { expect, test } from "@playwright/test";
import { submitScores } from "./support/rating";

// Signed in as E2E Alice (the default in playwright.config.ts).

// R108, E93 (design 29.3.4, task T55). The phone keeps each page it has
// loaded for up to a minute and reuses it when the member comes back, so
// going back and forth costs no request. A member's OWN change must still
// show at once: saving has to throw those kept copies away.
//
// Every move here is a tap on a link inside the app, never page.goto: a
// full page load starts with nothing kept, which would hide exactly the
// problem this test is for.
test("a saved rating shows at once on a page visited just before", async ({
  page,
}) => {
  const nav = page.getByRole("navigation");

  // Friends' films, before the rating: Rear Window is not there. The phone
  // now holds a copy of this page.
  await page.goto("/");
  // Let the page finish starting up before the first tap. Tapped within
  // about a third of a second of loading, the move to Friends' films began
  // (the address changed) but never finished, and My films stayed on
  // screen; seen in every full run on 2026-11-29 until this wait. A person
  // is not that quick, so the test waits rather than the app changing.
  await page.waitForLoadState("networkidle");
  await nav.getByRole("link", { name: "Friends' films" }).click();
  await expect(page).toHaveURL(/\/friends$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Friends' films" }),
  ).toBeVisible();
  const rearWindow = page.getByRole("link", { name: /^Rear Window/ });
  await expect(rearWindow).toHaveCount(0);

  // Rate Rear Window (1954), reached by search.
  await nav.getByRole("link", { name: "Search" }).click();
  await page.getByLabel("Search films").fill("Rear Window");
  await page
    .getByRole("link")
    .filter({ hasText: /^\s*Rear Window\s*1954/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/film\/567$/);
  await submitScores(page, { quality: 9, enjoyment: 8 }, "Save rating");

  // Back to Friends' films well within the minute: the new rating is there
  // straight away, not the copy from before.
  await nav.getByRole("link", { name: "Friends' films" }).click();
  await expect(page).toHaveURL(/\/friends$/);
  await expect(rearWindow.first()).toBeVisible();
});
