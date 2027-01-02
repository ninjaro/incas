import { useEffect, useRef, useState, type FormEvent } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { availableSections } from "./sections";
import type { Locale } from "../../api/types";
import { useSession } from "../../auth/SessionContext";
import { useData } from "../../data/DataProviderContext";
import { useCurrentLocale } from "../../i18n/LocaleContext";
import { capabilityLabel } from "./labels";

function unlockedMessage(scopes: string[] | undefined, locale: Locale, labels: Record<string, string>) {
  const names = (scopes ?? []).map((scope) => capabilityLabel(scope, locale, labels)).join(", ");
  return locale === "de"
    ? `Freigeschaltet: ${names || "bereits aktiv"}`
    : `Unlocked: ${names || "already active"}`;
}

function UnlockForm({ onSuccess }: { onSuccess: () => void }) {
  const session = useSession();
  const data = useData();
  const locale = useCurrentLocale();
  const de = locale === "de";
  const [key, setKey] = useState("");
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    try {
      await session.unlock(key);
      setKey("");
      onSuccess();
    } catch {
      setMessage({ tone: "bad", text: de ? "Dieser Zugangsschlüssel ist ungültig." : "This access key is not valid." });
    }
  };

  return (
    <form onSubmit={submit} className="public-form admin-unlock">
      <label className="field">{de ? "Zugangsschlüssel" : "Access key"}
        <input type="password" autoComplete="off" required value={key} onChange={event => setKey(event.target.value)} />
      </label>
      {message && <p className="notice notice-bad" role="alert">{message.text}</p>}
      <button type="submit" className="btn btn-primary">{de ? "Freischalten" : "Unlock"}</button>
      {data.isDemo && <details>
        <summary>{de ? "Demo-Schlüssel" : "Demo keys"}</summary>
        <p>demo-admin, demo-review, demo-karaoke, demo-tandem-blind, demo-checkin, demo-forms-triage</p>
      </details>}
    </form>
  );
}

export function AdminLayout() {
  const session = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const locale = useCurrentLocale();
  const de = locale === "de";
  const handledActivation = useRef("");
  const [activationMessage, setActivationMessage] = useState<string | null>(null);
  const [locking, setLocking] = useState(false);

  useEffect(() => {
    const queryKey = new URLSearchParams(location.search).get("accessKey") ?? "";
    const fragmentKey = window.location.hash.startsWith("#access-key=")
      ? decodeURIComponent(window.location.hash.slice("#access-key=".length))
      : "";
    const key = queryKey || fragmentKey;
    if (!key || handledActivation.current === key) return;

    handledActivation.current = key;
    void session.unlock(key)
      .then((result) => {
        setActivationMessage(unlockedMessage(result.newScopes, locale, result.capabilityLabels));
      })
      .catch(() => {
        setActivationMessage(locale === "de"
          ? "Dieser Zugangsschlüssel ist ungültig, abgelaufen oder vorübergehend gesperrt."
          : "This access key is invalid, expired, or rate limited.");
      })
      .finally(() => {
        navigate("/admin", { replace: true });
      });
  }, [locale, location.search, navigate, session]);

  useEffect(() => {
    setActivationMessage(null);
  }, [location.pathname]);

  const links = availableSections(session.hasCapability);
  const unlocked = session.capabilities.length > 0;
  const access = useRef<HTMLDetailsElement>(null);
  const success = () => {
    if (access.current) access.current.open = false;
    setActivationMessage(de ? "Zugang freigeschaltet." : "Access unlocked.");
  };

  useEffect(() => {
    if (locking && !unlocked) {
      setLocking(false);
      navigate("/", { replace: true });
    }
  }, [locking, unlocked, navigate]);

  const lock = async () => {
    setLocking(true);
    setActivationMessage(null);
    try {
      await session.lock();
    } catch (error) {
      setActivationMessage(error instanceof Error
        ? error.message
        : de ? "Der Admin-Zugang konnte nicht beendet werden." : "Admin access could not be cleared.");
      setLocking(false);
    }
  };

  return (
    <div className="admin-shell">
      {unlocked && <aside>
        <div className="admin-sidebar-inner">
          <button type="button" className="btn btn-outline btn-sm admin-lock" disabled={locking} onClick={() => void lock()}>
            {locking ? (de ? "Wird gesperrt…" : "Locking…") : (de ? "Admin sperren" : "Lock admin")}
          </button>
          <details className="admin-access" ref={access}>
            <summary>{de ? "Mein Zugang" : "My access"}</summary>
            <UnlockForm onSuccess={success} />
            <div className="capability-chips" aria-label={de ? "Aktive Berechtigungen" : "Active capabilities"}>
              {session.capabilities.map(capability => <span key={capability} className="badge badge-brand">
                {capabilityLabel(capability, locale, session.capabilityLabels)}
              </span>)}
            </div>
          </details>
          <nav className="admin-sidenav" aria-label={de ? "Admin-Navigation" : "Admin navigation"}>
            <NavLink to="/admin" end>{de ? "Übersicht" : "Dashboard"}</NavLink>
            {links.map(item => <NavLink key={item.to} to={item.to}>{item.label[locale]}</NavLink>)}
          </nav>
        </div>
      </aside>}
      <div className="admin-content">
        {!session.loading && !unlocked && <section className="card admin-login">
          <h1>{de ? "Admin-Zugang" : "Admin access"}</h1>
          <UnlockForm onSuccess={success} />
        </section>}
        {activationMessage ? (
          <p className="notice notice-info" role="status">{activationMessage}</p>
        ) : null}
        <Outlet />
      </div>
    </div>
  );
}
