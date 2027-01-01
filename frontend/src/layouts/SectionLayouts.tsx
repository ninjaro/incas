import { Link, Navigate, Outlet, useLocation } from "react-router-dom";

import { SectionLinks } from "../components/SectionLinks";
import { localizedAboutItems } from "../domain/publicSections";
import { useLocale } from "../i18n/LocaleContext";

type SectionItem = { path: string; title: string; summary?: string };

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

export function AboutLayout() {
  const { locale } = useLocale();
  const de = locale === "de";
  const items = localizedAboutItems(locale).map((item) => ({ path: item.path, title: item.title, summary: item.summary }));
  const location = useLocation();
  const currentIndex = items.findIndex((item) => item.path === location.pathname);
  return (
    <section className="section-layout about-section">
      <SectionLinks label={de ? "Über-uns-Themen" : "About topics"} current={location.pathname} items={items} />
      <Outlet />
      <SectionPager items={items} currentIndex={currentIndex} de={de} />
    </section>
  );
}

export function OffersRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: "/events", search, hash }} replace />;
}

export function OffersLayout() {
  const { locale } = useLocale();
  return (
    <section className="section-layout offers-section">
      <Link className="ev-back" to="/events">{locale === "de" ? "Alle Events" : "All events"}</Link>
      <Outlet />
    </section>
  );
}
