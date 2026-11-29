import { expect, test } from "@playwright/test";
import { submitScores } from "./support/rating";

// Signed in as E2E Alice (the default in playwright.config.ts).

// R105, R106 (design 29.8, task T63): with no connection, My films and the
// member's own film pages still open, from the copy kept on the phone, and
// other pages say they need a connection. This runs the real service
// worker in a production build, then cuts the browser's connection.

/** The Godfather Part II (1974): not used by any other test. */
const GODFATHER_II = 240;

test("My films and an own film page still open with no connection", async ({
  page,
  context,
}) => {
  // Online: rate a film, then open My films, which saves the copy.
  await page.goto(`/film/${GODFATHER_II}`);
  await submitScores(page, { quality: 9, enjoyment: 8 }, "Save rating");
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: /^The Godfather Part II/ }).first(),
  ).toBeVisible();
  // Wait for the service worker to be installed and in charge, with the
  // offline page saved.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForLoadState("networkidle");

  await context.setOffline(true);

  // My films, from the copy.
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("My films");
  await expect(
    page.getByText(/You're offline — showing your films as of/),
  ).toBeVisible();

  // Tap the film: a full page load (the phone is offline), answered by the
  // worker with the offline page, which shows the film from the copy.
  await page
    .getByRole("link", { name: /^The Godfather Part II/ })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/film/${GODFATHER_II}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "The Godfather Part II",
  );
  await expect(
    page.getByText("Quality 9 · Enjoyment 8 · Masterpieces"),
  ).toBeVisible();

  // Friends' films needs a connection (R106).
  await page.goto("/friends");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "You're offline",
  );
  await expect(
    page.getByText("Friends' films need a connection."),
  ).toBeVisible();

  await context.setOffline(false);
});
