import { expect, test } from "@playwright/test";
import { freezeTime, unlockDemoAdmin } from "./helpers";

test("Tandem search retains selections and levels across locale, steps and keyboard navigation", async ({ page }) => {
  await freezeTime(page);
  await page.goto("/#/offers/language-tandem#page-form");
  await expect(page).toHaveURL(/#\/tandem$/);
  await page.getByLabel("First name").fill("Test");
  await page.getByLabel("Last name").fill("Visitor");
  await page.getByLabel("Email").fill("test@example.org");
  await page.getByLabel("Gender").selectOption("Female");
  await page.getByLabel("Planned departure date").fill("2030-01-01");
  await page.getByLabel("Country of origin").selectOption("PL");
  await page.getByRole("button", { name: "Continue" }).click();
  for (const [field, language] of [["offered", "German"], ["offered", "Spanish"], ["requested", "English"], ["requested", "French"]]) {
    const group = page.locator(".language-picker").filter({ has: page.locator("input[name=" + field + "Languages]") });
    await group.locator("input").fill(language);
    await group.getByRole("button", { name: language, exact: true }).click();
  }
  await page.getByLabel("German · Level").selectOption("5");
  await page.getByLabel("Spanish · Level").selectOption("4");
  await page.getByRole("button", { name: "DE", exact: true }).click();
  await expect(page.getByLabel("Deutsch · Niveau")).toHaveValue("5");
  await page.getByRole("button", { name: "Französisch entfernen" }).click();
  await page.getByRole("button", { name: "Zurück", exact: true }).click();
  await expect(page.locator("select[name=countryOfOrigin] option:checked")).toHaveText("Polen");
  await page.getByText("Weiter", { exact: true }).click();
  await expect(page.getByLabel("Spanisch · Niveau")).toHaveValue("4");
  await page.getByText("Weiter", { exact: true }).press("Enter");
  await expect(page.locator(".form-consent")).toBeVisible();
  await page.getByText("Anmeldung senden").click();
  await expect(page.getByText("Anmeldung eingegangen", { exact: false })).toBeVisible();
});

test("Café Lingua stays visible on an open home page until Berlin midnight", async ({ page }) => {
  await page.clock.install({ time: new Date("2027-01-12T18:59:00Z") });
  await page.goto("/");
  const first = page.locator(".ev-photo").first();
  await expect(first).toContainText("Café Lingua");
  await page.clock.fastForward(61_000);
  await expect(first).toContainText("Happening now");
  await expect(first).toContainText("Humboldt-Haus");
  await page.goto("/#/events");
  const cafe = page.locator(".poster").filter({ hasText: "Café Lingua" });
  await expect(cafe).toContainText("Happening now");
  await expect(cafe.locator(".poster-link")).toHaveAttribute("href", "#/offers/cafe-lingua");
  await cafe.locator(".poster-link").click();
  await expect(page.locator(".language-harbour li")).toHaveCount(4);
  await page.clock.fastForward(4 * 3_600_000);
  await expect(page.locator(".language-harbour li")).toHaveCount(2);
  await expect(page.locator(".content-page a[href*='cafe-lingua-2027-02-09']")).toBeVisible();
  await page.goto("/");
  await expect(first).toContainText("Bonn");
});

test("guests see the board, not the experimental recipe book, even with old links", async ({ page }) => {
  await freezeTime(page);
  const loaded: string[] = [];
  page.on("request", request => {
    if (request.url().includes("FoodFromEventsTab")) loaded.push(request.url());
  });
  await page.goto("/#/events#food");
  await expect(page.locator(".board .poster-link")).toHaveCount(10);
  await expect(page.locator(".section-links a")).toHaveCount(2);
  await page.getByRole("link", { name: "Register", exact: true }).click();
  await expect(page.locator('.site-nav-group-menu [aria-current="page"]')).toHaveText("Register for events");
  await page.goBack();
  await page.getByRole("link", { name: "Present a country" }).click();
  await expect(page).toHaveURL(/#\/suggest-event\?kind=country_evening$/);
  await expect(page.locator("main select").first()).toHaveValue("country_evening");
  await page.goto("/#/events/archive/egyptian-breakfast");
  await expect(page.locator(".rec-dishes")).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/Open the recipe|Download recipe/i);
  await page.goto("/#/admin/food");
  await expect(page.getByText(/This panel requires/)).toBeVisible();
  expect(loaded).toHaveLength(0);
  await unlockDemoAdmin(page, "demo-review");
  await page.goto("/#/admin/food");
  await expect(page.getByRole("heading", { name: "Recipe book · Experimental" })).toBeVisible();
  await expect(page.locator(".food-map")).toBeVisible();
});

test("calendar adapts to width and saves from details instead of the grid", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-01T10:00Z"));
  await page.goto("/#/calendar?month=2027-01");
  await expect(page.locator(".cal-chip[data-type=trip]")).toHaveAccessibleName(/International Weekend: Bonn/);
  await expect(page.locator(".cal-chip[data-type=trip] strong")).toHaveText("Bonn");
  await expect(page.locator(".cal-chip[data-type=trip] small")).toHaveText("Day trip");
  for (const width of [320, 390, 560, 561, 768]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator(".agenda-list")).toHaveCount(1);
    await expect(page.locator(".cal-grid")).toHaveCount(0);
    await expect(page.locator(".agenda-list")).toContainText("International Weekend: Bonn, Germany");
  }
  await page.setViewportSize({ width: 1363, height: 936 });
  await expect(page.locator(".agenda-list")).toHaveCount(0);
  await page.locator(".cal-chip[data-type=trip]").click();
  await expect(page.locator(".event-payment-notice")).toHaveCount(1);
  await expect(page.locator(".event-availability")).toHaveCount(1);
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save to calendar" }).click();
  expect((await file).suggestedFilename()).toContain("international-weekend");
});
