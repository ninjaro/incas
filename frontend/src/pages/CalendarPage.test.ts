import { describe, expect, it } from "vitest";

import type { PublicPost } from "../api/types";
import { buildCells } from "./CalendarPage";

function event(slug: string, startsAt: string): PublicPost {
  return { slug, startsAt } as PublicPost;
}

describe("month grid", () => {
  it.each([[2, 4], [1, 5], [5, 6]])("fits month %i of 2027 into %i Monday-based weeks", (month, weeks) => {
    const cells = buildCells(2027, month, []);
    expect(cells).toHaveLength(weeks * 7);
    expect(cells[0].date.getDay()).toBe(1);
    expect(cells.at(-1)?.date.getDay()).toBe(0);
  });

  it("keeps multiple events on their actual day", () => {
    const cells = buildCells(2026, 7, [
      event("first", "2026-07-07T18:00:00"),
      event("second", "2026-07-07T20:00:00"),
    ]);
    expect(cells).toHaveLength(35);
    expect(cells.find((cell) => cell.date.getDate() === 7 && cell.inMonth)?.events)
      .toHaveLength(2);
  });
});
