import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";

import type { ContentPageResponse, ContentSection } from "../api/types";
import { AuthoredContent } from "../components/AuthoredContent";
import { EventAvailability, EventPaymentNotice } from "../components/events";
import { isNotFoundError, NotFound, PageLoadError } from "../components/PublicPageState";
import { Coordinates } from "../components/SectionLinks";
import { Loading } from "../components/ui";
import { useData } from "../data/DataProviderContext";
import { localizeDemoEvent } from "../data/fixtures";
import { acceptsApplications, registrationLink } from "../domain/registration";
import { CafeTutors } from "../features/tutors/CafeTutors";
import { useAsync } from "../hooks/useAsync";
import { useEventClock } from "../hooks/useEventClock";
import { useLocale } from "../i18n/LocaleContext";
import { SectionLayout } from "../layouts/SectionLayouts";
import { assetUrl } from "../utils/assets";
import { archiveFormats, formatPath, happeningNow, nextEventFor, whereLabel, whenLabel } from "./eventFormats";
import { SuggestEventForm } from "./SuggestEventPage";

export function FormatArticle({ kind, title, intro, children }: {
  kind?: string | null;
  title: string;
  intro?: ReactNode;
  children?: ReactNode;
}) {
  const data = useData();
  const { locale } = useLocale();
  const de = locale === "de";
  const format = archiveFormats(locale).find(fmt => fmt.kind === kind);
  const posts = useAsync(() => kind ? data.getPublicPosts() : Promise.resolve(null), [data, kind]);
  useEventClock(posts.data?.events);
  const event = format && nextEventFor(format, posts.data?.events ?? []);
  const next = event && data.isDemo ? localizeDemoEvent(event, locale) : event;
  const booking = next?.registration;
  const breakfast = kind === "breakfast";
  if (posts.error) return <PageLoadError retry={posts.reload} />;
  return (
    <SectionLayout section="offers">
      <article className="content-page">
        <header className="events-hero">
          <Coordinates />
          <h1>{title}</h1>
          {intro}
        </header>
        {format && <div className="format-date">
          {posts.loading ? <Loading /> : next ? <>
            <p>{happeningNow(next) ? (de ? "Läuft gerade" : "Happening now") : (de ? "Nächster Termin" : "Next date")}
              {" · "}<Link to={`/events/${next.slug}`}>{next.title.full} · {whenLabel(next.startsAt, locale)}</Link>
              {whereLabel(next) && " · " + whereLabel(next)}</p>
            {kind === "cafe_lingua" && <CafeTutors key={next.slug} event={next} summaryOnly />}
            {booking?.hasQueue && (breakfast || kind === "trip") && <>
              <EventPaymentNotice event={next} locale={locale} />
              {breakfast && <p>{de ? "Die Plätze vergeben wir in der Reihenfolge der Anmeldungen." : "Places are assigned in order of registration."}</p>}
              <div className="btn-row">
                {acceptsApplications(next) && <Link className="btn btn-primary btn-sm" to={registrationLink(next)}>
                  {booking.availability === "waiting_list" ? (de ? "Auf die Warteliste" : "Join the waiting list")
                    : breakfast ? (de ? "Zum Frühstück anmelden" : "Register for breakfast")
                    : (de ? "Zum Ausflug anmelden" : "Register for the trip")}
                </Link>}
                <EventAvailability registration={booking} locale={locale} />
              </div>
            </>}
          </> : <p>{de ? "Noch kein Termin angekündigt." : "No date announced yet."}{" "}
            <Link to="/calendar">{de ? "Zum Kalender" : "View calendar"}</Link></p>}
          <Link to={"/events/archive?e=" + format.key}>{de ? "Vergangene Treffen" : "Past meetings"}</Link>
        </div>}
        {children}
      </article>
    </SectionLayout>
  );
}

export function ContentArticle({ page }: { page: ContentPageResponse }) {
  const { locale } = useLocale();
  const meetings = page.slug === "team-meetings";
  const { hash, search } = useLocation();

  // Deep links such as /privacy#tandem (used by the per-form privacy notices)
  // must scroll to the matching section once the injected HTML is mounted.
  useEffect(() => {
    if (!hash || hash.length < 2) return;
    const id = decodeURIComponent(hash.slice(1));
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash, page.bodyHtml]);

  if (page.slug === "language-tandem" && hash === "#page-form") {
    return <Navigate to={{ pathname: "/tandem", search }} replace />;
  }

  const imageUrl = assetUrl(page.image);
  const imageStyle = {
    aspectRatio: page.imageAspectRatio ?? undefined,
    objectPosition: page.imageObjectPosition ?? undefined,
  } satisfies CSSProperties;
  const body = <AuthoredContent html={page.bodyHtml} />;
  const content = (
    <>
      {imageUrl ? (
        <img
          className="content-page-image"
          src={imageUrl}
          alt={page.imageAlt}
          width={page.imageWidth ?? undefined}
          height={page.imageHeight ?? undefined}
          loading={page.imagePriority ? "eager" : "lazy"}
          fetchPriority={page.imagePriority ? "high" : "auto"}
          style={imageStyle}
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : null}
      {!meetings && body}
      {page.form?.type === "suggest_event" && (
        <section id="page-form" className="embedded-page-form" aria-label={page.title}>
          <SuggestEventForm embedded initialKind={page.form.preset?.kind === "breakfast" ? "breakfast" : "country_evening"} />
        </section>
      )}
    </>
  );
  if (page.section === "offers") {
    const kind = archiveFormats(locale).find(format => formatPath(format.key) === "/offers/" + page.slug)?.kind;
    return <FormatArticle title={page.title} kind={kind}>{content}</FormatArticle>;
  }
  if (meetings) {
    return (
      <SectionLayout section="about">
        <article className="content-page team-meetings">
          <header className="events-hero">
            <Coordinates />
            <h1>Team{locale === "de" ? <em>treffen</em> : <> <em>Meetings</em></>}</h1>
            {body}
          </header>
          {content}
        </article>
      </SectionLayout>
    );
  }
  return <article className="content-page"><h1 className="content-page-title">{page.title}</h1>{content}</article>;
}

export function ContentPage({
  slug: fixedSlug,
  section,
}: {
  slug?: string;
  section?: ContentSection;
}) {
  const data = useData();
  const { locale } = useLocale();
  const params = useParams();
  const slug = fixedSlug ?? params.slug ?? "";
  const state = useAsync<ContentPageResponse>(
    () => data.getContent(slug, locale, section),
    [slug, locale, section],
  );

  if (state.loading) return <Loading />;
  if (isNotFoundError(state.error)) return <NotFound />;
  if (state.error || !state.data) return <PageLoadError retry={state.reload} />;
  return <ContentArticle page={state.data} />;
}
