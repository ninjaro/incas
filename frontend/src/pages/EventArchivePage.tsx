import { NotFound, PageLoadError } from "../components/PublicPageState";
import { Loading } from "../components/ui";
import { Coordinates } from "../components/SectionLinks";
import { useEventClock } from "../hooks/useEventClock";
import { acceptsApplications, registrationLink } from "../domain/registration";
import { berlinDay } from "../utils/datetime";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";

import type { Locale, PublicPost } from "../api/types";
import { localizeDemoEvent } from "../data/fixtures";
import { useData } from "../data/DataProviderContext";
import { useAsync } from "../hooks/useAsync";
import { useLocale } from "../i18n/LocaleContext";
import { downloadEventIcs } from "../utils/ics";
import { assetUrl } from "../utils/assets";
import {
  archiveBlurb,
  archiveFormats,
  badgeParts,
  happeningNow,
  nextEventFor,
  pastRowFrom,
  staticPast,
  whenLabel,
  whereLabel,
} from "./eventFormats";
import type { Format } from "./eventFormats";

const ALIASES: Record<string, string> = {
  "country-evening-peru": "country-evening",
  "weekend-trip-maastricht": "weekend-trip",
  karaoke: "karaoke-night",
};

function formatFromParam(param: string | null, formats: Format[]) {
  const key = param ? ALIASES[param] ?? param : "country-evening";
  return formats.find(fmt => fmt.key === key);
}

type ArchRow = {
  date: string;
  title: string;
  note: string;
  meta: string;
  slug?: string;
  imageUrl?: string;
  record?: string;
  year: string;
};

function rowsFor(fmt: Format, archived: PublicPost[], locale: Locale, demo: boolean): ArchRow[] {
  const real = archived
    .filter((event) => event.eventKind === fmt.kind)
    .map((event) => ({
      ...pastRowFrom(event, locale),
      time: Date.parse(event.startsAt ?? ""),
      year: event.startsAt ? String(berlinDay(event.startsAt).getFullYear()) : "",
    }));
  real.sort((a, b) => b.time - a.time);
  if (!demo) return real;
  const statics = staticPast(fmt.key, locale).map((row) => ({ ...row, year: "2026" }));
  if (!real.length) return statics;
  const records = statics.flatMap(row => row.record && row.time ? [{ ...row, time: row.time }] : []);
  return [...real, ...records].sort((a, b) => b.time - a.time);
}

export function EventArchivePage() {
  const data = useData();
  const [params] = useSearchParams();
  const { locale } = useLocale();
  const de = locale === "de";
  const formats = archiveFormats(locale);
  const fmt = formatFromParam(params.get("e"), formats);
  const posts = useAsync(() => data.getPublicPosts(), [data]);
  useEventClock(posts.data?.events);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [fmt?.key]);

  if (!fmt) return <NotFound />;
  if (posts.loading) return <Loading />;
  if (posts.error || !posts.data) return <PageLoadError retry={posts.reload} />;
  const event = nextEventFor(fmt, posts.data.events);
  const next = event && data.isDemo ? localizeDemoEvent(event, locale) : event;
  const archived = posts.data?.archivedEvents ?? [];
  const rows = rowsFor(fmt, data.isDemo ? archived.map(event => localizeDemoEvent(event, locale)) : archived, locale, data.isDemo);
  const badge = badgeParts(next?.startsAt ?? null, locale);
  const blurb = archiveBlurb(fmt.key, locale) ?? fmt.desc;

  return (
    <>
      <Link to="/" className="ev-back"><i className="bi bi-arrow-left" aria-hidden="true" /> {de ? "Zur Startseite" : "Back to home"}</Link>
      <header className="ev-hero">
        <Coordinates />
        <h1>{fmt.title} <em>{de ? "Archiv" : "archive"}</em></h1>
        <p>{blurb}</p>
      </header>

      <section aria-label={de ? "Nächste Ausgabe" : "Next edition"}>
        <div className="ev-next">
          {badge ? (
            <span className="ev-next-badge" aria-hidden="true"><span>{badge.month}</span><strong>{badge.day}</strong></span>
          ) : (
            <span className="ev-next-badge is-empty" aria-hidden="true"><i className="bi bi-calendar3" /></span>
          )}
          <div>
            <span className="kick">{next && happeningNow(next) ? (de ? "Läuft gerade" : "Happening now") : (de ? "Nächste Ausgabe" : "Next edition")}</span>
            <p className="when">{(next && whenLabel(next.startsAt, locale)) ?? fmt.fallbackNext}</p>
            <p className="where">{(next && whereLabel(next)) ?? fmt.fallbackWhere}</p>
          </div>
          <div className="btn-row">
            {next && <Link to={`/events/${next.slug}`} className="btn btn-outline btn-sm">{de ? "Zum Event" : "Details"}</Link>}
            {next && acceptsApplications(next) && <Link to={registrationLink(next)} className="btn btn-primary btn-sm">{de ? "Anmelden" : "Register"}</Link>}
            {next ? (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => downloadEventIcs(next)}>
                <i className="bi bi-calendar-plus" aria-hidden="true" /> {de ? "Termin speichern" : "Save the date"}
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <section aria-label={de ? "Frühere Ausgaben" : "Past editions"}>
        <div className="arch-head">
          <h2>{de ? "Frühere Ausgaben" : "Past editions"}</h2>
          <span className="count">{de ? `${rows.length} Ausgaben festgehalten` : `${rows.length} editions on record`}</span>
        </div>
        <div className="arch-list">
          {!rows.length && <p>{de ? "Noch keine vergangenen Treffen in diesem Archiv." : "No past meetings in this archive yet."}</p>}
          {rows.map((row, index) => {
            const inner = (
              <>
                <span className="arch-thumb">
                  {row.imageUrl ? (
                    <img src={assetUrl(row.imageUrl) ?? undefined} alt="" loading="lazy" />
                  ) : (
                    <span className="arch-thumb-empty">{de ? "Foto" : "Photo"}</span>
                  )}
                </span>
                <span className="arch-when">{row.date}<br />{row.year}</span>
                <span>
                  <span className="arch-title">{row.title}</span>
                  <span className="arch-note">{row.note}</span>
                  {row.record ? (
                    <span className="arch-record-hint">
                      <i className="bi bi-journal-richtext" aria-hidden="true" /> {de ? "Fotos und Rückblick" : "Photos and recap"} <i className="bi bi-arrow-right" aria-hidden="true" />
                    </span>
                  ) : null}
                </span>
                <span className="arch-meta">{row.meta}</span>
              </>
            );
            return row.record ? (
              <Link className="arch-row has-record" to={`/events/archive/${row.record}`} key={row.record}>{inner}</Link>
            ) : row.slug ? (
              <Link className="arch-row" to={`/events/${row.slug}`} key={row.slug}>{inner}</Link>
            ) : (
              <span className="arch-row" key={`${row.title}-${index}`}>{inner}</span>
            );
          })}
        </div>
      </section>

      <section className="other-types" aria-label={de ? "Andere Eventarten" : "Other event types"}>
        <h2>{de ? "Andere Events" : "Other events"}</h2>
        <div className="type-chips">
          {formats.map((other) => (
            <Link
              key={other.key}
              className="type-chip"
              to={`/events/archive?e=${other.key}`}
              aria-current={other.key === fmt.key ? "page" : undefined}
            >
              <svg className="ic" aria-hidden="true"><use href={`#${other.icon}`} /></svg> {other.title}
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
