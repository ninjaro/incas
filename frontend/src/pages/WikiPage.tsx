import { useLayoutEffect, useRef, useState, type FormEvent } from "react";

import { useSearchParams } from "react-router-dom";
import { useDiscardGuard } from "../features/admin/useDiscardGuard";
import { toDateTimeLocal } from "../utils/datetime";
import type { MeetingMinute } from "../api/types";
import { EmptyState, ErrorState, Loading, PageHeader } from "../components/ui";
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
  const [params] = useSearchParams();
  const [active, setActive] = useState<string | null>(() => params.get("edit"));
  const [dirty, setDirty] = useState(false);
  const { close, dialog } = useDiscardGuard(dirty, () => {
    setDirty(false);
    setActive(null);
  });
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const current: MeetingMinute | undefined = docs.data?.find(item => String(item.id) === active);
  const title = de ? "Sitzungsprotokolle" : "Meeting Minutes";

  // React must not rewrite the live contentEditable DOM when a dialog or locale changes.
  useLayoutEffect(() => {
    if (content.current) content.current.innerHTML = sanitizeRichHtml(current?.html ?? "");
  }, [active, current, docs.loading]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file") as File;
    setSaving(true);
    setError(false);
    try {
      await data.saveMinutes(current?.id ?? null, String(form.get("title")).trim(),
        sanitizeRichHtml(content.current!.innerHTML), file.size ? file : undefined);
      setDirty(false);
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
      <PageHeader kicker="Admin" title={title} />
      {dialog}
      {active === "new" || current ? (
        <form className="card wiki-main-card" onSubmit={save} onChange={() => setDirty(true)}>
          <label className="field">{de ? "Titel" : "Title"}<input name="title" required maxLength={200} defaultValue={current?.title ?? (de ? "Sitzung " : "Meeting ") + toDateTimeLocal(new Date()).slice(0, 10)} /></label>
          <span id="minutes-label">{de ? "Protokoll" : "Minutes"}</span>
          <div className="wiki-content" ref={content} onInput={() => setDirty(true)} role="textbox" aria-multiline="true"
            aria-labelledby="minutes-label" contentEditable />
          {current?.attachment && <a href={current.attachment} download>{de ? "Anhang herunterladen" : "Download attachment"}</a>}
          <label className="field">{de ? "PDF anhängen oder ersetzen" : "Attach or replace PDF"} (2 MiB)
            <input type="file" name="file" accept=".pdf" />
          </label>
          {error && <p role="alert">{de ? "Speichern fehlgeschlagen. Prüfe Titel und PDF." : "Save failed. Check the title and PDF."}</p>}
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" disabled={saving}>{de ? "Für das Team speichern" : "Save for the team"}</button>
            <button type="button" className="btn btn-outline" disabled={saving} onClick={close}>{de ? "Abbrechen" : "Cancel"}</button>
          </div>
        </form>
      ) : (
        <>
          <button type="button" className="btn btn-primary" onClick={() => setActive("new")}>{de ? "Neues Protokoll" : "New minutes"}</button>
          {!docs.data?.length && <EmptyState>{de ? "Noch keine Protokolle." : "No minutes yet."}</EmptyState>}
          <ul className="minutes-list">{docs.data?.map(item => <li key={item.id}>
            <button type="button" className="btn btn-ghost" onClick={() => setActive(String(item.id))}>{item.title}</button>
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
