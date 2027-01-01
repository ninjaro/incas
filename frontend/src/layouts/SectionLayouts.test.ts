import { expect, it } from "vitest";
import site from "../content/site.generated.json";
import { allFormats, formatPath } from "../pages/eventFormats";

it.each(["en", "de"] as const)("links every %s board poster to its own description", locale => {
  const paths = allFormats(locale).map(format => formatPath(format.key));
  expect(paths).toHaveLength(10);
  expect(paths.sort()).toEqual(site[locale].offers.pages.map(page => page.to).sort());
});
