import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { ApiError } from "../../api/client";
import type { PageId, ThemePageInfo } from "../../api/types";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
} from "../../components/ui";
import { useData } from "../../data/DataProviderContext";
import { useAsync } from "../../hooks/useAsync";
import { useCurrentLocale } from "../../i18n/LocaleContext";

const PREVIEW_ROUTES: Partial<Record<PageId, string>> = {
  landing: "/",
  calendar: "/calendar",
  language_tandem: "/tandem",
  team: "/about/team",
  admin_dashboard: "/admin",
};

export function formatRemaining(untilIso: string, now = Date.now(), de = false): string {
  const ms = new Date(untilIso).getTime() - now;
  if (ms <= 0) return de ? "jetzt" : "now";
  const totalMinutes = Math.ceil(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function ThemePageCard({
  page,
  canForce,
  now,
  onVote,
  onForce,
}: {
  page: ThemePageInfo;
  canForce: boolean;
  now: number;
  onVote: (page: PageId, theme: string) => void;
  onForce: (page: PageId, theme: string) => void;
}) {
  const previewRoute = PREVIEW_ROUTES[page.pageId];
  const locale = useCurrentLocale();
  const de = locale === "de";
  const isForceLocked = Boolean(
    page.forceLock.isLocked
    && page.forceLock.lockedUntil
    && new Date(page.forceLock.lockedUntil).getTime() > now,
  );

  return (
    <section className="card" aria-label={page.name}>
      <div className="page-header-row">
        <h3 style={{ margin: 0 }}>{page.name}</h3>
        <div>
          {isForceLocked && page.forceLock.lockedUntil ? (
            <span
              className="badge badge-warn"
              title={`${de ? "Nächste Änderung um" : "Next change at"} ${new Date(page.forceLock.lockedUntil).toLocaleString(locale, { timeZone: "Europe/Berlin" })}`}
            >
              {de
                ? `Gesperrt · noch ${formatRemaining(page.forceLock.lockedUntil, now, de)}`
                : `Force locked · ${formatRemaining(page.forceLock.lockedUntil, now)} left`}
            </span>
          ) : null}
        </div>
      </div>
      <div className="theme-page-grid">
        {page.themes.filter(theme => theme.enabled).map((theme) => {
          const isPublic = theme.themeId === page.publicTheme;
          const isMyVote = theme.themeId === page.myVote;
          return (
            <div
              key={theme.themeId}
              className={`theme-option${isPublic ? " is-public" : ""}`}
            >
              <div className="theme-option-head">
                <strong>{theme.name}</strong>
                <span>
                  {isPublic ? <span className="badge badge-brand">{de ? "Öffentlich" : "Public"}</span> : null}{" "}
                  {theme.isDefault ? <span className="badge badge-neutral">{de ? "Standard" : "Default"}</span> : null}
                </span>
              </div>
              <p>{theme.description}</p>
              <p style={{ fontSize: "0.82rem", color: "var(--ink-faint)" }}>
                {theme.votes ?? 0} {de
                  ? (theme.votes ?? 0) === 1 ? "Stimme" : "Stimmen"
                  : (theme.votes ?? 0) === 1 ? "vote" : "votes"}
                {isMyVote ? (de ? " · deine Stimme" : " · your vote") : ""}
              </p>
              <div className="theme-option-actions">
                {previewRoute ? (
                  <Link
                    className="btn btn-ghost btn-sm"
                    to={`${previewRoute}?previewTheme=${theme.themeId}`}
                  >
                    {de ? "Vorschau" : "Preview"}
                  </Link>
                ) : null}
                <button
                  type="button"
                  className={`btn btn-sm ${isMyVote ? "btn-primary" : "btn-outline"}`}
                  onClick={() => onVote(page.pageId, theme.themeId)}
                >
                  {isMyVote ? (de ? "Abgestimmt" : "Voted") : (de ? "Abstimmen" : "Vote")}
                </button>
                {canForce && !isPublic ? (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={isForceLocked}
                    title={
                      isForceLocked
                        ? (de ? "Ein Theme kann nur einmal pro 24 Stunden erzwungen werden" : "A theme can only be forced once per 24 hours")
                        : (de ? "Als öffentliches Theme festlegen" : "Make this the public theme")
                    }
                    onClick={() => onForce(page.pageId, theme.themeId)}
                  >
                    {de ? "Öffentlich erzwingen" : "Force public"}
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function AuditList() {
  const data = useData();
  const audit = useAsync(() => data.getThemeAudit(), [data]);
  const locale = useCurrentLocale();
  const de = locale === "de";

  if (audit.loading) return <Loading />;
  if (audit.error) return <ErrorState error={audit.error} onRetry={audit.reload} />;

  const entries = audit.data?.entries ?? [];
  if (entries.length === 0) return <EmptyState>{de ? "Noch keine Theme-Änderungen." : "No theme changes yet."}</EmptyState>;

  return (
    <div className="table-wrap"><table className="table">
      <thead>
        <tr>
          <th>{de ? "Wann" : "When"}</th>
          <th>{de ? "Seite" : "Page"}</th>
          <th>{de ? "Änderung" : "Change"}</th>
          <th>{de ? "Sitzung" : "Session"}</th>
          <th>{de ? "Notiz" : "Note"}</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry, index) => (
          <tr key={index}>
            <td>{new Date(entry.createdAt).toLocaleString(locale, { timeZone: "Europe/Berlin" })}</td>
            <td>{entry.pageId}</td>
            <td>
              {entry.previousTheme || "—"} → <strong>{entry.newTheme}</strong>
            </td>
            <td>
              <code>{entry.actor}</code>
            </td>
            <td>{entry.note}</td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

export function ThemesPanel() {
  const data = useData();
  const themes = useAsync(() => data.getAdminThemes(), [data]);
  const locale = useCurrentLocale();
  const de = locale === "de";
  const [tab, setTab] = useState<"themes" | "audit">("themes");
  const [notice, setNotice] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [pendingForce, setPendingForce] = useState<{ page: PageId; theme: string } | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const vote = async (page: PageId, theme: string) => {
    setNotice(null);
    try {
      await data.voteTheme(page, theme);
      themes.reload();
    } catch (error) {
      setNotice({ tone: "bad", text: error instanceof Error ? error.message : de ? "Abstimmung fehlgeschlagen." : "Vote failed." });
    }
  };

  const force = async (page: PageId, theme: string) => {
    setPendingForce(null);
    setNotice(null);
    try {
      const result = await data.forceTheme(page, theme);
      setNotice({
        tone: "ok",
        text: de
          ? `Das öffentliche Theme für ${page} ist jetzt „${result.publicTheme}“. Nächste Änderung möglich ab ${new Date(result.nextChangeAt).toLocaleString(locale, { timeZone: "Europe/Berlin" })}.`
          : `Public theme for ${page} is now "${result.publicTheme}". Next change possible at ${new Date(result.nextChangeAt).toLocaleString(locale, { timeZone: "Europe/Berlin" })}.`,
      });
      themes.reload();
    } catch (error) {
      if (error instanceof ApiError && error.code === "theme_force_locked") {
        const availableAt = error.details.availableAt as string | null;
        setNotice({
          tone: "bad",
          text: de
            ? `Das Theme dieser Seite kann noch nicht geändert werden${availableAt ? `; möglich ab ${new Date(availableAt).toLocaleString(locale, { timeZone: "Europe/Berlin" })}` : ""}.`
            : `This page theme cannot be changed yet${availableAt ? `; available at ${new Date(availableAt).toLocaleString(locale, { timeZone: "Europe/Berlin" })}` : ""}.`,
        });
      } else {
        setNotice({ tone: "bad", text: error instanceof Error ? error.message : de ? "Erzwingen fehlgeschlagen." : "Force failed." });
      }
      themes.reload();
    }
  };

  if (themes.loading) return <Loading />;
  if (themes.error) return <ErrorState error={themes.error} onRetry={themes.reload} />;

  const payload = themes.data;

  return (
    <>
      <PageHeader
        kicker={de ? "Theme-Verwaltung" : "Theme governance"}
        title={de ? "Seiten-Themes" : "Page Themes"}
        sub={
          payload?.canForce
            ? (de
              ? "Themes ansehen und abstimmen oder das öffentliche Theme erzwingen. Jede Seite kann höchstens einmal pro 24 Stunden erzwungen werden."
              : "Preview and vote for themes, or force the public theme. Each page can be forced at most once per 24 hours.")
            : (de
              ? "Jedes Theme ansehen und eine Stimme pro Seite abgeben. Zum Erzwingen des öffentlichen Themes braucht es einen stärkeren Schlüssel."
              : "Preview any theme and cast one vote per page. Forcing the public theme requires a stronger key.")
        }
      />
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "themes"} onClick={() => setTab("themes")}>
          {de ? "Themes & Stimmen" : "Themes & votes"}
        </button>
        <button type="button" role="tab" aria-selected={tab === "audit"} onClick={() => setTab("audit")}>
          {de ? "Änderungsprotokoll" : "Audit history"}
        </button>
      </div>
      {notice ? <p className={`notice notice-${notice.tone}`}>{notice.text}</p> : null}
      {tab === "audit" ? (
        <AuditList />
      ) : (
        (payload?.pages ?? []).map((page) => (
          <ThemePageCard
            key={page.pageId}
            page={page}
            canForce={payload?.canForce ?? false}
            now={now}
            onVote={vote}
            onForce={(pageId, theme) => setPendingForce({ page: pageId, theme })}
          />
        ))
      )}
      <ConfirmDialog
        open={pendingForce !== null}
        title={de ? "Öffentliches Theme erzwingen?" : "Force public theme?"}
        body={
          pendingForce
            ? (de
              ? `Alle Besucher*innen sehen auf ${pendingForce.page} das Theme „${pendingForce.theme}“. Das lässt sich 24 Stunden lang nicht mehr ändern.`
              : `Every visitor will see the "${pendingForce.theme}" theme on ${pendingForce.page}. This cannot be changed again for 24 hours.`)
            : undefined
        }
        confirmLabel={de ? "Theme erzwingen" : "Force theme"}
        onConfirm={() => pendingForce && force(pendingForce.page, pendingForce.theme)}
        onCancel={() => setPendingForce(null)}
      />
    </>
  );
}
