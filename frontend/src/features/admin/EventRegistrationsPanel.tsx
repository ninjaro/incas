import { useState } from "react";

import { useSearchParams } from "react-router-dom";
import type { EventQueueSummary, EventRegistrationStatus, RegistrationRecord } from "../../api/types";
import { EventRegistrationStatus as RegistrationBadge } from "../../components/events";
import { ConfirmDialog, EmptyState, ErrorState, Loading, PageHeader, statusLabel } from "../../components/ui";
import { useSession } from "../../auth/SessionContext";
import { useData } from "../../data/DataProviderContext";
import { useAsync } from "../../hooks/useAsync";
import { useCurrentLocale } from "../../i18n/LocaleContext";
import { DataViews } from "./DataViews";

const STATUSES: EventRegistrationStatus[] = ["waiting_payment", "approved", "waiting_list", "waiting_refund", "cancelled"];

export function currentQueue(events: EventQueueSummary[], now = Date.now()) {
  const dated = events.filter(e => e.startsAt).sort((a, b) =>
    Date.parse(a.startsAt!) - Date.parse(b.startsAt!) || a.postId - b.postId);
  return dated.find(e => Date.parse(e.startsAt!) <= now && e.endsAt && Date.parse(e.endsAt) > now)
    ?? dated.find(e => Date.parse(e.startsAt!) >= now) ?? dated.at(-1) ?? events[0];
}

export function EventRegistrationsPanel() {
  const data = useData();
  const { hasCapability } = useSession();
  const locale = useCurrentLocale();
  const de = locale === "de";
  const canCheckIn = hasCapability("event_registrations_checkin");
  const canSeePrivate = hasCapability("event_registrations_private");
  const canExport = hasCapability("event_registrations_export");
  const queues = useAsync(() => data.getEventQueues(), [data]);
  const [postId, setPostId] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<{ item: RegistrationRecord; next: EventRegistrationStatus } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [params] = useSearchParams();
  const events = queues.data?.events ?? [];
  const selected = events.find(e => postId ? e.postId === postId : e.slug === params.get("event")) ?? currentQueue(events);
  const activePostId = selected?.postId;
  const label = (queue: EventQueueSummary) => {
    const date = queue.startsAt && new Date(queue.startsAt).toLocaleString(locale, {
      timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short",
    });
    return [date, queue.title].filter(Boolean).join(" · ");
  };
  const registrations = useAsync<{ event: EventQueueSummary | null; items: RegistrationRecord[] }>(
    () => activePostId
      ? data.getEventRegistrations(activePostId, { status, q: query })
      : Promise.resolve({ event: null, items: [] }),
    [data, activePostId, status, query, canSeePrivate, canCheckIn],
  );

  if (queues.loading && !queues.data) return <Loading />;
  if (queues.error || !queues.data) return <ErrorState error={queues.error} onRetry={queues.reload} />;
  if (!queues.data.events.length || !activePostId) {
    return <><PageHeader kicker="Admin" title={de ? "Eventanmeldungen" : "Event registrations"} /><EmptyState>{de ? "Es gibt noch keine Anmeldelisten." : "No event queues exist yet."}</EmptyState></>;
  }

  const update = async (item: RegistrationRecord, next: EventRegistrationStatus) => {
    if (!item.id || busyId !== null) return;
    setBusyId(item.id);
    setError(null);
    try {
      await data.updateEventRegistration(item.id, next);
      setPending(null);
      registrations.reload();
      queues.reload();
    } catch (reason) {
      setPending(null);
      setError(reason instanceof Error ? reason.message : de ? "Die Anmeldung konnte nicht aktualisiert werden." : "Registration update failed.");
    } finally {
      setBusyId(null);
    }
  };
  const chooseStatus = (item: RegistrationRecord, next: EventRegistrationStatus) => {
    if (next === item.status) return;
    if (next === "cancelled" || next === "waiting_refund") setPending({ item, next });
    else void update(item, next);
  };
  const actions = (item: RegistrationRecord) => {
    if (!canCheckIn) return null;
    const choices = [item.status, ...(item.allowedTransitions ?? [])];
    return <select aria-label={`${de ? "Status für" : "Status for"} ${item.name ?? item.publicId}`} value={item.status} disabled={choices.length === 1 || busyId === item.id} onChange={(event) => chooseStatus(item, event.target.value as EventRegistrationStatus)}>{choices.map((value) => <option key={value} value={value}>{statusLabel(value, locale)}</option>)}</select>;
  };
  const details = (item: RegistrationRecord) => canSeePrivate && <details>
    <summary>{de ? "Details anzeigen" : "Show details"}</summary>
    <a href={`mailto:${item.email}`}>{item.email}</a>
    <p>{item.occupation}</p>
    {item.dietPreference && <p>{de ? "Ernährung" : "Diet"}: {item.dietPreference}</p>}
    {item.comment && <p>{item.comment}</p>}
  </details>;
  const card = (item: RegistrationRecord) => <>
    <small>{item.publicId}</small>{(canSeePrivate || canCheckIn) && <h3>{item.name}</h3>}
    {details(item)}
    <RegistrationBadge status={item.status} position={item.waitingListPosition} locale={locale} />
    {canCheckIn && actions(item)}
  </>;
  const event = registrations.data?.event ?? selected;
  const showNames = canCheckIn || canSeePrivate;
  const columns = [
    de ? "Anmeldung" : "Application",
    ...(showNames ? ["Name"] : []),
    ...(canSeePrivate ? [de ? "Kontakt" : "Contact"] : []),
    "Status",
    ...(canCheckIn ? [de ? "Ändern" : "Change"] : []),
  ];
  const renderCells = (item: RegistrationRecord) => [
    item.publicId,
    ...(showNames ? [item.name] : []),
    ...(canSeePrivate ? [details(item)] : []),
    <RegistrationBadge status={item.status} position={item.waitingListPosition} locale={locale} />,
    ...(canCheckIn ? [actions(item)] : []),
  ];

  return <>
    <PageHeader kicker="Admin" title={de ? "Eventanmeldungen" : "Event registrations"} />
    <h2 className="queue-title">{label(selected)}</h2>
    <p>{event
      ? (de
        ? `${event.reservedCount}/${event.capacity} reserviert, ${event.waitingListCount} auf der Warteliste, ${event.placesRemaining} Plätze frei`
        : `${event.reservedCount}/${event.capacity} reserved, ${event.waitingListCount} waiting, ${event.placesRemaining} places remaining`)
      : (de ? "Anmeldeliste eines Events laden und verwalten." : "Load and manage an event registration queue.")}</p>
    <div className="admin-filterbar">
      <label className="queue-picker"><span className="sr-only">{de ? "Anmeldeliste" : "Event queue"}</span><select aria-label={de ? "Anmeldeliste" : "Event queue"} value={activePostId} onChange={(event) => {
        setPostId(Number(event.target.value));
        setQuery("");
        setStatus("");
        setPending(null);
        setError(null);
      }}>{queues.data.events.map((queue) => <option key={queue.postId} value={queue.postId}>{label(queue)}</option>)}</select></label>
      <label><span className="sr-only">{de ? "Anmeldungen durchsuchen" : "Search registrations"}</span><input aria-label={de ? "Anmeldungen durchsuchen" : "Search registrations"} type="search" value={query} placeholder={showNames ? (de ? "Name oder Anmelde-ID suchen" : "Search name or application ID") : (de ? "Anmelde-ID" : "Application ID")} onChange={(event) => setQuery(event.target.value)} /></label>
      <label><span className="sr-only">{de ? "Anmeldestatus" : "Registration status"}</span><select aria-label={de ? "Anmeldestatus" : "Registration status"} value={status} onChange={(event) => setStatus(event.target.value)}><option value="">{de ? "Alle Status" : "All statuses"}</option>{STATUSES.map((value) => <option key={value} value={value}>{statusLabel(value, locale)}</option>)}</select></label>
      {canExport && data.isDemo && <small>{de ? "CSV im Demo-Modus deaktiviert" : "CSV disabled in demo"}</small>}
      {canExport && !data.isDemo ? <a className="btn btn-outline btn-sm" href={`/api/v1/admin/events/${activePostId}/registrations.csv`}>{de ? "CSV exportieren" : "Export CSV"}</a> : null}
    </div>
    {error ? <p className="notice notice-bad" role="alert">{error}</p> : null}
    {registrations.loading ? <Loading /> : registrations.error || !registrations.data || !event ? (
      <ErrorState error={registrations.error} onRetry={registrations.reload} />
    ) : <DataViews section="registrations" items={registrations.data.items} keyFor={(item) => item.publicId} columns={columns} renderCells={renderCells} renderCard={card} empty={de ? "Keine passenden Anmeldungen." : "No matching applications."} />}
    <ConfirmDialog
      open={pending !== null}
      title={pending?.next === "waiting_refund"
        ? (de ? "Rückzahlung anfordern?" : "Request a refund?")
        : (de ? "Diese Anmeldung stornieren?" : "Cancel this registration?")}
      body={pending
        ? (de
          ? `${label(selected)}: ${pending.item.name} (${pending.item.publicId}) wechselt zu „${statusLabel(pending.next, locale)}“.`
          : `${label(selected)}: ${pending.item.name} (${pending.item.publicId}) will move to ${statusLabel(pending.next, locale)}.`)
        : undefined}
      confirmLabel={busyId
        ? (de ? "Wird aktualisiert…" : "Updating…")
        : pending?.next === "waiting_refund"
          ? (de ? "Als „wartet auf Rückzahlung“ markieren" : "Mark waiting for refund")
          : (de ? "Anmeldung stornieren" : "Cancel registration")}
      danger
      onConfirm={() => pending && void update(pending.item, pending.next)}
      onCancel={() => !busyId && setPending(null)}
    />
  </>;
}
