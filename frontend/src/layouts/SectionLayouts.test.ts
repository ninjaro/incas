import { expect, it } from "vitest";
import site from "../content/site.generated.json";
import { allFormats, formatPath } from "../pages/eventFormats";

it.each(["en", "de"] as const)("links every %s board poster to its own description", locale => {
  const paths = allFormats(locale).map(format => formatPath(format.key));
  expect(paths).toEqual([
    "/offers/international-tuesday", "/offers/country-evening", "/offers/cafe-lingua",
    "/offers/international-breakfast", "/offers/international-weekend", "/offers/language-tandem",
    "/offers/board-game-nights", "/offers/incas-active", "/offers/dance-workshops", "/karaoke",
  ]);
  expect(new Set(paths)).toEqual(new Set(site[locale].offers.pages.map(page => page.to)));
});
