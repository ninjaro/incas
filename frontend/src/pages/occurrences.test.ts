import { expect, it } from "vitest";
import type { PublicPost } from "../api/types";
import { badgeParts, upcomingEvents, whenLabel } from "./eventFormats";

it("orders distinct published occurrences across New Year, including sparse lineups", () => {
  const now = Date.parse("2026-12-30T00:00Z");
  const item = (n: number) => ({ slug: String(n), startsAt: new Date(now + n * 86400000).toISOString(), isLive: true, publicationState: "live" } as PublicPost);
  for (let count = 0; count <= 5; count++) {
    const events = Array.from({ length: count }, (_, n) => item(n));
    const input = [...events, ...events, item(-1), { ...item(6), isLive: false }];
    expect(upcomingEvents(input.reverse(), now).slice(0, 4)).toEqual(events.slice(0, 4));
  }
});

it("uses the actual Berlin day and exceptional time across both DST transitions", () => {
  expect(badgeParts("2026-12-31T23:15Z")?.day).toBe("1");
  expect(whenLabel("2026-03-29T00:30Z", "de")).toContain("01:30");
  expect(whenLabel("2026-03-29T01:30Z", "de")).toContain("03:30");
  expect(whenLabel("2026-10-25T01:30Z", "de")).toContain("02:30");
  expect(whenLabel("2026-07-14T17:30Z", "de")).toContain("19:30");
});

it("keeps meetings until the end but not departed trips or expired events", () => {
  const start = Date.parse("2027-01-12T19:00Z");
  const end = Date.parse("2027-01-12T23:00Z");
  const meeting = { slug: "cafe", eventKind: "cafe_lingua", startsAt: new Date(start).toISOString(),
    endsAt: new Date(end).toISOString(), isLive: true, publicationState: "live" } as PublicPost;
  const trip = { ...meeting, slug: "trip", eventKind: "trip" };
  expect(upcomingEvents([meeting, trip], start - 1)).toEqual([meeting, trip]);
  expect(upcomingEvents([meeting, trip], start)).toEqual([meeting]);
  expect(upcomingEvents([meeting, trip], end - 1)).toEqual([meeting]);
  expect(upcomingEvents([meeting, trip], end)).toEqual([]);
});
