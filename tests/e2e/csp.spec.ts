import { expect, test } from "@playwright/test";

// Signed in as E2E Alice (the default in playwright.config.ts).

// NFR29 (design 29.4, task T56): the content security policy runs in
// report-only mode first. A browser that would block something under it
// says so in its console ("[Report Only] Refused to …") and blocks nothing.
// This walks the main pages and fails on any such line, so the policy can
// later be enforced knowing normal use breaks nothing.
test("the report-only policy would block nothing on the main pages", async ({
  page,
}) => {
  const reports: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|\[Report Only\]/i.test(message.text())) {
      reports.push(message.text());
    }
  });

  // Check the headers arrived at all, on the first page.
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toBe(
    "frame-ancestors 'none'",
  );
  expect(response?.headers()["content-security-policy-report-only"]).toContain(
    "default-src 'self'",
  );

  // A film page with a TMDB poster and description: Heat (1995).
  for (const path of [
    "/friends",
    "/search",
    "/film/949",
    "/welcome",
    "/about",
  ]) {
    await page.goto(path);
    // Let pictures, fonts and the service worker load.
    await page.waitForLoadState("networkidle");
  }
  await page.goto("/search");
  await page.getByLabel("Search films").fill("Heat");
  await expect(
    page
      .getByRole("link")
      .filter({ hasText: /^\s*Heat\s*1995/ })
      .first(),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");

  expect(reports).toEqual([]);
});
