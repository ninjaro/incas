import { expect, test } from "@playwright/test";
import { freezeTime, unlockDemoAdmin } from "./helpers";

test.beforeEach(async ({ page }) => {
  await freezeTime(page);
});

test("restricted roles match in the navigation and dashboard, combine and lock", async ({ page }) => {
  await page.goto("/#/admin");
  await expect(page.getByRole("button", { name: "Unlock" })).toBeInViewport();
  await expect(page.locator(".admin-sidenav")).toHaveCount(0);
  for (const [key, title] of [
    ["demo-forms-triage", "Forms Inbox"], ["demo-karaoke", "Karaoke Queue"],
    ["demo-review", "Recipe book · Experimental"], ["demo-tandem-blind", "Language Tandem"],
    ["demo-checkin", "Event Registrations"],
  ]) {
    await unlockDemoAdmin(page, key);
    await expect(page.locator(".admin-shortcuts a")).toHaveText([title]);
    await expect(page.locator(".admin-sidenav a")).toHaveText(["Dashboard", title]);
    if (key !== "demo-checkin") {
      await page.getByRole("button", { name: "Lock admin" }).click();
      await expect(page.locator(".admin-sidenav")).toHaveCount(0);
    }
  }
  await page.locator(".admin-access > summary").click();
  await page.getByLabel("Access key", { exact: true }).fill("demo-forms-triage");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.locator(".admin-shortcuts a")).toHaveText(["Event Registrations", "Forms Inbox"]);
  await page.locator(".admin-shortcuts a").first().click();
  await page.getByLabel("Search registrations").fill("Alex");
  await expect(page.locator("tbody")).toContainText("Alex Example");
  await expect(page.locator("tbody")).not.toContainText("@example.org");
  await expect(page.locator("tbody details")).toHaveCount(0);
  await page.getByRole("button", { name: "Lock admin" }).click();
  await page.goto("/#/admin/registrations");
  await expect(page.getByText(/This panel requires/)).toBeVisible();
  await expect(page.locator("tbody")).toHaveCount(0);
});

test("minutes guard title, text, file changes and clear private drafts on lock", async ({ page }) => {
  await unlockDemoAdmin(page);
  await page.getByRole("link", { name: "Start minutes" }).click();
  const title = page.getByLabel("Title", { exact: true });
  const body = page.getByRole("textbox", { name: "Minutes" });
  const dialog = page.getByRole("alertdialog");
  await title.fill("Working notes");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(dialog.getByRole("button", { name: "Discard", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(title).toHaveValue("Working notes");
  await page.locator(".wiki-main-card").getByRole("button", { name: "Cancel" }).click();
  await dialog.getByText("Discard", { exact: true }).click();
  await page.getByRole("button", { name: "New minutes" }).click();
  await body.fill("Private agenda");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(body).toHaveText("Private agenda");
  await title.fill("Saved meeting");
  await page.getByRole("button", { name: "Save for the team" }).click();
  await expect(page.getByRole("button", { name: "Saved meeting" })).toBeVisible();
  await page.getByRole("link", { name: "Dashboard" }).click();
  await page.getByRole("link", { name: "Latest: Saved meeting" }).click();
  await expect(body).toHaveText("Private agenda");
  await page.locator('input[type="file"]').setInputFiles({
    name: "sample.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4"),
  });
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(dialog.getByRole("button", { name: "Discard", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await body.fill("Must disappear");
  await page.getByRole("button", { name: "Lock admin" }).click();
  await expect(page.locator(".admin-shell")).toHaveCount(0);
  await unlockDemoAdmin(page);
  await page.getByRole("link", { name: "Start minutes" }).click();
  await expect(body).toHaveText("");
  await expect(title).not.toHaveValue("Working notes");
});

test("registration details are accessible in both views; queue changes reset filters", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-02T10:00:00Z"));
  await unlockDemoAdmin(page);
  await page.goto("/#/admin/registrations");
  const heading = page.locator(".queue-title");
  await expect(heading).toContainText("International Breakfast");
  await expect(page.locator(".admin-content")).toContainText("12/40 reserved");
  const details = page.locator(".admin-content details").first();
  await details.locator("summary").press("Enter");
  await expect(details).toContainText("Diet: vegan");
  await page.getByRole("button", { name: "Cards" }).click();
  await details.locator("summary").click();
  await expect(details.locator("p").last()).toBeVisible();
  await page.locator('select[aria-label^="Status for"]').first().selectOption("cancelled");
  await expect(page.getByRole("alertdialog")).toContainText((await heading.innerText()).trim());
  await page.keyboard.press("Escape");
  await page.getByLabel("Search registrations").fill("Alex");
  await page.getByLabel("Registration status").selectOption("waiting_list");
  const picker = page.getByLabel("Event queue");
  const trip = picker.locator("option").filter({ hasText: "International Weekend" }).first();
  await picker.selectOption((await trip.getAttribute("value"))!);
  await expect(heading).toContainText("International Weekend");
  await expect(page.getByLabel("Search registrations")).toHaveValue("");
  await expect(page.getByLabel("Registration status")).toHaveValue("");
  await expect(page.locator(".admin-data-grid article").first()).toBeVisible();
  await page.goto("/#/admin/forms");
  await expect(page.getByRole("button", { name: "Table" })).toHaveAttribute("aria-pressed", "true");
});

test("inbox messages use keyboard and touch-friendly disclosures, not title attributes", async ({ page }) => {
  await page.goto("/#/contact?form=general");
  await page.getByLabel("Name").fill("Demo Visitor");
  await page.getByLabel("Email").fill("visitor@example.org");
  await page.getByLabel("Message").fill("Synthetic keyboard test");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status")).toContainText("CON-");
  await unlockDemoAdmin(page, "demo-forms-triage");
  await page.goto("/#/admin/forms");
  await expect(page.locator("tbody")).toContainText("CON-");
  await expect(page.locator("tbody")).not.toContainText("Synthetic keyboard test");
  await unlockDemoAdmin(page);
  await page.goto("/#/admin/forms");
  const details = page.locator(".admin-content details").first();
  await details.locator("summary").press("Enter");
  await expect(details.locator("p").first()).toHaveText("Synthetic keyboard test");
  await page.getByRole("button", { name: "Cards" }).click();
  await details.locator("summary").click();
  await expect(details.locator("p").first()).toBeVisible();
});

test("karaoke separates occurrences and identifies the shared audit", async ({ page }) => {
  await unlockDemoAdmin(page, "demo-karaoke");
  await page.goto("/#/admin/karaoke");
  const picker = page.getByLabel("Karaoke event");
  const initial = await picker.inputValue();
  const slugs = await picker.locator("option").evaluateAll(options =>
    options.map(o => (o as HTMLOptionElement).value));
  const other = slugs.find(slug => slug !== initial)!;
  await expect(page.locator(".queue-row").first()).toBeVisible();
  await picker.selectOption(other);
  await expect(picker).toHaveValue(other);
  await expect(page.locator(".queue-row")).toHaveCount(0);
  await picker.selectOption(initial);
  await expect(page.locator(".queue-row").first()).toBeVisible();
  await page.getByRole("tab", { name: "Audit · all events" }).click();
  await expect(picker).toHaveCount(0);
});

test("post defaults, manual overrides and a clean new draft on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await unlockDemoAdmin(page);
  await page.goto("/#/admin/posts");
  await page.locator("tbody tr").first().waitFor();
  await page.setViewportSize({ width: 320, height: 760 });
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await expect(page.getByLabel("URL slug")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("button", { name: "New post" })).toHaveCount(0);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "New post" }).click();
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue("draft");
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("");
  const kind = page.getByLabel("Event type");
  const price = page.getByLabel("Price (€)");
  await kind.selectOption("trip");
  await expect(page.getByLabel("Meeting point")).toBeVisible();
  await expect(price).toHaveValue("25.00");
  await kind.selectOption("breakfast");
  await expect(page.getByLabel("Duration (minutes)")).toHaveValue("180");
  await expect(price).toHaveValue("2.00");
  await expect(page.getByLabel("Price is a deposit")).toBeChecked();
  await kind.selectOption("board_games");
  await expect(page.getByLabel("Starts at")).toHaveValue(/T20:00$/);
  await expect(page.getByLabel("Limited places")).not.toBeChecked();
  await kind.selectOption("");
  await expect(page.getByLabel("Starts at")).toHaveValue("");
  await page.getByLabel("Starts at").fill("2027-01-03T17:15");
  await kind.selectOption("breakfast");
  await expect(page.getByLabel("Starts at")).toHaveValue("2027-01-03T17:15");
  await expect(page.getByRole("alert")).toContainText("manual values");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
});
