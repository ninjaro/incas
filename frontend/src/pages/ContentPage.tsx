import { CafeTutors } from "../features/tutors/CafeTutors";
import { sortEvents, whenLabel } from "./eventFormats";
import { useEffect, type CSSProperties } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import type { ContentPageResponse, ContentSection } from "../api/types";
import { AuthoredContent } from "../components/AuthoredContent";
import { Loading } from "../components/ui";
import { useData } from "../data/DataProviderContext";
import { useAsync } from "../hooks/useAsync";
import { useLocale, useT } from "../i18n/LocaleContext";
import { assetUrl } from "../utils/assets";
import { SuggestEventForm } from "./SuggestEventPage";
import { TandemEmbeddedForm } from "./TandemFormPage";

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
  const next = sortEvents(posts.data?.events ?? []).find(event => event.eventKind === kind && event.isLive && event.startsAt);
  if (!next) return null;
  return <><p>{locale === "de" ? "Nächster Termin" : "Next date"} · <Link to={`/events/${next.slug}`}>{next.title.full} · {whenLabel(next.startsAt, locale)}</Link></p>
    {kind === "cafe_lingua" && <CafeTutors event={next} summaryOnly />}</>;
}

export function ContentArticle({ page }: { page: ContentPageResponse }) {
  const { site, locale } = useLocale();
  const kind = page.section === "offers" && site?.offers.pages.find(offer => offer.to === "/offers/" + page.slug)?.eventKind;
  const leadWithDate = kind === "cafe_lingua" || kind === "breakfast";
  const de = locale === "de";
  const { hash } = useLocation();

  // Deep links such as /privacy#tandem (used by the per-form privacy notices)
  // must scroll to the matching section once the injected HTML is mounted.
  useEffect(() => {
    if (!hash || hash.length < 2) return;
    const id = decodeURIComponent(hash.slice(1));
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash, page.bodyHtml]);

  const imageUrl = assetUrl(page.image);
  const imageStyle = {
    aspectRatio: page.imageAspectRatio ?? undefined,
    objectPosition: page.imageObjectPosition ?? undefined,
  } satisfies CSSProperties;
  return (
    <article className="content-page">
      <h1 className="content-page-title">{page.title}</h1>
      {leadWithDate && <NextOccurrence kind={kind} />}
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
      {kind && !leadWithDate && <NextOccurrence kind={kind} />}
      {page.form ? (
        <section id="page-form" className="embedded-page-form" aria-label={`${page.title} form`}>
          {page.form.type === "suggest_event" ? (
            <>
              <h2>{page.form.preset?.kind === "breakfast"
                ? (de ? "Ein Frühstück vorschlagen" : "Suggest a breakfast")
                : (de ? "Einen Länderabend vorschlagen" : "Suggest a Country Evening")}</h2>
              <SuggestEventForm initialKind={page.form.preset?.kind === "breakfast" ? "breakfast" : "country_evening"} />
            </>
          ) : (
            <TandemEmbeddedForm />
          )}
        </section>
      ) : null}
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
