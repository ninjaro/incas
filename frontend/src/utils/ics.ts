import type { PublicPost } from "../api/types";

function escapeIcs(text: string): string {
  return String(text)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n?|\n/g, "\\n");
}

// Export the instant, not the clock shown in the viewer's time zone.
function icsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function eventLocation(event: PublicPost) {
  if (event.eventKind === "trip" && event.meetingPoint.trim()) return event.meetingPoint.trim();
  const parts = [event.venue, event.address, event.city].flatMap(value => value.split(","));
  const seen = new Set<string>();
  return parts.map(part => part.trim()).filter(part => {
    const key = part.toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).join(", ");
}

export function downloadEventIcs(event: PublicPost): void {
  if (!event.startsAt) return;
  const start = new Date(event.startsAt);
  const end = event.endsAt
    ? new Date(event.endsAt)
    : new Date(start.getTime() + 2 * 60 * 60 * 1000);

  if (!Number.isFinite(start.valueOf()) || !Number.isFinite(end.valueOf())) return;
  const location = eventLocation(event);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//INCAS//Events//EN",
    "BEGIN:VEVENT",
    `UID:${event.slug}@incas-aachen`,
    `DTSTAMP:${icsUtc(new Date())}`,
    `DTSTART:${icsUtc(start)}`,
    `DTEND:${icsUtc(end)}`,
    `SUMMARY:${escapeIcs(event.title.full)}`,
    `DESCRIPTION:${escapeIcs(event.summary || "")}`,
    ...(location ? [`LOCATION:${escapeIcs(location)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${event.slug}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
