import { Link } from "react-router-dom";

import { useLocale } from "../i18n/LocaleContext";
import { assetUrl } from "../utils/assets";

export function isNotFoundError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  return ("status" in error && error.status === 404) || ("code" in error && error.code === "not_found");
}

export function NotFound({ event = false }: { event?: boolean }) {
  const { locale, site } = useLocale();
  const copy = site?.locale === locale ? site.strings : undefined;
  const de = locale === "de";
  const home = { to: "/", label: de ? "Zur Startseite" : "Back home" };
  const calendar = { to: "/calendar", label: de ? "Zum Kalender" : "View calendar" };
  return (
    <section className="public-not-found">
      <img src={assetUrl("img/incas-whale-horizon.svg") ?? ""} alt="" width="1040" height="872" />
      <div>
        <p className="page-kicker">404</p>
        <h1>{event ? (de ? "Veranstaltung nicht gefunden" : "Event not found") : copy?.["content.not_found_title"] ?? (de ? "Seite nicht gefunden" : "Page not found")}</h1>
        <p>{copy?.["content.not_found_body"] ?? (de ? "Der Link ist vielleicht veraltet." : "The link may be out of date.")}</p>
        <div className="btn-row">
          {(event ? [calendar, home] : [home, calendar]).map(({ to, label }, index) =>
            <Link key={to} to={to} className={index ? "btn btn-outline" : "btn btn-primary"}>{label}</Link>)}
        </div>
      </div>
    </section>
  );
}

export function PageLoadError({ retry }: { retry: () => void }) {
  const { locale, site } = useLocale();
  const copy = site?.locale === locale ? site.strings : undefined;
  return (
    <div className="state-box state-error" role="alert">
      <h1>{copy?.["content.error_title"] ?? (locale === "de" ? "Etwas ist schiefgelaufen" : "Something went wrong")}</h1>
      <p>{copy?.["content.error_body"] ?? (locale === "de" ? "Bitte versuche es später erneut." : "Please try again later.")}</p>
      <button type="button" className="btn btn-outline btn-sm" onClick={retry}>
        {locale === "de" ? "Erneut versuchen" : "Try again"}
      </button>
    </div>
  );
}
