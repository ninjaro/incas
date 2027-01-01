import { expect, test } from "@playwright/test";

import { freezeTime, unlockDemoAdmin } from "./helpers";

test.beforeEach(async ({ page }) => {
  await freezeTime(page);
});

test("the atlas follows the document without intercepting interaction or retaining a long bitmap", async ({ page }) => {
  await page.goto("/#/offers");
  const atlas = page.locator(".atlas");
  await expect(atlas).toHaveAttribute("aria-hidden", "true");
  await expect(atlas).toHaveCSS("pointer-events", "none");
  const first = atlas.locator("canvas").first();
  await expect.poll(() => first.evaluate(el => el.width)).toBeGreaterThan(0);

  const original = await first.evaluate(el => el.toDataURL());
  // Exercise late-arriving content without relying on the number of demo events.
  await page.locator("main").evaluate(el => { el.style.minHeight = "12000px"; });
  await expect.poll(() => atlas.locator("canvas").count()).toBeGreaterThan(10);
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect.poll(() => first.evaluate(el => el.width)).toBe(0);
  await expect.poll(() => atlas.locator('canvas:not([width="0"])').count()).toBeGreaterThan(0);
  expect(await atlas.locator('canvas:not([width="0"])').count()).toBeLessThan(5);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.getByRole("button", { name: "DE" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect.poll(() => first.evaluate((el, png) => el.toDataURL() === png, original)).toBe(true);
  await page.setViewportSize({ width: 320, height: 760 });
  await expect.poll(() => first.evaluate(el => el.width)).toBe(320);
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
});

test("changing charts preserves the active registration and locking restores day", async ({ page }) => {
  await unlockDemoAdmin(page);
  await page.goto("/#/events#register");
  const picker = page.locator(".letter-sheet select").first();
  await picker.selectOption({ index: 1 });
  const field = page.getByLabel("First name");
  await field.fill("Atlas");
  const top = await page.evaluate(() => window.scrollY);
  // Programmatic activation leaves keyboard focus in the field.
  await page.locator(".color-scheme-toggle").first().evaluate(button => button.click());
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("Atlas");
  expect(await page.evaluate(() => window.scrollY)).toBe(top);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/admin");
  await expect(page.locator(".admin-sidenav a").first()).toBeVisible();
  expect(await page.locator(".admin-sidenav a").evaluateAll(links =>
    links.every(link => link.scrollWidth <= link.clientWidth),
  )).toBe(true);
  await page.getByRole("button", { name: "Lock admin" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".color-scheme-toggle")).toHaveCount(0);
});

test("Café Lingua boats show only confirmed tables for the requested occurrence", async ({ page }) => {
  await unlockDemoAdmin(page);
  const harbour = page.locator(".language-harbour");
  const dates = [["2026-07-14", "English"], ["2026-08-11", "Polish"]];
  for (const [date, language] of dates) {
    await page.goto("/#/events/cafe-lingua-" + date);
    await page.locator("summary").filter({ hasText: "Tutor a language table" }).click();
    await expect(harbour).toHaveCount(0);
    await page.locator('input[name="email"]').fill("synthetic@example.org");
    await page.locator('input[name="language"]').fill(language);
    await page.locator('input[name="fluent"]').check();
    await page.getByRole("button", { name: "Offer to tutor" }).click();
    await expect(page.getByText(/contact you by email/)).toBeVisible();
    await page.goto("/#/admin/cafe-tutors");
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(page.getByText(language, { exact: true }).locator("..").getByRole("button")).toHaveText("Undo confirmation");
    await page.goto("/#/events/cafe-lingua-" + date);
    await expect(harbour).toHaveText(language);
  }

  await expect(harbour.locator(".harbour-flag")).toHaveAttribute("data-flag", "pl");
  await page.goto("/#/offers/cafe-lingua");
  await expect(harbour).toHaveText("English");
  await expect(harbour.locator(".harbour-flag")).toHaveAttribute("data-flag", "pennant");
  const boat = harbour.locator("img");
  await boat.scrollIntoViewIfNeeded();
  await boat.evaluate(el => el.decode());
  const day = await boat.getAttribute("src");
  await page.locator(".color-scheme-toggle").first().click();
  await expect(boat).not.toHaveAttribute("src", day!);
  await page.setViewportSize({ width: 320, height: 760 });
  await boat.scrollIntoViewIfNeeded();
  await boat.evaluate(el => el.decode());
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
});
