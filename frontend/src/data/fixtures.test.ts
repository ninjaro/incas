import { afterEach, expect, it, vi } from "vitest";
import { DemoDataProvider } from "./DemoDataProvider";
import { buildDemoEvents } from "./fixtures";

afterEach(() => vi.useRealTimers());

it("preserves February links, terms and identity across Berlin midnight", () => {
  const february = (now: string) => {
    vi.setSystemTime(new Date(now));
    return buildDemoEvents().filter(event => event.startsAt?.startsWith("2027-02"));
  };
  const events = february("2027-01-31T22:59:59Z");
  expect(events).toHaveLength(7);
  expect(events.map(event => event.slug)).toEqual(expect.arrayContaining([
    "incas-opening-ceremony-2027-02-02", "karaoke-night-2027-02-02", "cafe-lingua-2027-02-09",
  ]));
  expect(new Set(events.map(event => event.eventPublicId)).size).toBe(events.length);
  expect(february("2027-01-31T23:00:01Z")).toEqual(events);
  expect(events.find(event => event.eventKind === "trip")).toMatchObject({
    destination: "Liège, Belgium", registration: { priceCents: 3000 },
  });
});

it("seeds an on-stage performance only during the karaoke event", async () => {
  vi.setSystemTime(new Date("2027-01-12T12:00Z"));
  const provider = new DemoDataProvider();
  const next = (await provider.getPublicPosts()).events.find(event => event.eventKind === "karaoke")!;
  expect((await provider.getKaraokeQueue(next.slug)).items[0].status).toBe("approved");
  vi.setSystemTime(new Date(next.startsAt!));
  const live = new DemoDataProvider();
  expect((await live.getKaraokeQueue(next.slug)).items[0].status).toBe("performing");
});

it("counts tutors, not aliases, enforces capacity, and keeps repeat responses generic", async () => {
  const provider = new DemoDataProvider({ seedTutors: false });
  await provider.unlock("demo-admin");
  const [date] = await provider.tutorDates();
  expect(await provider.tutorSummary(date.slug)).toEqual({ languages: [], open: true });
  for (let i = 0; i <= date.limit; i++) {
    const input = { email: `test${i}@example.org`, language: i ? "Polski" : "Polish", fluent: true };
    const response = await provider.applyTutor(date.slug, input);
    expect(await provider.applyTutor(date.slug, input)).toEqual(response);
  }
  const { tutors } = (await provider.tutorDates())[0];
  expect(tutors).toHaveLength(date.limit + 1);
  for (const tutor of tutors.slice(0, date.limit)) await provider.confirmTutor(date.slug, tutor.id, true);
  expect((await provider.tutorSummary(date.slug)).open).toBe(false);
  await expect(provider.confirmTutor(date.slug, tutors[date.limit].id, true)).rejects.toMatchObject({ code: "closed" });
  await provider.confirmTutor(date.slug, tutors[0].id, false);
  expect((await provider.tutorSummary(date.slug)).open).toBe(true);
});
