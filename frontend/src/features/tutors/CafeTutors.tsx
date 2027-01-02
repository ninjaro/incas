import { useState, type FormEvent } from "react";

import type { PublicPost } from "../../api/types";
import { useColorScheme } from "../../appearance/ColorScheme";
import dayBoat from "./harbour-day.webp";
import nightBoat from "./harbour-night.webp";
import { EmptyState, ErrorState, Loading, PageHeader } from "../../components/ui";
import { useData } from "../../data/DataProviderContext";
import { useAsync } from "../../hooks/useAsync";
import { useLocale } from "../../i18n/LocaleContext";
import { whenLabel } from "../../pages/eventFormats";

// Group by language, not flag: several languages can share a country or a pennant.
const aliases = new Map<string, string>();
for (const [language, ...names] of [
  ["polish", "polnisch", "polski", "pl-pl"],
  ["italian", "italienisch", "italiano", "it-it"],
  ["japanese", "japanisch", "日本語", "ja-jp"],
  ["english", "englisch", "en-us", "en-gb"],
  ["german", "deutsch", "de-de"],
  ["french", "französisch", "français", "fr-fr"],
  ["dutch", "niederländisch", "nederlands", "nl-nl"],
  ["arabic", "arabisch", "العربية"],
]) {
  for (const name of names) aliases.set(name, language);
}

function languageKey(label: string) {
  const name = label.normalize().trim().replace(/\s+/gu, " ").toLowerCase();
  return aliases.get(name) ?? name;
}

const flags = new Map([
  ["polish", "pl"], ["italian", "it"], ["japanese", "jp"],
  ["de-de", "de"], ["fr-fr", "fr"], ["nl-nl", "nl"],
]);

export function LanguageHarbour({ languages, de }: { languages: string[]; de: boolean }) {
  const { dark } = useColorScheme();
  const tables = new Map<string, string>();
  for (const raw of languages) {
    const label = raw.trim();
    const key = languageKey(label);
    if (label && !tables.has(key)) tables.set(key, label);
  }
  if (!tables.size) return null;

  return (
    <section>
      <h2>{de ? "Bestätigte Sprachtische" : "Confirmed language tables"}</h2>
      <ul className="language-harbour">
        {Array.from(tables, ([key, label]) => (
          <li key={key}>
            <span className="harbour-boat" aria-hidden="true">
              <img src={dark ? nightBoat : dayBoat} alt="" width="96" height="96" loading="lazy" />
              <span className="harbour-flag" data-flag={flags.get(label.toLowerCase()) ?? flags.get(key) ?? "pennant"} />
            </span>
            <bdi>{label}</bdi>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CafeTutors({ event, summaryOnly }: { event: PublicPost; summaryOnly?: boolean }) {
  const { locale } = useLocale();
  const de = locale === "de";
  const data = useData();
  const summary = useAsync(() => data.tutorSummary(event.slug), [data, event.slug]);
  const [status, setStatus] = useState<"idle" | "saving" | "sent" | "failed">("idle");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setStatus("saving");
    try {
      await data.applyTutor(event.slug, {
        email: String(form.get("email")), language: String(form.get("language")), fluent: form.has("fluent"),
      });
      setStatus("sent");
    } catch {
      setStatus("failed");
      summary.reload();
    }
  }

  return (
    <>
      {summary.data && <LanguageHarbour languages={summary.data.languages} de={de} />}
      {!summaryOnly && <>
        <p>{de ? "Für den Besuch ist keine Anmeldung nötig." : "No registration needed to attend."}</p>
        {status === "sent" ? <p role="status">{de ? "Danke! Wir melden uns per E-Mail." : "Thank you! We will contact you by email."}</p> :
          summary.data?.open && <details className="card">
            <summary>{de ? "Einen Sprachtisch betreuen" : "Tutor a language table"} · {whenLabel(event.startsAt, locale)}</summary>
            <form className="public-form" onSubmit={submit}>
              <label className="field">{de ? "E-Mail" : "Email"}<input name="email" type="email" required maxLength={254} /></label>
              <label className="field">{de ? "Sprache" : "Language"}<input name="language" required maxLength={64} /></label>
              <label><input name="fluent" type="checkbox" required /> {de ? "Ich spreche diese Sprache fließend oder als Muttersprache." : "I am a native or fluent speaker."}</label>
              <p>{de ? "Nur die bestätigte Sprache wird veröffentlicht. Deine E-Mail dient der Abstimmung und wird nach dem Termin gelöscht." : "Only the confirmed language is public. We use your email to coordinate this date and delete it afterwards."}</p>
              {status === "failed" && <p role="alert">{de ? "Anfrage fehlgeschlagen." : "Request failed."}</p>}
              <button type="submit" className="btn btn-primary" disabled={status === "saving"}>{de ? "Anfragen" : "Offer to tutor"}</button>
            </form>
          </details>}
      </>}
    </>
  );
}

export function TutorPanel() {
  const data = useData();
  const { locale } = useLocale();
  const de = locale === "de";
  const dates = useAsync(() => data.tutorDates(), [data]);
  const [error, setError] = useState(false);
  if (dates.loading) return <Loading />;
  if (dates.error) return <ErrorState error={dates.error} onRetry={dates.reload} />;
  return (
    <section>
      <PageHeader kicker="Admin" title={de ? "Café Lingua Sprachbetreuung" : "Café Lingua tutors"} />
      {!dates.data?.length && <EmptyState>{de ? "Keine Termine." : "No upcoming dates."}</EmptyState>}
      {error && <p role="alert">{de ? "Änderung fehlgeschlagen." : "Change failed."}</p>}
      {dates.data?.map(date => {
        const confirmed = date.tutors.filter(t => t.confirmed);
        const languages = new Set(confirmed.map(t => languageKey(t.language)));
        const priority = (t: typeof date.tutors[number]) => t.confirmed ? 0 : languages.has(languageKey(t.language)) ? 2 : 1;
        return <section className="card tutor-date" key={date.slug}>
          <h2>{whenLabel(date.startsAt, locale)} · {confirmed.length}/{date.limit}</h2>
          {[false, true].map(accepted => {
            const tutors = date.tutors.filter(t => t.confirmed === accepted).sort((a, b) => priority(a) - priority(b));
            return <div key={String(accepted)}>
              <h3>{accepted ? (de ? "Bestätigt" : "Confirmed") : (de ? "Offen" : "Pending")} ({tutors.length})</h3>
              {tutors.map(t => (
            <p key={t.id}>
              <span><strong>{t.language}</strong> · {t.email}
                {!accepted && languages.has(languageKey(t.language)) && (de ? " (weiterer Tisch)" : " (additional table)")}</span>{" "}
              <button type="button" className="btn btn-outline btn-sm" disabled={!t.confirmed && confirmed.length >= date.limit}
                onClick={async () => {
                  setError(false);
                  try {
                    await data.confirmTutor(date.slug, t.id, !t.confirmed);
                  } catch {
                    setError(true);
                  }
                  dates.reload();
                }}>{t.confirmed ? (de ? "Bestätigung aufheben" : "Undo confirmation") : (de ? "Bestätigen" : "Confirm")}</button>
            </p>
              ))}
            </div>;
          })}
        </section>;
      })}
    </section>
  );
}
