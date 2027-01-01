import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { EventRegistrationForm } from "../features/registration/EventRegistrationForm";
import { acceptsApplications, registrationLink } from "../domain/registration";
import { ErrorState, Loading } from "../components/ui";
import type { Locale, PublicPost } from "../api/types";
import { localizeDemoEvent } from "../data/fixtures";
import { useData } from "../data/DataProviderContext";
import { useAsync } from "../hooks/useAsync";
import { useLocale } from "../i18n/LocaleContext";
import { assetUrl } from "../utils/assets";
import { FoodFromEvents } from "./FoodFromEventsTab";
import {
  badgeParts,
  defaultArt,
  formatColumns,
  nextEventFor,
  pastRowFrom,
  posterArt,
  sortEvents,
  staticPast,
  whenLabel,
  whereLabel,
} from "./eventFormats";
import type { Format, PastRow } from "./eventFormats";

type EventsTab = "discover" | "register" | "food";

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
  onOpen,
}: {
  fmt: Format;
  next: PublicPost | null;
  locale: Locale;
  onOpen: (fmt: Format, source: HTMLElement) => void;
}) {
  const de = locale === "de";
  const nextLabel = (next && whenLabel(next.startsAt, locale)) ?? fmt.fallbackNext;
  const whereText = (next && whereLabel(next)) ?? fmt.fallbackWhere;
  const href = fmt.plainHref && next ? `/events/${next.slug}` : fmt.plainHref ?? `/events/archive?e=${fmt.key}`;

  const handleClick = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (fmt.plainHref) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onOpen(fmt, event.currentTarget);
  };

  return (
    <Link className={`poster pin-${fmt.pin}`} to={href} onClick={handleClick}>
      <span className="poster-band" aria-hidden="true" />
      <span className="poster-kicker">{fmt.kicker}</span>
      <h2>{fmt.title}</h2>
      <p className="poster-desc">{fmt.desc}</p>
      <span className="poster-rule" aria-hidden="true" />
      <span className="poster-meta">
        <span><b>{de ? "Nächstes" : "Next"}</b>{nextLabel}</span>
        {whereText && <span><b>{de ? "Wo" : "Where"}</b>{whereText}</span>}
      </span>
      <span className="poster-foot">
        <BookingTag event={next} locale={locale} />
        <span className="poster-more">{de ? "Mehr lesen" : "Read more"} <i className="bi bi-arrow-right" aria-hidden="true" /></span>
      </span>
    </Link>
  );
}

/* ---------- poster stack overlay ---------- */

const TURN_MS = 860;
const TURN_EASE = "cubic-bezier(0.32, 0.02, 0.18, 1)";

function PosterStack({
  fmt,
  next,
  past,
  locale,
  onClose,
  onRegister,
}: {
  fmt: Format;
  next: PublicPost | null;
  past: PastRow[];
  locale: Locale;
  onClose: () => void;
  onRegister: () => void;
}) {
  const de = locale === "de";
  const [page, setPage] = useState(0);
  const pageRef = useRef(0);
  const stackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const touch = useRef({ x: 0, y: 0, tracking: false });

  const go = useCallback((n: number) => {
    const clamped = Math.max(0, Math.min(2, n));
    const current = pageRef.current;
    if (clamped === current) return;
    const forward = clamped > current;
    const moving = cardRefs.current[forward ? current : clamped];
    pageRef.current = clamped;
    setPage(clamped);
    if (moving && typeof moving.animate === "function") {
      const flat = { transform: "rotateY(0deg) translateZ(0px)", opacity: 1, offset: 0 };
      const lift = { transform: "rotateY(-92deg) translateZ(34px)", opacity: 1, offset: forward ? 0.46 : 0.54 };
      const away = { transform: "rotateY(-168deg) translateZ(2px)", opacity: 0.12, offset: forward ? 1 : 0 };
      const keys = forward ? [flat, lift, away] : [away, lift, flat];
      const prev = moving.style.transition;
      moving.style.transition = "none";
      const anim = moving.animate(keys, { duration: TURN_MS, easing: TURN_EASE, fill: "none" });
      anim.onfinish = anim.oncancel = () => {
        moving.style.transition = prev;
      };
    }
    const target = cardRefs.current[clamped];
    if (target) target.scrollTop = 0;
  }, []);

  // Sync the stack's height to the top card so pages behind never spill out.
  useLayoutEffect(() => {
    const stack = stackRef.current;
    if (!stack) return;
    const cards = cardRefs.current.filter(Boolean) as HTMLElement[];
    const top = cardRefs.current[page];
    if (!top) return;
    const measure = () => {
      cards.forEach((card) => { card.style.height = ""; });
      const h = top.offsetHeight;
      stack.style.height = `${h}px`;
      cards.forEach((card) => { if (card !== top) card.style.height = `${h}px`; });
    };
    measure();
    top.querySelectorAll("img").forEach((img) => {
      if (!img.complete) img.addEventListener("load", measure, { once: true });
    });
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [page, fmt.key]);

  // Focus, keyboard and scroll lock for the dialog.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { onClose(); return; }
      if (event.key === "ArrowRight") go(pageRef.current + 1);
      if (event.key === "ArrowLeft") go(pageRef.current - 1);
      if (event.key === "Tab") {
        const stack = stackRef.current;
        if (!stack) return;
        const focusables = Array.from(
          stack.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
        ).filter((el) => el.offsetParent !== null || el === closeRef.current);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, [go, onClose]);

  const nextLabel = (next && whenLabel(next.startsAt, locale)) ?? fmt.fallbackNext;
  const whereText = (next && whereLabel(next)) ?? fmt.fallbackWhere;
  const badge = badgeParts(next?.startsAt ?? null, locale);
  const nextArt = next?.imageUrl ? assetUrl(next.imageUrl) : null;
  const nextEdition = de ? "Nächste Ausgabe" : "Next edition";
  const art = nextArt && next
    ? { src: nextArt, alt: de ? `Plakat für ${next.title.full}` : `Poster for ${next.title.full}`, caption: nextEdition }
    : posterArt(fmt.key, locale) ?? defaultArt(locale);
  const folio = (page: number) => de ? `Seite ${page} von 3` : `Page ${page} of 3`;

  const cardProps = (index: number) => ({
    "data-pos": String(index - page),
    ref: (el: HTMLElement | null) => { cardRefs.current[index] = el; },
    onClick: (event: ReactMouseEvent<HTMLElement>) => {
      if (index === page) return;
      if ((event.target as HTMLElement).closest("a, button")) return;
      go(index);
    },
  });

  return createPortal(
    <>
      <div className="ev-backdrop is-on" onClick={onClose} />
      <div
        className={`theme-parchment ev-stack is-on${fmt.pin === "olive" ? " is-olive" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={fmt.title}
        ref={stackRef}
        onTouchStart={(event) => {
          if (event.touches.length !== 1) return;
          touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY, tracking: true };
        }}
        onTouchEnd={(event) => {
          if (!touch.current.tracking) return;
          touch.current.tracking = false;
          const t = event.changedTouches[0];
          const dx = t.clientX - touch.current.x;
          const dy = t.clientY - touch.current.y;
          if (Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
          go(dx < 0 ? pageRef.current + 1 : pageRef.current - 1);
        }}
      >
        <button type="button" className="ev-close" aria-label={de ? "Schließen" : "Close"} onClick={onClose} ref={closeRef}>
          <i className="bi bi-x-lg" aria-hidden="true" />
        </button>

        <article className="ev-card is-poster" {...cardProps(0)}>
          <span className="ev-card-shade" aria-hidden="true" />
          <p className="ev-page-head">{nextEdition}</p>
          <div className="ev-poster-wrap">
            <figure className="ev-poster-art">
              <img src={assetUrl(art.src) ?? art.src} alt={art.alt} width={740} height={927} />
              {art.caption ? <figcaption>{art.caption}</figcaption> : null}
            </figure>
            <div className="ev-next-row">
              {badge ? (
                <span className="ev-date-badge" aria-hidden="true"><span>{badge.month}</span><strong>{badge.day}</strong></span>
              ) : null}
              <div>
                <h2>{next?.title.full ?? fmt.title}</h2>
                <p className="ev-when">{nextLabel}</p>
                <p className="ev-where">{whereText}</p>
              </div>
            </div>
          </div>
          <div className="ev-foot">
            <BookingTag event={next} locale={locale} />
            {next && <Link className="btn btn-outline btn-sm" to={`/events/${next.slug}`}>{de ? "Zum Event" : "Details"}</Link>}
            {next && acceptsApplications(next) && <button type="button" className="btn btn-primary btn-sm" onClick={onRegister}>{de ? "Ich bin dabei" : "Sign me up"}</button>}
            <button type="button" className="btn btn-outline btn-sm" onClick={() => go(1)}>
              {de ? "Wie es ist" : "What it is like"} <i className="bi bi-arrow-right" aria-hidden="true" />
            </button>
          </div>
          <span className="ev-folio">{folio(1)}</span>
        </article>

        <article className="ev-card" {...cardProps(1)}>
          <span className="ev-card-shade" aria-hidden="true" />
          <p className="ev-page-head">{de ? "Über" : "About"} {fmt.title}</p>
          <h3>{fmt.title}</h3>
          <span className="poster-kicker">{fmt.kicker}</span>
          <p className="poster-desc">{fmt.desc}</p>
          <span className="poster-rule" aria-hidden="true" />
          <span className="poster-meta">
            <span><b>{de ? "Nächstes" : "Next"}</b>{nextLabel}</span>
            <span><b>{de ? "Wo" : "Where"}</b>{whereText}</span>
          </span>
          <div className="ev-foot">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => go(0)}>
              <i className="bi bi-arrow-left" aria-hidden="true" /> {de ? "Zurück" : "Back"}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => go(2)}>
              {de ? "Frühere Ausgaben" : "See past editions"} <i className="bi bi-arrow-right" aria-hidden="true" />
            </button>
          </div>
          <span className="ev-folio">{folio(2)}</span>
        </article>

        <article className="ev-card" {...cardProps(2)}>
          <span className="ev-card-shade" aria-hidden="true" />
          <h3>{de ? "Frühere Ausgaben" : "Past editions"}</h3>
          <p className="ev-page-head">{de ? `${past.length} in diesem Jahr festgehalten` : `${past.length} on record this year`}</p>
          <div className="ev-past">
            {past.map((row) => (
              <div className="ev-past-row" key={`${row.date}-${row.title}`}>
                <span className="ev-past-when">{row.date}</span>
                <span>
                  <span className="ev-past-title">{row.title}</span>
                  <span className="ev-past-note">{row.note}</span>
                </span>
                <span className="ev-past-meta">{row.meta}</span>
              </div>
            ))}
          </div>
          <div className="ev-foot">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => go(1)}>
              <i className="bi bi-arrow-left" aria-hidden="true" /> {de ? "Zurück" : "Back"}
            </button>
            <Link className="btn btn-primary btn-sm" to={`/events/archive?e=${fmt.key}`}>{de ? "Ganzes Archiv öffnen" : "Open the full archive"}</Link>
          </div>
          <span className="ev-folio">{folio(3)}</span>
        </article>

        <div className="ev-pager">
          <button type="button" aria-label={de ? "Vorherige Seite" : "Previous page"} disabled={page === 0} onClick={() => go(page - 1)}>
            <i className="bi bi-chevron-left" aria-hidden="true" />
          </button>
          <span className="ev-dots">
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                type="button"
                aria-label={de ? `Seite ${i + 1}` : `Page ${i + 1}`}
                aria-current={i === page ? "true" : "false"}
                onClick={() => go(i)}
              />
            ))}
          </span>
          <button type="button" aria-label={de ? "Nächste Seite" : "Next page"} disabled={page === 2} onClick={() => go(page + 1)}>
            <i className="bi bi-chevron-right" aria-hidden="true" />
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}

/* ---------- registration letter ---------- */

function RegisterLetter({ events, preset, locale }: { events: PublicPost[]; preset: string | null; locale: Locale }) {
  const de = locale === "de";
  const navigate = useNavigate();
  const options = events.filter(acceptsApplications);
  const selected = options.find(event => event.slug === preset);
  if (!options.length) return <p role="status">{de ? "Zurzeit sind keine Anmeldungen offen." : "No events are accepting registrations right now."}</p>;

  return (
    <div className="register-layout">
      <section className="letter-sheet register-form" aria-label={de ? "Für ein Event anmelden" : "Register for an event"}>
        <span className="letter-stamp" aria-hidden="true"><img src={assetUrl("img/playful/stamp-globe.svg") ?? ""} alt="" /></span>
        <div className="letter-head"><span><b>INCAS</b> · Humboldt-Haus, Aachen</span><span>Pontstr. 41</span></div>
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

function tabFromHash(hash: string): EventsTab {
  if (hash.startsWith("#register")) return "register";
  if (hash === "#food") return "food";
  return "discover";
}

export function EventsPage() {
  const data = useData();
  const { locale } = useLocale();
  const de = locale === "de";
  const location = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState<EventsTab>(() => tabFromHash(location.hash));
  const preset = new URLSearchParams(location.search).get("event");
  const [stackFmt, setStackFmt] = useState<Format | null>(null);
  const posts = useAsync(() => data.getPublicPosts(), [data]);

  useEffect(() => {
    setTab(tabFromHash(location.hash));
    if (location.hash === "#register-tandem") navigate("/tandem", { replace: true });
    if (location.hash === "#register-join") navigate("/join", { replace: true });
  }, [location.hash, navigate]);

  const selectTab = (next: EventsTab) => {
    setTab(next);
    navigate(`#${next}`, { replace: true });
  };

  const events = useMemo(() => sortEvents(posts.data?.events ?? []), [posts.data]);
  const archived = posts.data?.archivedEvents ?? [];

  const pastFor = (fmt: Format): PastRow[] => {
    const real = archived
      .filter((event) => event.eventKind === fmt.kind)
      .slice(0, 4)
      .map((event) => pastRowFrom(data.isDemo ? localizeDemoEvent(event, locale) : event, locale));
    return real.length || !data.isDemo ? real : staticPast(fmt.key, locale);
  };

  const openRegisterFor = (fmt: Format) => {
    const next = nextEventFor(fmt, events);
    setStackFmt(null);
    if (next) navigate(registrationLink(next));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <header className="events-hero">
        <p className="hero-coords">50°46′ N · 6°05′ E · Aachen</p>
        {de
          ? <h1>So sind unsere <em>Events</em></h1>
          : <h1>What our events <em>are like</em></h1>}
        <p>
          {de
            ? "Jede Woche hängt etwas am Brett. Hier erfährst du, was dich bei jeder Art von Event erwartet, damit sich dein erster Besuch wie dein fünfter anfühlt."
            : "Every week there is something on the board. Here is what to expect at each kind of event, so your first visit feels like your fifth."}
        </p>
      </header>

      <div className="events-tabs" role="tablist" aria-label="Events">
        <button type="button" className="events-tab" role="tab" aria-selected={tab === "discover"} onClick={() => selectTab("discover")}>
          {de ? "Events entdecken" : "Discover events"}
        </button>
        <button type="button" className="events-tab" role="tab" aria-selected={tab === "register"} onClick={() => selectTab("register")}>
          {de ? "Für Events anmelden" : "Register for events"}
        </button>
        <button type="button" className="events-tab" role="tab" aria-selected={tab === "food"} onClick={() => selectTab("food")}>
          {de ? "Essen von Events" : "Food from events"}
        </button>
      </div>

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
                      next={nextEventFor(fmt, events)}
                      locale={locale}
                      onOpen={(f) => setStackFmt(f)}
                    />
                  ))}
                  {columnIndex === 2 ? (
                    <Link className="poster poster-note pin-orange" to="/suggest-event">
                      <span className="poster-band" aria-hidden="true" />
                      <span className="poster-kicker">{de ? "Deine Idee" : "Your idea"}</span>
                      <h2>{de ? "Event vorschlagen" : "Suggest an event"}</h2>
                      <p className="poster-desc">
                        {de
                          ? "Fehlt dir etwas? Sag uns, was du gern sehen würdest, und wir helfen dir, es ans Brett zu bringen."
                          : "Missing something? Tell us what you would like to see and we will help you put it on the board."}
                      </p>
                      <span className="poster-foot">
                        <span className="poster-more">{de ? "Schreib uns" : "Send us a note"} <i className="bi bi-arrow-right" aria-hidden="true" /></span>
                      </span>
                    </Link>
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="board-note">
            <h2>{de ? "Nichts für deine Woche dabei?" : "Nothing pinned for your week?"}</h2>
            <p>
              {de
                ? "Im Kalender steht jeder Termin, und neue Plakate hängen, sobald eine Gruppe einen bestätigt."
                : "The calendar has every date, and new posters go up as soon as a group confirms one."}
            </p>
          </div>

          <div className="events-cta">
            <h2>{de ? "Lust mitzumachen?" : "Ready to join one?"}</h2>
            <p>
              {de
                ? "Für Events mit begrenzten Plätzen nutze den "
                : "For events with limited places, use the "}
              <button type="button" className="btn-link-tab" onClick={() => { selectTab("register"); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                {de ? "Anmelde-Tab" : "registration tab"}
              </button>.
            </p>
            <div className="btn-row">
              <Link to="/calendar" className="btn btn-primary">{de ? "Kalender ansehen" : "View calendar"}</Link>
              <Link to="/" className="btn btn-outline">{de ? "Zur Startseite" : "Back to home"}</Link>
            </div>
          </div>
        </section>
      ) : tab === "food" ? (
        <FoodFromEvents />
      ) : (
        <section aria-label={de ? "Für Events anmelden" : "Register for events"}>
          {posts.loading ? <Loading /> : posts.error ? <ErrorState error={posts.error} onRetry={posts.reload} /> : <RegisterLetter events={events} preset={preset} locale={locale} />}
        </section>
      )}

      {stackFmt ? (
        <PosterStack
          fmt={stackFmt}
          next={nextEventFor(stackFmt, events)}
          past={pastFor(stackFmt)}
          locale={locale}
          onClose={() => setStackFmt(null)}
          onRegister={() => openRegisterFor(stackFmt)}
        />
      ) : null}
    </>
  );
}
