import { Coordinates } from "../components/SectionLinks";
import { berlinDay } from "../utils/datetime";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";

import type { PublicPost } from "../api/types";
import { EventCard, EventDate, EventLink, EventMarker, EventPaymentNotice, EventTitle } from "../components/events";
import { EmptyState, ErrorState, Loading } from "../components/ui";
import { sortEvents } from "./eventFormats";
import { localizeDemoEvent } from "../data/fixtures";
import { useData } from "../data/DataProviderContext";
import { getEventKind } from "../domain/eventKinds";
import { usePublicTheme } from "../features/themes/usePublicTheme";
import { useAsync } from "../hooks/useAsync";
import { useLocale } from "../i18n/LocaleContext";

type DayCell = { date: Date; inMonth: boolean; events: PublicPost[] };

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function eventDateKey(event: PublicPost) {
  return event.startsAt ? dateKey(berlinDay(event.startsAt)) : "";
}

export function buildCells(year: number, month: number, events: PublicPost[]): DayCell[] {
  const first = new Date(year, month - 1, 1);
  const leading = (first.getDay() + 6) % 7;
  const start = new Date(year, month - 1, 1 - leading);
  const days = new Map<string, PublicPost[]>();
  for (const event of sortEvents(events)) {
    const key = eventDateKey(event);
    days.set(key, [...(days.get(key) ?? []), event]);
  }
  const daysInMonth = new Date(year, month, 0).getDate();
  const weeks = Math.ceil((leading + daysInMonth) / 7);
  return Array.from({ length: weeks * 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const key = dateKey(date);
    return { date, inMonth: date.getMonth() === month - 1, events: days.get(key) ?? [] };
  });
}

export function groupEventsByWeek(events: PublicPost[]) {
  const groups = new Map<string, { start: Date; events: PublicPost[] }>();
  [...events]
    .sort((left, right) => (left.startsAt ?? "").localeCompare(right.startsAt ?? ""))
    .forEach((event) => {
      if (!event.startsAt) return;
      const start = berlinDay(event.startsAt);
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      const key = dateKey(start);
      const group = groups.get(key) ?? { start, events: [] };
      group.events.push(event);
      groups.set(key, group);
    });
  return [...groups.values()];
}

export const CALENDAR_RENDERER_IDS = [
  "month", "public-grid", "agenda", "timeline", "board", "cards", "table",
] as const;

function DayDialog({ cell, locale, onClose }: { cell: DayCell; locale: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const de = locale === "de";
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => previous?.focus();
  }, []);
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <section ref={dialogRef} className="dialog calendar-day-dialog" role="dialog" aria-modal="true" aria-labelledby="calendar-day-title" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
        <div className="dialog-title-row"><h2 id="calendar-day-title">{new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(cell.date)}</h2><button ref={closeRef} type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label={de ? "Schließen" : "Close"}>x</button></div>
        {cell.events.map((event) => <div className="calendar-dialog-event" key={event.slug}><EventCard event={event} locale={locale} compact />{event.summary ? <p>{event.summary}</p> : null}<EventLink to={`/events/${event.slug}`}>{de ? "Eventdetails öffnen" : "Open event details"}</EventLink></div>)}
      </section>
    </div>
  );
}

/* Design (Calendar.html): colour-coded filter chips above the grid. */
export const CAL_FILTERS: { key: string; label: string; labelDe: string; dot: string; kinds: string[] }[] = [
  { key: "lingua", label: "Café Lingua", labelDe: "Café Lingua", dot: "#55622e", kinds: ["cafe_lingua"] },
  { key: "country", label: "Country Evening", labelDe: "Länderabend", dot: "#ff6600", kinds: ["country_evening"] },
  { key: "karaoke", label: "Karaoke", labelDe: "Karaoke", dot: "#b34700", kinds: ["karaoke"] },
  { key: "games", label: "Board Games", labelDe: "Brettspiele", dot: "#8fa057", kinds: ["board_games"] },
  { key: "breakfast", label: "Breakfast", labelDe: "Frühstück", dot: "#a8761f", kinds: ["breakfast"] },
  { key: "trip", label: "Weekend trip", labelDe: "Wochenendtrip", dot: "#6b7f8f", kinds: ["trip"] },
];

export function filterTypeOf(event: PublicPost): string | null {
  const entry = CAL_FILTERS.find((filter) => filter.kinds.includes(event.eventKind ?? ""));
  return entry?.key ?? event.eventKind ?? "other";
}

function eventHidden(event: PublicPost, active: string[]): boolean {
  if (!active.length) return false;
  const type = filterTypeOf(event);
  return !type || !active.includes(type);
}

function CalendarEntry({ event, locale }: { event: PublicPost; locale: string }) {
  const de = locale === "de";
  const { eventKind, title } = event;
  const topic = eventKind === "trip" ? event.destination?.split(",")[0] : title.focus;
  const type = eventKind === "trip" ? (de ? "Tagesausflug" : "Day trip")
    : eventKind === "breakfast" ? (de ? "Frühstück" : "Breakfast")
    : eventKind === "country_evening" ? (de ? "Länderabend" : "Country Evening") : "";
  const time = event.startsAt && new Intl.DateTimeFormat(locale, {
    timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit",
  }).format(new Date(event.startsAt));
  return (
    <EventLink to={`/events/${event.slug}`} className="cal-chip" data-type={filterTypeOf(event)}
      aria-label={[title.full, time].filter(Boolean).join(" · ")}>
      {event.startsAt && <time dateTime={event.startsAt}>{time}</time>}
      <strong>{topic && type ? topic : title.full}</strong>
      {topic && type && <small>{type}</small>}
    </EventLink>
  );
}

function MonthGrid({ year, month, events, locale, minimal = false }: { year: number; month: number; events: PublicPost[]; locale: string; minimal?: boolean }) {
  const [selected, setSelected] = useState<DayCell | null>(null);
  const cells = buildCells(year, month, events);
  const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2026, 0, 5 + index)));
  const today = dateKey(berlinDay(new Date()));
  return (
    <>
      <div className={`cal-grid${minimal ? " is-public-grid" : ""}`} role="grid" aria-label={new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1))}>
        <div className="cal-grid-row" role="row">
          {weekdays.map((weekday) => <div key={weekday} className="cal-grid-head" role="columnheader">{weekday}</div>)}
        </div>
        {Array.from({ length: cells.length / 7 }, (_, week) => <div className="cal-grid-row" role="row" key={week}>{cells.slice(week * 7, week * 7 + 7).map((cell) => {
          const hasEvents = cell.events.length > 0;
          const isToday = dateKey(cell.date) === today;
          const weekend = cell.date.getDay() === 0 || cell.date.getDay() === 6;
          const eventState = hasEvents ? (cell.events.some((event) => event.isLive) ? " has-upcoming" : " has-archived") : "";
          const classes = `cal-cell${cell.inMonth ? "" : " is-outside"}${weekend ? " is-weekend" : ""}${isToday ? " is-today" : ""}${hasEvents ? " has-events" : ""}${eventState}`;
          if (minimal) {
            const eventLabel = locale === "de" ? `${cell.events.length} Events` : `${cell.events.length} events`;
            return <button key={dateKey(cell.date)} type="button" className={classes} role="gridcell" aria-current={isToday ? "date" : undefined} aria-label={`${new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(cell.date)}${hasEvents ? `, ${eventLabel}` : ""}`} onClick={() => hasEvents ? setSelected(cell) : setSelected(null)}><span>{cell.date.getDate()}</span></button>;
          }
          if (!cell.inMonth) {
            // Design (Calendar.html): outside-month cells stay empty and faded.
            return <div key={dateKey(cell.date)} className={classes} role="gridcell" />;
          }
          return (
            <div key={dateKey(cell.date)} className={classes} role="gridcell">
              {cell.date.getDate()}
              {cell.events.map(event => <CalendarEntry key={event.slug} event={event} locale={locale} />)}
            </div>
          );
        })}</div>)}
      </div>
      {selected ? <DayDialog cell={selected} locale={locale} onClose={() => setSelected(null)} /> : null}
    </>
  );
}

function Agenda({ events, locale }: { events: PublicPost[]; locale: string }) {
  if (!events.length) return <EmptyState>{locale === "de" ? "Keine Events in diesem Monat." : "No events this month."}</EmptyState>;
  return <div className="agenda-list">{events.map((event) => <EventCard key={event.slug} event={event} locale={locale} compact />)}</div>;
}

function Timeline({ events, locale }: { events: PublicPost[]; locale: string }) {
  if (!events.length) return <EmptyState>{locale === "de" ? "Keine Events in diesem Monat." : "No events this month."}</EmptyState>;
  const de = locale === "de";
  return <div className="timeline-weeks">{groupEventsByWeek(events).map((group) => <section className="timeline-week" key={dateKey(group.start)}><h2>{de ? "Woche ab" : "Week of"} {new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(group.start)}</h2><div className="timeline-list">{group.events.map((event) => <article key={event.slug} className="timeline-item"><EventMarker eventKind={event.eventKind} />{event.startsAt ? <EventDate start={event.startsAt} end={event.endsAt} locale={locale} /> : null}<EventLink to={`/events/${event.slug}`}><EventTitle title={event.title} /></EventLink><p>{event.summary}</p>{event.registration ? <EventPaymentNotice event={event} locale={locale} /> : null}</article>)}</div></section>)}</div>;
}

function Board({ events, locale }: { events: PublicPost[]; locale: string }) {
  if (!events.length) return <EmptyState>{locale === "de" ? "Keine Events in diesem Monat." : "No events this month."}</EmptyState>;
  return <div className="calendar-board">{events.map((event, index) => {
    const date = event.startsAt ? berlinDay(event.startsAt) : null;
    return <article key={event.slug} className={`calendar-board-item board-tone-${index % 3}`}><EventLink className="calendar-board-link card-primary-link" to={`/events/${event.slug}`} aria-label={event.title.full}><div className="calendar-board-date">{date ? <><strong>{date.getDate()}</strong><span>{new Intl.DateTimeFormat(locale, { month: "short" }).format(date)}</span></> : null}</div><div><div className="event-card-type"><EventMarker eventKind={event.eventKind} />{event.eventKind ? getEventKind(event.eventKind)?.label[locale === "de" ? "de" : "en"] : null}</div><EventTitle title={event.title} /><p>{event.summary}</p>{event.registration ? <EventPaymentNotice event={event} locale={locale} /> : null}</div></EventLink></article>;
  })}</div>;
}

function CardList({ events, locale }: { events: PublicPost[]; locale: string }) {
  return events.length ? <div className="event-grid">{events.map((event) => <EventCard key={event.slug} event={event} locale={locale} />)}</div> : <EmptyState>{locale === "de" ? "Keine Events in diesem Monat." : "No events this month."}</EmptyState>;
}

function EventTable({ events, locale }: { events: PublicPost[]; locale: string }) {
  const de = locale === "de";
  if (!events.length) return <EmptyState>{de ? "Keine Events in diesem Monat." : "No events this month."}</EmptyState>;
  return <div className="table-wrap"><table className="data-table"><thead><tr><th>{de ? "Datum" : "Date"}</th><th>Event</th><th>{de ? "Typ" : "Type"}</th><th>{de ? "Anmeldung" : "Registration"}</th></tr></thead><tbody>{events.map((event) => <tr key={event.slug}><td>{event.startsAt ? <EventDate start={event.startsAt} locale={locale} /> : ""}</td><td><EventLink to={`/events/${event.slug}`}>{event.title.full}</EventLink></td><td>{event.eventKind ? getEventKind(event.eventKind)?.label[de ? "de" : "en"] : "-"}</td><td>{event.registration ? `${event.registration.placesRemaining}/${event.registration.capacity}` : "-"}</td></tr>)}</tbody></table></div>;
}

export function CalendarPage() {
  const data = useData();
  const { locale } = useLocale();
  const { theme, isPreview } = usePublicTheme("calendar");
  const now = berlinDay(new Date());
  const [searchParams, setSearchParams] = useSearchParams();
  const match = searchParams.get("month")?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  const cursor = match && Number(match[1]) >= 1000
    ? { year: Number(match[1]), month: Number(match[2]) }
    : { year: now.getFullYear(), month: now.getMonth() + 1 };
  const calendar = useAsync(() => data.getCalendar(cursor.year, cursor.month), [data, cursor.year, cursor.month]);
  const jump = (date: Date) => {
    const params = new URLSearchParams(searchParams);
    params.set("month", dateKey(date).slice(0, 7));
    setSearchParams(params);
  };
  const shift = (delta: number) => jump(new Date(cursor.year, cursor.month - 1 + delta, 1));
  const source = calendar.data?.events ?? [];
  const events = data.isDemo ? source.map(event => localizeDemoEvent(event, locale)) : source;
  const de = locale === "de";
  const activeFilters = [...new Set(searchParams.getAll("filter"))].filter(key =>
    key === "other" || CAL_FILTERS.some(filter => filter.key === key) || getEventKind(key)?.id === key,
  );
  // Keep the selected controls available even when a month has no matches.
  const keys = new Set([...events.map(event => filterTypeOf(event) ?? "other"), ...activeFilters]);
  const filters = Array.from(keys, key => {
    const label = getEventKind(key)?.label;
    const fallback = key.replaceAll("_", " ");
    return CAL_FILTERS.find(filter => filter.key === key) ?? {
      key, dot: "#55622e", label: label?.en ?? fallback, labelDe: label?.de ?? (key === "other" ? "Sonstiges" : fallback),
    };
  });
  const setActiveFilters = (keys: string[]) => {
    const params = new URLSearchParams(searchParams);
    params.delete("filter");
    for (const key of keys) params.append("filter", key);
    setSearchParams(params, { replace: true });
  };
  const toggleFilter = (key: string) => {
    setActiveFilters(activeFilters.includes(key) ? activeFilters.filter(k => k !== key) : [...activeFilters, key]);
  };
  const [compact, setCompact] = useState(() => window.matchMedia("(max-width: 60em)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 60em)");
    const resize = () => setCompact(media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const [phone, setPhone] = useState(() => window.matchMedia("(max-width: 560px)").matches);
  const [dropOpen, setDropOpen] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 560px)");
    const onChange = () => setPhone(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  useEffect(() => {
    if (!dropOpen) return;
    const onDoc = (event: MouseEvent) => {
      if (filtersRef.current && !filtersRef.current.contains(event.target as Node)) setDropOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDropOpen(false);
    };
    document.addEventListener("click", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [dropOpen]);
  const dropLabel = activeFilters.length === 0
    ? (de ? "Alles" : "Everything")
    : activeFilters.length === 1
      ? (filters.find((f) => f.key === activeFilters[0])?.[de ? "labelDe" : "label"] ?? "")
      : de ? `${activeFilters.length} Typen` : `${activeFilters.length} types`;
  const visibleEvents = sortEvents(events.filter(event => !eventHidden(event, activeFilters)));

  return (
    <>
      <header className="page-hero">
        <Coordinates />
        <h1>{de ? "Kalender" : "Calendar"}</h1>
      </header>
      {isPreview ? <p className="notice notice-info">{de ? "Theme-Vorschau" : "Theme preview"}: <strong>{theme}</strong>.</p> : null}
      <div className="cal-controls" aria-label={de ? "Kalendersteuerung" : "Calendar controls"}>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => shift(-1)}>{de ? "← Zurück" : "← Previous"}</button>
        <h2>{new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(cursor.year, cursor.month - 1, 1))}</h2>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => shift(1)}>{de ? "Weiter →" : "Next →"}</button>
      </div>
      <div className="cal-jump">
        <select aria-label={de ? "Monat" : "Month"} value={cursor.month} onChange={e => jump(new Date(cursor.year, Number(e.target.value) - 1, 1))}>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2026, i, 1).toLocaleDateString(locale, { month: "long" })}</option>)}
        </select>
        <input aria-label={de ? "Jahr" : "Year"} type="number" min="1000" max="9999" key={cursor.year} defaultValue={cursor.year}
          onChange={e => { if (e.target.validity.valid && e.target.value.length === 4) jump(new Date(e.target.valueAsNumber, cursor.month - 1, 1)); }}
          onBlur={e => { e.target.value = String(cursor.year); }} />
        <button type="button" className="btn btn-outline btn-sm" onClick={() => jump(now)}>{de ? "Heute" : "Today"}</button>
      </div>
      <div className="cal-filters" role="group" aria-label={de ? "Nach Eventtyp filtern" : "Filter by event type"} ref={filtersRef}>
        <span className="cal-filters-label">{de ? "Zeige" : "Show"}</span>
        {phone ? (
          <button type="button" className="cal-drop-toggle" aria-expanded={dropOpen} onClick={() => setDropOpen((value) => !value)}>
            <span className="lbl"><i className="bi bi-funnel" aria-hidden="true" /><span className="txt">{dropLabel}</span></span>
            {activeFilters.length > 1 ? <span className="tally">{activeFilters.length}</span> : null}
            <span className="caret" aria-hidden="true"><i className="bi bi-chevron-down" /></span>
          </button>
        ) : null}
        <div className={phone ? `cal-drop-menu${dropOpen ? " is-on" : ""}` : "cal-filter-strip"}>
          <button
            type="button"
            className="cal-filter is-all"
            aria-pressed={activeFilters.length === 0}
            onClick={() => { setActiveFilters([]); if (phone) setDropOpen(false); }}
          >
            {de ? "Alles" : "Everything"}
            {phone ? <i className="bi bi-check-lg tick" aria-hidden="true" /> : null}
          </button>
          {filters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              className="cal-filter"
              aria-pressed={activeFilters.includes(filter.key)}
              style={{ "--dot": filter.dot } as CSSProperties}
              onClick={() => toggleFilter(filter.key)}
            >
              <span className="dot" aria-hidden="true" />{de ? filter.labelDe : filter.label}
              {phone ? <i className="bi bi-check-lg tick" aria-hidden="true" /> : null}
            </button>
          ))}
        </div>
      </div>
      <p className="cal-count" role="status">
        {visibleEvents.length === events.length
          ? de ? `${events.length} Events in diesem Monat` : `${events.length} events this month`
          : de ? `${visibleEvents.length} von ${events.length} Events angezeigt` : `${visibleEvents.length} of ${events.length} events shown`}
      </p>
      {calendar.loading ? <Loading /> : calendar.error ? <ErrorState error={calendar.error} onRetry={calendar.reload} /> : theme === "agenda" || (theme === "month" && compact) ? <Agenda events={visibleEvents} locale={locale} /> : theme === "timeline" ? <Timeline events={visibleEvents} locale={locale} /> : theme === "board" ? <Board events={visibleEvents} locale={locale} /> : theme === "cards" ? <CardList events={visibleEvents} locale={locale} /> : theme === "table" ? <EventTable events={visibleEvents} locale={locale} /> : <MonthGrid year={cursor.year} month={cursor.month} events={visibleEvents} locale={locale} minimal={theme === "public-grid"} />}
    </>
  );
}
