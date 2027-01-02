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

test("changing charts preserves the active registration and locking keeps the device preference", async ({ page }) => {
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
  await expect(page.getByRole("button", { name: "Lock admin" })).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator(".site-nav-menu-toggle").click();
  await page.locator(".site-nav .color-scheme-toggle").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
});

test("Café Lingua boats show only confirmed tables for the requested occurrence", async ({ page }) => {
  await unlockDemoAdmin(page);
  const harbour = page.locator(".language-harbour");
  const first = ["Polish", "Italian", "Japanese", "English"];
  await page.goto("/#/offers/cafe-lingua");
  await expect(harbour.locator("li")).toHaveText(first);
  await expect(harbour.locator('[data-flag="pennant"]')).toHaveCount(1);
  await expect(page.locator("main")).not.toContainText("@example.org");
  await expect(page.locator("main")).not.toContainText("Arabic");
  const boat = harbour.locator("img").first();
  await boat.scrollIntoViewIfNeeded();
  await boat.evaluate(el => el.decode());
  const day = await boat.getAttribute("src");
  await page.locator(".color-scheme-toggle").first().click();
  await expect(boat).not.toHaveAttribute("src", day!);
  await page.setViewportSize({ width: 320, height: 760 });
  await boat.scrollIntoViewIfNeeded();
  await boat.evaluate(el => el.decode());
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);

  await page.goto("/#/events/cafe-lingua-2026-08-11");
  await expect(harbour.locator("li")).toHaveText(["French", "German"]);
  await page.goto("/#/events/cafe-lingua-2026-09-08");
  await expect(page.getByText("No registration needed to attend.")).toBeVisible();
  await expect(page.locator("summary").filter({ hasText: "Tutor a language table" })).toBeVisible();
  await expect(harbour).toHaveCount(0);
  await page.goto("/#/admin/cafe-tutors");
  const table = page.locator(".admin-content .card").first();
  await expect(table.locator("h2")).toContainText("4/6");
  await table.locator("p").filter({ hasText: "Arabic" }).getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(table.locator("h2")).toContainText("5/6");
  await page.goto("/#/offers/cafe-lingua");
  await expect(harbour.locator("li")).toHaveText([...first, "Arabic"]);
  await page.goto("/#/admin/cafe-tutors");
  await table.locator("p").filter({ hasText: "Arabic" }).getByRole("button").click();
  await expect(table.locator("h2")).toContainText("4/6");
  await page.goto("/#/events/cafe-lingua-2026-07-14");
  await expect(harbour.locator("li")).toHaveText(first);
});
