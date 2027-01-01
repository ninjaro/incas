import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Coordinates, SectionLinks } from "../components/SectionLinks";
import { useEventClock } from "../hooks/useEventClock";
import { toDateTimeLocal } from "../utils/datetime";
import { EventRegistrationForm } from "../features/registration/EventRegistrationForm";
import { acceptsApplications } from "../domain/registration";
import { ErrorState, Loading } from "../components/ui";
import type { Locale, PublicPost } from "../api/types";
import { localizeDemoEvent } from "../data/fixtures";
import { useData } from "../data/DataProviderContext";
import { useAsync } from "../hooks/useAsync";
import { useLocale } from "../i18n/LocaleContext";
import { assetUrl } from "../utils/assets";
import { formatColumns, formatPath, happeningNow, upcomingEvents, whenLabel, whereLabel } from "./eventFormats";
import type { Format } from "./eventFormats";

/* ---------- board poster ---------- */

function BookingTag({ event, locale }: { event: PublicPost | null; locale: Locale }) {
  if (!event) return null;
  const de = locale === "de";
  const queue = event.registration;
  const label = !queue ? (de ? "Einfach vorbeikommen" : "Just show up")
    : !acceptsApplications(event) ? (de ? "Anmeldung geschlossen" : "Registration closed")
    : queue.availability === "waiting_list" ? (de ? "Warteliste" : "Waiting list")
    : (de ? "Anmeldung erforderlich" : "Registration required");
  const price = queue?.priceCents ? new Intl.NumberFormat(locale, { style: "currency", currency: queue.currency }).format(queue.priceCents / 100) : "";
  return <span className={queue ? "poster-tag is-req" : "poster-tag"}>{label}{price && " · "}{price}{queue?.isDeposit && (de ? " Kaution" : " deposit")}</span>;
}

function BoardPoster({
  fmt,
  next,
  locale,
}: {
  fmt: Format;
  next: PublicPost | null;
  locale: Locale;
}) {
  const de = locale === "de";
  const nextLabel = (next && whenLabel(next.startsAt, locale)) ?? fmt.fallbackNext;
  const whereText = (next && whereLabel(next)) ?? fmt.fallbackWhere;
  const proposal = fmt.kind === "breakfast" || fmt.kind === "country_evening";
  const active = next && happeningNow(next);
  return (
    <article className={`poster pin-${fmt.pin}`}>
      <span className="poster-band" aria-hidden="true" />
      <span className="poster-kicker">{fmt.kicker}</span>
      <h2><Link className="poster-link" to={formatPath(fmt.key)}>{fmt.title}</Link></h2>
      <p className="poster-desc">{fmt.desc}</p>
      <span className="poster-rule" aria-hidden="true" />
      <span className="poster-meta">
        <span><b>{active ? (de ? "Läuft gerade" : "Happening now") : (de ? "Nächstes" : "Next")}</b>{nextLabel}</span>
        {whereText && <span><b>{de ? "Wo" : "Where"}</b>{whereText}</span>}
      </span>
      <span className="poster-foot">
        <BookingTag event={next} locale={locale} />
        {next && <Link to={`/events/${next.slug}`}>{de ? "Zum Termin" : "Event details"}</Link>}
        {proposal && <Link to={fmt.kind === "breakfast" ? formatPath(fmt.key) + "#page-form" : "/suggest-event?kind=country_evening"}>
          {fmt.kind === "breakfast" ? (de ? "Frühstück vorschlagen" : "Suggest a breakfast")
            : (de ? "Ein Land vorstellen" : "Present a country")}
        </Link>}
        {!fmt.kind && <Link to="/tandem">{de ? "Zum Sprachtandem anmelden" : "Apply for a tandem"}</Link>}
        <span className="poster-more" aria-hidden="true">{de ? "Mehr lesen" : "Read more"} <i className="bi bi-arrow-right" /></span>
      </span>
    </article>
  );
}

/* ---------- registration letter ---------- */

function RegisterLetter({ events, preset, locale }: { events: PublicPost[]; preset: string | null; locale: Locale }) {
  const de = locale === "de";
  const navigate = useNavigate();
  const { isDemo } = useData();
  const [year, month] = toDateTimeLocal(new Date().toISOString()).split("-").map(Number);
  const horizon = year * 12 + month + 1;
  const options = events.filter(acceptsApplications).filter(event => {
    if (!isDemo || preset === event.slug) return true;
    const [y, m] = toDateTimeLocal(event.startsAt).split("-").map(Number);
    return y * 12 + m <= horizon;
  });
  const selected = options.find(event => event.slug === preset);
  if (!options.length) return <p role="status">{de ? "Zurzeit sind keine Anmeldungen offen." : "No events are accepting registrations right now."}</p>;

  return (
    <div className="register-layout">
      <section className="letter-sheet register-form" aria-label={de ? "Für ein Event anmelden" : "Register for an event"}>
        <span className="letter-stamp" aria-hidden="true"><img src={assetUrl("img/playful/stamp-globe.svg") ?? ""} alt="" /></span>
        <div className="letter-head"><span><b>INCAS</b> · Aachen</span></div>
        <h2>{de ? "Ich bin dabei" : "Sign me up"}</h2>
        <p className="letter-salutation">{de ? "Liebes INCAS-Team, ich möchte dabei sein bei:" : "Dear INCAS team, I would like to come along to:"}</p>
        {preset && !selected && <p role="status">{de ? "Anmeldung für diesen Termin nicht möglich." : "This date is not accepting registrations."}</p>}
        <label className="field">
          <span className="field-label">Event</span>
          <select value={selected?.slug ?? ""} onChange={e => navigate("/events?event=" + encodeURIComponent(e.target.value) + "#register", { replace: true })}>
            <option value="">{de ? "Event auswählen" : "Choose an event"}</option>
            {options.map(event => <option key={event.slug} value={event.slug}>{event.title.full} · {whenLabel(event.startsAt, locale)}</option>)}
          </select>
        </label>
        {selected && whereLabel(selected) && <p><strong>{de ? "Treffpunkt" : "Meeting point"}:</strong> {whereLabel(selected)}</p>}
        {selected && <EventRegistrationForm key={selected.slug} event={selected} letter />}
      </section>
      <aside className="register-aside">
        {selected && <Link className="btn btn-outline" to={`/events/${selected.slug}`}>{de ? "Eventdetails" : "Event details"}</Link>}
        <div className="card">
          <h3>{de ? "Nach der Anmeldung" : "After you register"}</h3>
          <p>{de ? "Bewahre den privaten Link mit deiner Anmelde-ID auf, um deinen Status zu prüfen." : "Keep the private link with your application ID to check your status."}</p>
        </div>
      </aside>
    </div>
  );
}

/* ---------- page ---------- */

export function EventsPage() {
  const data = useData();
  const { locale } = useLocale();
  const de = locale === "de";
  const location = useLocation();
  const tab = location.hash === "#register" ? "register" : "discover";
  const preset = new URLSearchParams(location.search).get("event");
  const posts = useAsync(() => data.getPublicPosts(), [data]);
  const now = useEventClock(posts.data?.events);
  const events = upcomingEvents(posts.data?.events ?? [], now)
    .map(event => data.isDemo ? localizeDemoEvent(event, locale) : event);

  if (location.hash === "#register-tandem") return <Navigate to="/tandem" replace />;
  if (location.hash === "#register-join") return <Navigate to="/join" replace />;
  if (location.hash === "#food") return <Navigate to="/events#discover" replace />;

  return (
    <>
      <header className="events-hero">
        <Coordinates />
        {de
          ? <h1>So sind unsere <em>Events</em></h1>
          : <h1>What our events <em>are like</em></h1>}
        <p>
          {de
            ? "Jede Woche hängt etwas am Brett. Hier erfährst du, was dich bei jeder Art von Event erwartet, damit sich dein erster Besuch wie dein fünfter anfühlt."
            : "Every week there is something on the board. Here is what to expect at each kind of event, so your first visit feels like your fifth."}
        </p>
      </header>

      <SectionLinks label="Events" current={"/events#" + tab} items={[
        { path: "/events#discover", title: de ? "Entdecken" : "Discover" },
        { path: "/events#register", title: de ? "Anmelden" : "Register" },
      ]} />

      {tab === "discover" ? (
        <section aria-label={de ? "Events entdecken" : "Discover events"}>
          <p className="events-note">
            {de
              ? "Das meiste, was wir machen, ist kostenlos, und du kannst einfach vorbeikommen. Ob du dich anmelden musst, steht beim jeweiligen Termin."
              : "Most of what we do is free and you can simply walk in. Check the individual date for booking requirements."}
          </p>

          <div className="board">
            <div className="board-cols">
              {formatColumns(locale).map((column, columnIndex) => (
                <div className="board-col" key={columnIndex}>
                  {column.map((fmt) => (
                    <BoardPoster
                      key={fmt.key}
                      fmt={fmt}
                      next={fmt.kind ? events.find(event => event.eventKind === fmt.kind) ?? null : null}
                      locale={locale}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          <p className="board-note">
            {de ? "Eine andere Idee? " : "Have another idea? "}
            <Link to="/contact?form=general">{de ? "Schreib uns" : "Contact us"}</Link>
            {" · "}<Link to="/calendar">{de ? "Alle Termine" : "View calendar"}</Link>
          </p>
        </section>
      ) : (
        <section aria-label={de ? "Für Events anmelden" : "Register for events"}>
          {posts.loading ? <Loading /> : posts.error ? <ErrorState error={posts.error} onRetry={posts.reload} /> : <RegisterLetter events={events} preset={preset} locale={locale} />}
        </section>
      )}

    </>
  );
}
