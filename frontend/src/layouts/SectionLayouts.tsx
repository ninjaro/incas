import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";

import { SectionLinks } from "../components/SectionLinks";
import { allFormats, formatPath } from "../pages/eventFormats";
import { localizedAboutItems, sectionPath } from "../domain/publicSections";
import { useLocale } from "../i18n/LocaleContext";

type SectionItem = { path: string; title: string };

function SectionPager({ items, currentIndex, de }: { items: SectionItem[]; currentIndex: number; de: boolean }) {
  if (currentIndex < 0) return null;
  const previous = items[currentIndex - 1];
  const next = items[currentIndex + 1];
  if (!previous && !next) return null;
  return (
    <nav className="section-pager" aria-label={de ? "Seitennavigation" : "Page navigation"}>
      {previous ? <Link to={previous.path}><span>{de ? "Zurück" : "Previous"}</span><strong>{previous.title}</strong></Link> : <span />}
      {next ? <Link to={next.path}><span>{de ? "Weiter" : "Next"}</span><strong>{next.title}</strong></Link> : <span />}
    </nav>
  );
}

// Render only around successfully loaded pages, never around a 404 or retry screen.
export function SectionLayout({ section, children }: { section: "about" | "offers"; children: ReactNode }) {
  const { locale } = useLocale();
  const de = locale === "de";
  const current = sectionPath(useLocation().pathname);
  const items = section === "about" ? localizedAboutItems(locale)
    : allFormats(locale).map(format => ({ path: formatPath(format.key), title: format.title }));
  const currentIndex = items.findIndex(item => item.path === current);
  return (
    <section className={`section-layout ${section}-section`}>
      {section === "about"
        ? <SectionLinks label={de ? "Über-uns-Themen" : "About topics"} current={current} items={items} />
        : <Link className="ev-back" to="/events">{de ? "Alle Events" : "All events"}</Link>}
      {children}
      <SectionPager items={items} currentIndex={currentIndex} de={de} />
    </section>
  );
}

export function OffersRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: "/events", search, hash }} replace />;
}
