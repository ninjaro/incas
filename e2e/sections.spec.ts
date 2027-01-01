import { expect, test } from "@playwright/test";
import { freezeTime } from "./helpers";

test.beforeEach(async ({ page }) => {
  await freezeTime(page);
});

test("format links follow the board both ways, with section focus and no wraparound", async ({ page }) => {
  await page.goto("/#/events");
  const board = page.locator(".board .poster-link");
  await expect(board).toHaveCount(10);
  const links = await board.evaluateAll(items => items.map(item => item.getAttribute("href")!));
  const pager = page.locator(".section-pager");
  await page.goto("/" + links[0] + "/");
  for (const step of [1, -1]) {
    for (let i = step === 1 ? 0 : links.length - 1; i >= 0 && i < links.length; i += step) {
      await expect(page.locator("main h1")).toHaveCount(1);
      await expect(page.getByRole("link", { name: "All events", exact: true })).toHaveCount(1);
      await expect(page.locator(".site-nav-group.is-section-active .site-nav-group-link")).toHaveText("Events");
      await expect(page.locator(".site-nav-links [aria-current=page]")).toHaveCount(0);
      const neighbours = [links[i - 1], links[i + 1]].filter(Boolean);
      await expect(pager.locator("a")).toHaveCount(neighbours.length);
      expect(await pager.locator("a").evaluateAll(items => items.map(item => item.getAttribute("href")))).toEqual(neighbours);
      if (!links[i + step]) break;
      const link = pager.getByRole("link", { name: step === 1 ? /^Next / : /^Previous / });
      await link.press("Enter");
      await expect(page).toHaveURL("/" + links[i + step]);
      await expect(page.locator("main")).toBeFocused();
      await expect(page.locator("main h1")).toHaveCSS("outline-style", "solid");
    }
  }
  await page.goBack();
  await expect(page).toHaveURL("/" + links[1]);
});

test("localized About, slash handling, meeting details and active parent", async ({ page }) => {
  await page.setViewportSize({ width: 1363, height: 768 });
  await page.goto("/#/about/");
  await expect(page).toHaveTitle("INCAS · About us");
  await page.getByRole("button", { name: "DE", exact: true }).click();
  await expect(page).toHaveTitle("INCAS · Über uns");
  await page.goto("/#/about/team-meetings/?source=join#main-content");
  await expect(page.locator(".section-links [aria-current=page]")).toHaveText("Teamtreffen");
  await expect(page.locator(".site-nav-group.is-section-active .site-nav-group-link")).toHaveText("Team");
  await expect(page.locator(".site-nav-links [aria-current=page]")).toHaveText("Teamtreffen");
  await expect(page.locator(".section-pager strong")).toHaveText(["Arbeitsgruppen", "Team"]);
  const contact = page.getByRole("link", { name: "Schreib uns", exact: true });
  await expect(contact).toBeInViewport();
  await expect(contact).toHaveAttribute("href", "#/contact?form=general");
  await expect(page.locator("main")).toContainText("19:30 Uhr");
  await expect(page.locator("main")).toContainText("1. OG");
  await expect(page).toHaveURL(/team-meetings\/\?source=join#main-content$/);
});

test("missing resources show two useful destinations and no pager", async ({ page }) => {
  for (const path of ["/about/missing", "/offers/about", "/missing", "/events/archive/international-breakfast", "/events/archive?e=unknown", "/events/international-breakfast"]) {
    await page.goto("/#" + path);
    const event = path === "/events/international-breakfast";
    await expect(page.locator("main h1")).toHaveText(event ? "Event not found" : "Page not found");
    await expect(page.locator(".section-pager")).toHaveCount(0);
    await expect(page.locator("main img")).toHaveAttribute("alt", "");
    await expect(page.locator("main a")).toHaveText(event ? ["View calendar", "Back home"] : ["Back home", "View calendar"]);
  }
  await page.locator("main a").first().click();
  await expect(page).toHaveURL(/#\/calendar/);
  await page.goBack();
  await page.getByRole("link", { name: "Back home" }).click();
  await expect(page).toHaveURL(/#\/$/);
});

test("proposal type updates without losing input and archive records follow the locale", async ({ page }) => {
  await page.goto("/#/offers/international-breakfast/#page-form");
  const form = page.locator("#page-form");
  await expect(form.locator("h2")).toHaveText("Suggest a breakfast");
  await form.locator("input[name=country]").fill("Example");
  await form.locator("select").selectOption("country_evening");
  await expect(form.locator("h2")).toHaveText("Present a country");
  await expect(form.locator("input[name=country]")).toHaveValue("Example");
  await page.goto("/#/events/archive?e=international-breakfast");
  await page.getByRole("button", { name: "DE", exact: true }).click();
  await page.getByRole("link", { name: /Ägyptisches Frühstück/ }).click();
  await expect(page.locator("main h1")).toHaveText("Ägyptisches Frühstück");
  await expect(page.locator(".rec-hero")).toContainText("27. Juni 2026");
  await expect(page.locator(".rec-meta")).toContainText("40 Plätze");
  await expect(page.locator(".rec-step").first()).toContainText("Küchenteam");
  await page.goto("/#/offers/?event=example#register");
  await expect(page).toHaveURL(/#\/events\?event=example#register$/);
});
