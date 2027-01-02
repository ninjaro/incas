import { Coordinates } from "../components/SectionLinks";
import { Link } from "react-router-dom";

import { useLocale } from "../i18n/LocaleContext";
import { assetUrl } from "../utils/assets";

export function JoinPage() {
  const { locale } = useLocale();
  const de = locale === "de";
  return (
    <>
      <header className="page-hero">
        <Coordinates />
        <h1>{de ? "Mitmachen" : "Join us"}</h1>
        <p>
          {de
            ? "INCAS wird komplett von Studierenden getragen. Es gibt keinen Mitgliedsbeitrag und keine Bewerbung: Such dir einfach den Weg aus, der zu dir passt."
            : "INCAS is run entirely by students. There is no membership fee and no application: pick whichever way in suits you."}
        </p>
      </header>

      <div className="join-layout">
        <aside className="wanted">
          <span className="wanted-pin" aria-hidden="true" />
          <span className="wanted-ring" aria-hidden="true" />
          <span className="wanted-stamp" aria-hidden="true">
            {de ? <>Kein Beitrag<b>KEIN CV</b>Keine Ausreden</> : <>No fee<b>NO CV</b>No excuses</>}
          </span>
          <div className="wanted-inner">
            <p className="wanted-top">Humboldt-Haus · Aachen</p>
            <h2>{de ? "GESUCHT" : "WANTED"}</h2>
            <p className="wanted-sub">{de ? "Neugierige Studierende, alle Nationalitäten" : "Curious students, all nationalities"}</p>
            <span className="wanted-rule" aria-hidden="true" />
            <div className="wanted-art"><img src={assetUrl("img/incas-logo.png") ?? ""} alt="INCAS" /></div>
            <ul className="wanted-list">
              {de ? (
                <>
                  <li>Zuletzt gesehen: beim Sprachenlernen über einem Kaffee</li>
                  <li>Bekannt für: Kochen für vierzig Leute</li>
                  <li>Keine Erfahrung nötig, kein Beitrag, keine Bewerbung</li>
                  <li>Hört auf: jede Sprache, die du ausprobierst</li>
                </>
              ) : (
                <>
                  <li>Last seen: learning a language over coffee</li>
                  <li>Known for: cooking for forty people</li>
                  <li>No experience required, no fee, no application</li>
                  <li>Answers to: any language you try</li>
                </>
              )}
            </ul>
            <p className="wanted-reward">
              <b>{de ? "Belohnung" : "Reward"}</b>
              <span>{de ? "Freunde auf vier Kontinenten" : "Friends on four continents"}</span>
            </p>
            <Link to="/about/team-meetings" className="btn btn-primary btn-sm">{de ? "Komm vorbei" : "Come and find us"}</Link>
            <p className="wanted-foot">{de ? "Dienstags · meist 19 Uhr · Pontstraße 41" : "Tuesdays · usually 7 PM · Pontstraße 41"}</p>
          </div>
          <div className="wanted-tears" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <span className="wanted-tear" key={index}><b>INCAS</b> · {de ? "Di · 1. OG" : "Tue · 1. OG"}</span>
            ))}
          </div>
        </aside>
        <div className="join-grid">
          <div className="card">
            <h3>{de ? "Komm zu einem Event" : "Come to an event"}</h3>
            <p>
              {de
                ? "Beim Internationalen Dienstag kannst du einfach vorbeikommen. Für Frühstück und Ausflüge melde dich bitte vorher an."
                : "Drop in on an International Tuesday and say hello. For breakfasts and trips, please register in advance."}
            </p>
            <Link to="/calendar" className="btn btn-primary btn-sm">{de ? "Was steht an?" : "See what's on"}</Link>
          </div>
          <div className="card">
            <h3>{de ? "Mach im Team mit" : "Join the team"}</h3>
            {de ? (
              <p>Du möchtest mitorganisieren? Das INCAS-Team trifft sich jeden <strong>Dienstag, meist um 19:00 Uhr, manchmal um 19:30 Uhr</strong> im INCAS-Büro im <strong>Humboldt-Haus (1. OG)</strong>. Das Treffen ist offen für alle: Komm einfach vorbei und lerne kennen, wer wir sind und was wir machen.</p>
            ) : (
              <p>Want to help organize things? The INCAS team meets every <strong>Tuesday, usually at 7 PM, sometimes at 7:30 PM</strong> in the INCAS office at <strong>Humboldt-Haus (first floor)</strong>. The meeting is open to everyone; just drop by and find out who we are and what we do.</p>
            )}
            <Link to="/about/team-meetings">{de ? "Teamtreffen" : "Team Meetings"}</Link>
          </div>
          <div className="card">
            <h3>{de ? "Sag Hallo" : "Say hello"}</h3>
            <p>
              {de
                ? "Hast du vorab Fragen? Schreib uns."
                : "Questions before you come? Send us a message."}
            </p>
            <div className="btn-row">
              <Link to="/contact" className="btn btn-primary btn-sm">{de ? "Kontakt" : "Contact"}</Link>
              <a href="https://www.instagram.com/incas_aachen/" className="btn btn-outline btn-sm" target="_blank" rel="noreferrer"><i className="bi bi-instagram" aria-hidden="true" /> Instagram</a>
              <a href="https://www.facebook.com/INCASAachen/" className="btn btn-outline btn-sm" target="_blank" rel="noreferrer"><i className="bi bi-facebook" aria-hidden="true" /> Facebook</a>
            </div>
          </div>
        </div>
      </div>

      <p className="tandem-note">
        {de
          ? <>Suchst du lieber eine Sprachpartnerin oder einen Sprachpartner? Das ist ein eigenes Programm: <Link to="/tandem">für das Sprachtandem anmelden</Link>.</>
          : <>Looking for a language partner instead? That is its own program: <Link to="/tandem">sign up for Language Tandem</Link>.</>}
      </p>
    </>
  );
}
