import { useRef, useState, type FormEvent } from "react";

import type { MeetingMinute } from "../api/types";
import { ErrorState, Loading } from "../components/ui";
import { useData } from "../data/DataProviderContext";
import { useAsync } from "../hooks/useAsync";
import { useLocale } from "../i18n/LocaleContext";
import { sanitizeRichHtml } from "../utils/sanitize";

function localDrafts(): { title: string; html: string }[] {
  try {
    const docs = JSON.parse(localStorage.getItem("incas-wiki-docs-v2") ?? "[]");
    return Array.isArray(docs) ? docs.filter(doc => typeof doc?.html === "string" && typeof doc.title === "string") : [];
  } catch {
    return [];
  }
}

export function WikiPage() {
  const { locale } = useLocale();
  const de = locale === "de";
  const data = useData();
  const docs = useAsync(() => data.getMinutes(), [data]);
  const [drafts] = useState(localDrafts);
  const [active, setActive] = useState<MeetingMinute | "new" | null>(null);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const current = active === "new" ? null : active;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file") as File;
    setSaving(true);
    setError(false);
    try {
      await data.saveMinutes(current?.id ?? null, String(form.get("title")).trim(),
        sanitizeRichHtml(content.current!.innerHTML), file.size ? file : undefined);
      setActive(null);
      docs.reload();
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  if (docs.loading) return <Loading />;
  if (docs.error) return <ErrorState error={docs.error} onRetry={docs.reload} />;
  return (
    <section>
      <h1>{de ? "Sitzungsprotokolle" : "Meeting Minutes"}</h1>
      {active ? (
        <form className="card wiki-main-card" onSubmit={save}>
          <label className="field">{de ? "Titel" : "Title"}<input name="title" required maxLength={200} defaultValue={current?.title} /></label>
          <div className="wiki-content" ref={content} role="textbox" aria-multiline="true"
            aria-label={de ? "Protokoll" : "Minutes"} contentEditable suppressContentEditableWarning
            dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(current?.html ?? "") }} />
          {current?.attachment && <a href={current.attachment} download>{de ? "Anhang herunterladen" : "Download attachment"}</a>}
          <label className="field">{de ? "PDF anhängen oder ersetzen" : "Attach or replace PDF"} (2 MiB)
            <input type="file" name="file" accept=".pdf" />
          </label>
          {error && <p role="alert">{de ? "Speichern fehlgeschlagen. Prüfe Titel und PDF." : "Save failed. Check the title and PDF."}</p>}
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={saving}>{de ? "Für das Team speichern" : "Save for the team"}</button>
            <button type="button" className="btn btn-outline" disabled={saving} onClick={() => setActive(null)}>{de ? "Abbrechen" : "Cancel"}</button>
          </div>
        </form>
      ) : (
        <>
          <button type="button" className="btn btn-primary" onClick={() => setActive("new")}>{de ? "Neues Protokoll" : "New minutes"}</button>
          <ul>{docs.data?.map(item => <li key={item.id}>
            <button type="button" className="btn btn-ghost" onClick={() => setActive(item)}>{item.title}</button>
            {new Date(item.updatedAt).toLocaleString(locale, { timeZone: "Europe/Berlin" })}
          </li>)}</ul>
          {!!drafts.length && <h2>{de ? "Lokale Entwürfe (nur in diesem Browser)" : "Local drafts (this browser only)"}</h2>}
          {drafts.map((draft, index) => <details key={index}><summary>{draft.title}</summary>
            <div className="wiki-content" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(draft.html) }} />
          </details>)}
        </>
      )}
    </section>
  );
}
