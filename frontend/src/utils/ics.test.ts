import { afterEach, expect, it, vi } from "vitest";

import { buildDemoEvents } from "../data/fixtures";
import { downloadEventIcs } from "./ics";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const example = buildDemoEvents().find(event => event.eventKind === "cafe_lingua")!;

async function exported(event: typeof example) {
  const blobUrl = vi.fn((_blob: Blob) => "blob:calendar");
  vi.stubGlobal("URL", { createObjectURL: blobUrl, revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  vi.spyOn(window, "setTimeout").mockImplementation(() => 0);
  downloadEventIcs(event);
  const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = reject;
    reader.readAsArrayBuffer(blobUrl.mock.calls[0][0]);
  });
  return new TextDecoder().decode(bytes).split("\r\n");
}

it.each([
  ["2027-01-12T20:00:00+01:00", "2027-01-13T00:00:00+01:00"],
  ["2027-07-13T20:00:15+02:00", "2027-07-14T02:00:45+02:00"],
  ["2027-03-28T01:30:00+01:00", "2027-03-28T03:30:00+02:00"],
  ["2027-10-31T02:30:00+02:00", "2027-10-31T02:30:00+01:00"],
])("exports the original instants from %s to %s", async (startsAt, endsAt) => {
  const lines = await exported({ ...example, startsAt, endsAt });
  function instant(field: string) {
    const value = lines.find(line => line.startsWith(field + ":"))!.slice(field.length + 1);
    const iso = value.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, "$1-$2-$3T$4:$5:$6Z");
    return Date.parse(iso);
  }
  expect(instant("DTSTART")).toBe(Date.parse(startsAt));
  expect(instant("DTEND")).toBe(Date.parse(endsAt));
  expect(lines).toContain(`UID:${example.slug}@incas-aachen`);
});

it("uses the trip meeting point and exports ordinary addresses only once", async () => {
  const trip = await exported({ ...example, eventKind: "trip", meetingPoint: "Aachen Hauptbahnhof" });
  expect(trip).toContain("LOCATION:Aachen Hauptbahnhof");
  const custom = await exported({ ...example, meetingPoint: "Main gate", venue: "Hall" });
  expect(custom).toContain("LOCATION:Main gate");
  const regular = await exported({ ...example, venue: "Hall, Pontstraße 41", address: "Pontstraße 41, Aachen" });
  expect(regular).toContain("LOCATION:Hall\\, Pontstraße 41\\, Aachen");
});
