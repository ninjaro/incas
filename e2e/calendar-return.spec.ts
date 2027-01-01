import { expect, test } from "@playwright/test";
import { freezeTime, unlockDemoAdmin } from "./helpers";

test.beforeEach(async ({ page }) => {
  await freezeTime(page);
});

test("calendar filters survive navigation, month changes, empty months and preview links", async ({ page }) => {
  await unlockDemoAdmin(page);
  await page.goto("/#/calendar?month=2026-08&previewTheme=month");
  const lingua = page.getByRole("button", { name: "Café Lingua" });
  await lingua.click();
  const chip = page.locator(".cal-chip");
  await expect(chip).toHaveCount(1);
  const filtered = page.url();
  await chip.click();
  await expect(page.locator(".back-link")).toHaveAttribute("href", new URL(filtered).hash);
  await page.goBack();
  await expect(lingua).toHaveAttribute("aria-pressed", "true");
  await chip.click();
  await page.getByRole("link", { name: "Back to calendar" }).click();
  await expect(page).toHaveURL(filtered);
  await expect(lingua).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(chip).toHaveAttribute("href", "#/events/cafe-lingua-2026-09-08");
  await page.getByLabel("Year", { exact: true }).fill("2099");
  await expect(chip).toHaveCount(0);
  await expect(lingua).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Everything" }).click();
  await expect(page).toHaveURL(/month=2099-09&previewTheme=month$/);
  await page.goto("/#/events/cafe-lingua-2026-08-11");
  await expect(page.locator(".back-link")).toHaveAttribute("href", "#/calendar?month=2026-08");
});

test("authored links have native tab destinations and titles follow history and locale", async ({ page, context }) => {
  await page.goto("/#/offers/cafe-lingua");
  const link = page.getByRole("link", { name: "event calendar", exact: true });
  await expect(link).toHaveAttribute("href", "#/calendar");
  for (const options of [{ button: "middle" as const }, { modifiers: ["Control" as const] }]) {
    const [tab] = await Promise.all([context.waitForEvent("page"), link.click(options)]);
    await expect(tab).toHaveTitle("INCAS · Calendar");
    await tab.close();
  }
  await link.click();
  await expect(page).toHaveTitle("INCAS · Calendar");
  await page.goto("/#/events/archive?e=cafe-lingua");
  await expect(page).toHaveTitle(/Café Lingua/);
  await page.getByRole("link", { name: "Join us", exact: true }).first().click();
  await expect(page).toHaveTitle("INCAS · Join us");
  await page.getByRole("button", { name: "DE", exact: true }).click();
  await expect(page).toHaveTitle("INCAS · Mitmachen");
  await page.goBack();
  await expect(page).toHaveTitle(/Café Lingua Archiv/);
});

test("@mobile privacy targets clear the sticky menu, and the breakfast form is labelled", async ({ page }) => {
  for (const id of ["event-registration", "tandem"]) {
    await page.goto("/#/privacy#" + id);
    const target = page.locator("#" + id);
    await expect(target).toBeInViewport();
    await expect.poll(() => target.evaluate(el =>
      el.getBoundingClientRect().top - document.querySelector(".site-nav")!.getBoundingClientRect().bottom
    )).toBeGreaterThan(0);
  }
  await page.goto("/#/offers/international-breakfast");
  await expect(page.locator(".content-page a[href*='/events/international-breakfast-']")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Suggest a breakfast" })).toBeVisible();
  await expect(page.locator("#page-form select").first()).toHaveValue("breakfast");
});

test("terms follow the locale without clearing either registration form", async ({ page }) => {
  for (const [slug, english, german] of [
    ["international-weekend-2026-07-18", "non-refundable", "nicht erstattungsfähig"],
    ["international-breakfast-2026-08-01", "on arrival", "bei deiner Ankunft"],
  ]) {
    for (const route of ["/events/" + slug, "/events?event=" + slug + "#register"]) {
      await page.goto("/#" + route);
      const notice = page.locator(".event-registration .event-payment-notice");
      await expect(notice).toContainText(english);
      await page.getByLabel("First name").fill("Visitor");
      await page.getByRole("button", { name: "DE", exact: true }).click();
      await expect(notice).toContainText(german);
      await expect(page.getByLabel("Vorname")).toHaveValue("Visitor");
      await page.getByRole("button", { name: "EN", exact: true }).click();
      await expect(notice).toContainText(english);
    }
  }
});
