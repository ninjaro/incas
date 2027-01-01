import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { freezeTime, unlockDemoAdmin } from "./helpers";

async function expectNoA11yViolations(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      targets: violation.nodes.map((node) => node.target.join(" ")),
    })),
  ).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await freezeTime(page);
});

test("primary public and admin surfaces pass automated WCAG checks", async ({ page }) => {
  for (const route of [
    "/", "/#/offers", "/#/offers/international-weekend", "/#/calendar", "/#/contact",
    "/#/about", "/#/about/working-groups", "/#/about/team-meetings", "/#/about/team", "/#/tandem",
  ]) {
    await page.goto(route);
    await page.locator(".shell-main").waitFor();
    await expectNoA11yViolations(page);
  }

  await page.goto("/#/about");
  await page.getByRole("button", { name: "Open submenu: Events" }).click();
  await expectNoA11yViolations(page);

  await page.goto("/#/contact?form=general");
  await expectNoA11yViolations(page);
  await page.goto("/#/contact?form=suggest-event");
  await expectNoA11yViolations(page);

  await unlockDemoAdmin(page, "demo-review");
  await page.goto("/#/about/team?previewTheme=spotlight");
  await expect(page.locator(".team-spotlight-row").first()).toBeVisible();
  await expectNoA11yViolations(page);

  await unlockDemoAdmin(page);
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: "Forms Inbox", exact: true }).click();
  await expectNoA11yViolations(page);
});

for (const width of [390, 560, 561, 1200]) test(`public grid dates, filters and keyboard dialog at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await unlockDemoAdmin(page, "demo-review");
  await page.evaluate(() => {
    window.location.hash = "/calendar?previewTheme=public-grid";
  });
  const eventDay = page.locator(".cal-cell.has-events").filter({ has: page.locator("span") }).first();
  const grid = page.locator(".cal-grid.is-public-grid");
  await expect(grid.locator(".cal-cell:visible")).toHaveCount(35);
  expect(await grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length)).toBe(7);
  const count = await grid.locator(".has-events").count();
  if (width <= 560) await page.locator(".cal-drop-toggle").click();
  await page.locator(".cal-filter:not(.is-all)").first().click();
  if (width <= 560) await page.keyboard.press("Escape");
  await expect.poll(() => grid.locator(".has-events").count()).toBeLessThan(count);
  const filtered = await grid.locator(".has-events").count();
  expect(filtered).toBeGreaterThan(0);
  await eventDay.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(eventDay).toBeFocused();
  await page.getByLabel("Year", { exact: true }).fill("2099");
  await expect(page).toHaveURL(/month=2099-/);
  await expect(grid.locator(".has-events")).toHaveCount(0);
  await page.getByRole("button", { name: "Today" }).click();
  await expect(grid.locator(".has-events")).toHaveCount(filtered);
  if (width <= 560) await page.locator(".cal-drop-toggle").click();
  await expect(page.locator(".cal-filter:not(.is-all)").first()).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Everything" }).click();
  await expect(grid.locator(".has-events")).toHaveCount(count);
});

test("field errors are associated with their controls", async ({ page }) => {
  await page.goto("/#/contact?form=general");
  await page.getByRole("button", { name: "Send message" }).click();
  const email = page.getByLabel("Email");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  const describedBy = await email.getAttribute("aria-describedby");
  expect(describedBy).toBeTruthy();
  await expect(page.locator(`#${describedBy}`)).toContainText("valid email");
});

test("Tandem step validation keeps the first error visible and focused", async ({ page }) => {
  await page.goto("/#/tandem");
  await expect(page.getByRole("button", { name: "3. Preferences" })).toBeDisabled();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await expect(page.getByLabel("First name")).toBeFocused();
  await expect(page.getByLabel("First name")).toHaveAttribute("aria-invalid", "true");
});

test("Contact selected and focused states remain semantically distinct", async ({ page }) => {
  await page.goto("/#/contact?form=general");
  const general = page.getByRole("link", { name: /General message/ });
  await expect(general).toHaveAttribute("aria-current", "page");
  await general.focus();
  await expect(general).toBeFocused();
  const outline = await general.evaluate((element) => getComputedStyle(element).outlineStyle);
  expect(outline).not.toBe("none");
});

test("dark appearance is public but minutes require authorization", async ({ page }) => {
  await page.goto("/#/wiki");
  await expect(page.locator(".wiki-content")).toHaveCount(0);
  await page.goto("/#/admin/minutes");
  await expect(page.getByRole("button", { name: "New minutes" })).toHaveCount(0);
  await page.locator(".color-scheme-toggle").first().click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await unlockDemoAdmin(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/#/admin/minutes");
  await page.getByRole("button", { name: "New minutes" }).click();
  await page.getByLabel("Title", { exact: true }).fill("July meeting");
  await page.getByRole("textbox", { name: "Minutes" }).fill("Agenda");
  await page.getByRole("button", { name: "Save for the team" }).click();
  await expect(page.getByRole("button", { name: "July meeting" })).toBeVisible();
  await page.goto("/#/admin/forms");
  await page.locator(".admin-content").waitFor();
  await expectNoA11yViolations(page);
  await page.goto("/#/calendar?previewTheme=public-grid");
  await page.locator(".is-public-grid .has-events").first().click();
  await expectNoA11yViolations(page);
});
