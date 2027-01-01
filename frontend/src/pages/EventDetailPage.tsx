import { useEventClock } from "../hooks/useEventClock";
import { CafeTutors } from "../features/tutors/CafeTutors";
import { useEffect } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import {
  ArchivedBadge,
  EventDate,
  EventIcon,
  EventMap,
  EventMarker,
  EventTitle,
  PinnedBadge,
} from "../components/events";
import { AuthoredContent } from "../components/AuthoredContent";
import { isNotFoundError, NotFound, PageLoadError } from "../components/PublicPageState";
import { Loading } from "../components/ui";
import { localizeDemoEvent } from "../data/fixtures";
import { useData } from "../data/DataProviderContext";
import { KaraokeEventFeature } from "../features/karaoke/KaraokePublicPage";
import { EventRegistrationForm } from "../features/registration/EventRegistrationForm";
import { useAsync } from "../hooks/useAsync";
import { useLocale } from "../i18n/LocaleContext";
import { getEventKind } from "../domain/eventKinds";
import { downloadEventIcs } from "../utils/ics";
import { happeningNow } from "./eventFormats";
import { toDateTimeLocal } from "../utils/datetime";
import { assetUrl } from "../utils/assets";

export function EventDescription({ bodyHtml, summary }: { bodyHtml: string; summary: string }) {
  if (!bodyHtml.trim()) return null;
  const template = document.createElement("template");
  template.innerHTML = bodyHtml;
  const normalize = (text: string) => text.trim().replace(/\s+/g, " ");
  // Match plain text with optional inline formatting; preserve links, media and structured blocks.
  const body = template.content;
  const first = Array.from(body.childNodes).find(node => node.nodeType === Node.ELEMENT_NODE || node.textContent?.trim());
  const plain = first?.nodeType === Node.TEXT_NODE || (first instanceof Element && first.matches("p, div, span")
    && !first.querySelector(":not(b, strong, i, em, span, br)"));
  if (plain && first && normalize(first.textContent ?? "") === normalize(summary)) first.remove();
  if (!body.textContent?.trim() && !body.querySelector(":not(p, div, span, br)")) return null;
  return <AuthoredContent className="card site-content" html={template.innerHTML} />;
}

export function EventDetailPage() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const data = useData();
  const { locale } = useLocale();
  const de = locale === "de";
  const post = useAsync(() => data.getPublicPost(slug), [data, slug]);

  useEffect(() => {
    if (post.data && post.data.slug !== slug) {
      navigate(`/events/${post.data.slug}`, { replace: true, state });
    }
  }, [navigate, post.data, slug, state]);

  const now = useEventClock(post.data ? [post.data] : []);
  if (post.loading) return <Loading />;
  if (isNotFoundError(post.error)) return <NotFound event />;
  if (post.error || !post.data) return <PageLoadError retry={post.reload} />;
  const event = data.isDemo ? localizeDemoEvent(post.data, locale) : post.data;
  const current = event.isLive && (!event.endsAt || now < Date.parse(event.endsAt));
  const month = toDateTimeLocal(event.startsAt).slice(0, 7);
  const search = typeof state?.calendarSearch === "string"
    ? state.calendarSearch : month ? `?month=${month}` : "";
  const eventImage = assetUrl(event.imageUrl);
  const eventKindLabel = event.eventKind
    ? getEventKind(event.eventKind)?.label[de ? "de" : "en"] ?? event.eventKind.replaceAll("_", " ")
    : null;

  return (
    <article className="event-detail">
      <Link to={{ pathname: "/calendar", search }} className="back-link">{de ? "Zurück zum Kalender" : "Back to calendar"}</Link>
      <header className="event-detail-hero">
        <div className="event-detail-heading">
          <div className="event-detail-type"><EventIcon eventKind={event.eventKind} /><EventMarker eventKind={event.eventKind} />{eventKindLabel ? <span>{eventKindLabel}</span> : null}</div>
          <EventTitle title={event.title} as="h1" />
          <p>{event.summary}</p>
          <div className="event-card-flags">{event.isPinned ? <PinnedBadge locale={locale} /> : null}{event.publicationState === "archived" ? <ArchivedBadge locale={locale} /> : null}{happeningNow(event, now) && (de ? "Läuft gerade" : "Happening now")}</div>
        </div>
        {eventImage ? <img src={eventImage} alt="" /> : null}
      </header>

      <div className="event-detail-grid">
        <section className="event-detail-main">
          <EventDescription bodyHtml={event.bodyHtml ?? ""} summary={event.summary} />
          {event.eventKind === "cafe_lingua" && current && <CafeTutors key={event.slug} event={event} />}
          {event.map ? <EventMap config={event.map} /> : null}
          {event.eventKind === "karaoke" && current ? <KaraokeEventFeature live={happeningNow(event, now)} key={event.slug} eventSlug={event.slug} eventTitle={event.title.full} /> : null}
          {event.registration ? <EventRegistrationForm key={event.slug} event={event} /> : null}
        </section>
        <aside className="event-detail-aside">
          <div className="card event-facts">
            <h2>{de ? "Eventdetails" : "Event details"}</h2>
            <dl className="detail-list">
              {event.startsAt ? <div><dt>{de ? "Datum und Zeit" : "Date and time"}</dt><dd><EventDate start={event.startsAt} end={event.endsAt} locale={locale} />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => downloadEventIcs(event)}>
                  <i className="bi bi-calendar-plus" aria-hidden="true" /> {de ? "Im Kalender speichern" : "Save to calendar"}
                </button></dd></div> : null}
              {event.venue ? <div><dt>{de ? "Ort" : "Venue"}</dt><dd>{event.venue}</dd></div> : null}
              {event.address ? <div><dt>{de ? "Adresse" : "Address"}</dt><dd>{event.address}{event.city ? `, ${event.city}` : ""}</dd></div> : null}
              {event.meetingPoint ? <div><dt>{de ? "Treffpunkt" : "Meeting point"}</dt><dd>{event.meetingPoint}</dd></div> : null}
              {event.destination ? <div><dt>{de ? "Ziel" : "Destination"}</dt><dd>{event.destination}</dd></div> : null}
              {event.eventPublicId ? <div><dt>{de ? "Event-ID" : "Event ID"}</dt><dd>{event.eventPublicId}</dd></div> : null}
            </dl>
            {event.registration ? <p>{event.registration.nonCancelledCount} {de ? "aktive Anmeldungen" : "non-cancelled applications"}</p> : null}
          </div>
          {event.socialLinks.length ? <div className="card"><h2>{de ? "Geteilt auf" : "Also published on"}</h2>{event.socialLinks.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.provider}{link.isSimulated ? ` (${de ? "simuliert" : "simulated"})` : ""}</a>)}</div> : null}
        </aside>
      </div>
    </article>
  );
}
