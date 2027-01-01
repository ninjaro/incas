import { CafeTutors } from "../features/tutors/CafeTutors";
import { useEventClock } from "../hooks/useEventClock";
import { localizeDemoEvent } from "../data/fixtures";
import { archiveFormats, happeningNow, upcomingEvents, whereLabel, whenLabel } from "./eventFormats";
import { useEffect, type CSSProperties } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";

import type { ContentPageResponse, ContentSection } from "../api/types";
import { AuthoredContent } from "../components/AuthoredContent";
import { Loading } from "../components/ui";
import { useData } from "../data/DataProviderContext";
import { useAsync } from "../hooks/useAsync";
import { useLocale, useT } from "../i18n/LocaleContext";
import { assetUrl } from "../utils/assets";
import { SuggestEventForm } from "./SuggestEventPage";


export function isNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; status?: number };
  return err.code === "not_found" || err.status === 404;
}

export function ContentNotFound() {
  const t = useT();
  return (
    <div className="state-box">
      <h1>{t("content.not_found_title")}</h1>
      <p>{t("content.not_found_body")}</p>
    </div>
  );
}

function NextOccurrence({ kind }: { kind: string }) {
  const data = useData();
  const { locale } = useLocale();
  const posts = useAsync(() => data.getPublicPosts(), [data]);
  const now = useEventClock(posts.data?.events);
  const event = upcomingEvents(posts.data?.events ?? [], now).find(item => item.eventKind === kind);
  const next = event && data.isDemo ? localizeDemoEvent(event, locale) : event;
  const format = archiveFormats(locale).find(fmt => fmt.kind === kind);
  const de = locale === "de";
  return <>
    {next ? <p>{happeningNow(next, now) ? (de ? "Läuft gerade" : "Happening now") : (de ? "Nächster Termin" : "Next date")}
      {" · "}<Link to={`/events/${next.slug}`}>{next.title.full} · {whenLabel(next.startsAt, locale)}</Link>
      {whereLabel(next) && " · " + whereLabel(next)}</p>
      : !posts.loading && <Link to="/calendar">{de ? "Zum Kalender" : "View calendar"}</Link>}
    {next && kind === "cafe_lingua" && <CafeTutors key={next.slug} event={next} summaryOnly />}
    {format && <p><Link to={"/events/archive?e=" + format.key}>{de ? "Vergangene Treffen" : "Past meetings"}</Link></p>}
  </>;
}

export function ContentArticle({ page }: { page: ContentPageResponse }) {
  const { site, locale } = useLocale();
  const kind = page.section === "offers" && site?.offers.pages.find(offer => offer.to === "/offers/" + page.slug)?.eventKind;
  const de = locale === "de";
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
  return (
    <article className="content-page">
      <h1 className="content-page-title">{page.title}</h1>
      {kind && <NextOccurrence kind={kind} />}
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
      <AuthoredContent html={page.bodyHtml} />
      {page.form?.type === "suggest_event" && (
        <section id="page-form" className="embedded-page-form" aria-label={page.title}>
          <h2>{page.form.preset?.kind === "breakfast"
            ? (de ? "Ein Frühstück vorschlagen" : "Suggest a breakfast")
            : (de ? "Ein Land vorstellen" : "Present a country")}</h2>
          <SuggestEventForm initialKind={page.form.preset?.kind === "breakfast" ? "breakfast" : "country_evening"} />
        </section>
      )}
    </article>
  );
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
  const t = useT();
  const params = useParams();
  const slug = fixedSlug ?? params.slug ?? "";
  const state = useAsync<ContentPageResponse>(
    () => data.getContent(slug, locale, section),
    [slug, locale, section],
  );

  if (state.loading) return <Loading />;
  if (state.error || !state.data) {
    if (isNotFoundError(state.error)) return <ContentNotFound />;
    return (
      <div className="state-box state-error" role="alert">
        <h1>{t("content.error_title")}</h1>
        <p>{t("content.error_body")}</p>
      </div>
    );
  }
  return <ContentArticle page={state.data} />;
}
