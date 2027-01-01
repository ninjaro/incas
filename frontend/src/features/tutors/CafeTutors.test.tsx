import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { LanguageHarbour } from "./CafeTutors";

afterEach(cleanup);

it("omits an empty harbour and preserves the first spelling of each confirmed table", () => {
  const { rerender } = render(<LanguageHarbour de={false} languages={["  "]} />);
  expect(screen.queryByRole("list")).toBeNull();

  const longName = "a".repeat(64);
  rerender(<LanguageHarbour de languages={["  Polish ", "polish", "Polnisch", "Polski", "English", "Englisch", "Arabic", "fr-FR", longName]} />);
  expect(screen.getByRole("heading")).toHaveTextContent("Bestätigte Sprachtische");
  const items = screen.getAllByRole("listitem");
  expect(items.map(item => item.textContent)).toEqual(["Polish", "English", "Arabic", "fr-FR", longName]);
  expect(items.map(item => item.querySelector(".harbour-flag")?.getAttribute("data-flag")))
    .toEqual(["pl", "pennant", "pennant", "fr", "pennant"]);
  expect(screen.queryByRole("img")).toBeNull();
});
