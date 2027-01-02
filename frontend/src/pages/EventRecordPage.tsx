import { useData } from "../data/DataProviderContext";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";

import { NotFound } from "../components/PublicPageState";
import type { Locale } from "../api/types";
import { useLocale } from "../i18n/LocaleContext";
import { archiveFormats } from "./eventFormats";
import { EDITION_RECORDS } from "./eventRecords";
import { assetUrl } from "../utils/assets";
import type { RecordDoc, Slide } from "./eventRecords";

const DOC_ICON: Record<string, string> = {
  Slides: "bi-easel2",
  PDF: "bi-file-earmark-pdf",
  Playlist: "bi-music-note-list",
  List: "bi-card-checklist",
};

const DOC_TYPE_DE: Record<string, string> = { Slides: "Folien", Playlist: "Playlist", List: "Liste" };

/** Demo of "kept slides": the deck opens in a paper slide viewer. */
function SlideViewer({ title, slides, locale, onClose }: { title: string; slides: Slide[]; locale: Locale; onClose: () => void }) {
  const de = locale === "de";
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const go = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(slides.length - 1, next));
    indexRef.current = clamped;
    setIndex(clamped);
  }, [slides.length]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { onClose(); return; }
      if (event.key === "ArrowRight") go(indexRef.current + 1);
      if (event.key === "ArrowLeft") go(indexRef.current - 1);
      if (event.key === "Tab") {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = Array.from(panel.querySelectorAll<HTMLElement>("button:not([disabled])"));
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, [go, onClose]);

  const slide = slides[index];

  return createPortal(
    <>
      <div className="slides-backdrop" onClick={onClose} />
      <div className="theme-parchment slides-panel" role="dialog" aria-modal="true" aria-label={title} ref={panelRef}>
        <button type="button" className="ev-close" aria-label={de ? "Schließen" : "Close"} onClick={onClose} ref={closeRef}>
          <i className="bi bi-x-lg" aria-hidden="true" />
        </button>
        <p className="slides-title">{title}</p>
        <div className={`slide tone-${slide.tone ?? "cream"}${slide.image ? " has-image" : ""}`}>
          <div className="slide-body">
            {slide.kicker ? <span className="slide-kicker">{slide.kicker}</span> : null}
            <h3>{slide.title}</h3>
            {slide.lines?.length ? (
              <ul>
                {slide.lines.map((line) => <li key={line}>{line}</li>)}
              </ul>
            ) : null}
          </div>
          {slide.image ? (
            <figure className="slide-photo">
              <span className="tape" aria-hidden="true" />
              <img src={assetUrl(slide.image) ?? slide.image} alt="" />
            </figure>
          ) : null}
          <span className="slide-folio">{index + 1} / {slides.length}</span>
        </div>
        <div className="ev-pager slides-pager">
          <button type="button" aria-label={de ? "Vorherige Folie" : "Previous slide"} disabled={index === 0} onClick={() => go(index - 1)}>
            <i className="bi bi-chevron-left" aria-hidden="true" />
          </button>
          <span className="ev-dots">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={de ? `Folie ${i + 1}` : `Slide ${i + 1}`}
                aria-current={i === index ? "true" : "false"}
                onClick={() => go(i)}
              />
            ))}
          </span>
          <button type="button" aria-label={de ? "Nächste Folie" : "Next slide"} disabled={index === slides.length - 1} onClick={() => go(index + 1)}>
            <i className="bi bi-chevron-right" aria-hidden="true" />
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}

export function EventRecordPage() {
  const { isDemo } = useData();
  const { record: recordId } = useParams();
  const record = recordId && Object.hasOwn(EDITION_RECORDS, recordId) ? EDITION_RECORDS[recordId] : undefined;
  const [openDeck, setOpenDeck] = useState<RecordDoc | null>(null);
  const { locale } = useLocale();
  const de = locale === "de";

  useEffect(() => {
    if (record) {
      window.scrollTo({ top: 0 });
      setOpenDeck(null);
    }
  }, [record?.id]);

  if (!isDemo || !record) return <NotFound />;
  const time = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" });
  const fmt = archiveFormats(locale).find((entry) => entry.key === record.formatKey);

  return (
    <>
      <Link to={`/events/archive?e=${record.formatKey}`} className="ev-back">
        <i className="bi bi-arrow-left" aria-hidden="true" /> {de
          ? `Zurück zum Archiv: ${fmt?.title ?? "Event"}`
          : `Back to the ${fmt?.title ?? "event"} archive`}
      </Link>
      <header className="ev-hero rec-hero">
        <p className="hero-coords">{de ? "Vom Team aufbewahrt" : "Kept by the team"} · {record.date[locale]}</p>
        <h1>{record.title[locale]}</h1>
        <p>{record.intro[locale]}</p>
        <p className="rec-meta">{record.meta[locale]}</p>
      </header>

      {record.photos.length ? (
        <section className="rec-section" aria-label={de ? "Fotos vom Event" : "Photos from the event"}>
          <h2 className="rec-heading"><span className="rec-no">N° 01</span> {de ? "So sah es aus" : "How it looked"}</h2>
          <div className="rec-photos">
            {record.photos.map((photo, index) => (
              <figure className="rec-photo" key={photo.src + index}>
                <span className="tape" aria-hidden="true" />
                <img src={assetUrl(photo.src) ?? photo.src} alt={photo.caption[locale]} loading="lazy" />
                <figcaption>{photo.caption[locale]}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ) : null}

      {record.protocol.length ? (
        <section className="rec-section" aria-label={de ? "Ablauf des Events" : "How the event went"}>
          <h2 className="rec-heading"><span className="rec-no">N° 02</span> {de ? "Das Protokoll" : "The protocol"}</h2>
          <div className="rec-protocol">
            {record.protocol.map((step) => (
              <div className="rec-step" key={step.time + step.what[locale]}>
                <span className="rec-step-time">{time.format(new Date(`2000-01-01T${step.time}`))}</span>
                <span className="rec-step-what">{step.what[locale]}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {record.dishes.length ? (
        <section className="rec-section" aria-label={de ? "Gerichte" : "The food"}>
          <h2 className="rec-heading"><span className="rec-no">N° 03</span> {de ? "Die Gerichte" : "The food"}</h2>
          <div className="rec-dishes">
            {record.dishes.map((dish) => <article className="rec-dish" key={dish.name}><h3>{dish.name}</h3><p>{dish.note[locale]}</p></article>)}
          </div>
        </section>
      ) : null}

      {record.documents.length ? (
        <section className="rec-section" aria-label={de ? "Folien und Dokumente" : "Slides and documents"}>
          <h2 className="rec-heading"><span className="rec-no">N° {record.dishes.length ? "04" : "03"}</span> {de ? "Folien und Dokumente" : "Slides and documents"}</h2>
          <div className="rec-docs">
            {record.documents.map((doc) => {
              const inner = (
                <>
                  <i className={`bi ${DOC_ICON[doc.type] ?? "bi-file-earmark"}`} aria-hidden="true" />
                  <span className="rec-doc-body">
                    <strong>{doc.title[locale]}</strong>
                    <span>{doc.info[locale]}</span>
                  </span>
                  {doc.slides ? (
                    <span className="rec-doc-open">{de ? "Folien ansehen" : "View the slides"} <i className="bi bi-arrow-right" aria-hidden="true" /></span>
                  ) : null}
                  <span className="doc-type-badge">{de ? DOC_TYPE_DE[doc.type] ?? doc.type : doc.type}</span>
                </>
              );
              return doc.slides ? (
                <button type="button" className="rec-doc is-openable" key={doc.title[locale]} onClick={() => setOpenDeck(doc)}>
                  {inner}
                </button>
              ) : (
                <div className="rec-doc" key={doc.title[locale]}>{inner}</div>
              );
            })}
          </div>
          <p className="rec-docs-note">
            {de
              ? "Das Team bewahrt diese nach jeder Ausgabe auf. Frag beim Dienstagstreffen oder schreib uns, um eine Kopie zu bekommen."
              : "The team keeps these after every edition. Ask at a Tuesday meeting or message us to get a copy."}
          </p>
        </section>
      ) : null}

      {openDeck?.slides ? (
        <SlideViewer title={openDeck.title[locale]} slides={openDeck.slides} locale={locale} onClose={() => setOpenDeck(null)} />
      ) : null}
    </>
  );
}
