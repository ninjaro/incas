import { Link } from "react-router-dom";
import { useSession } from "../../auth/SessionContext";
import { PageHeader } from "../../components/ui";
import { useData } from "../../data/DataProviderContext";
import { useAsync } from "../../hooks/useAsync";
import { useCurrentLocale } from "../../i18n/LocaleContext";
import { upcomingEvents, whenLabel } from "../../pages/eventFormats";
import { availableSections } from "./sections";

export function DashboardPage() {
  const { hasCapability } = useSession();
  const data = useData();
  const locale = useCurrentLocale();
  const de = locale === "de";
  const links = availableSections(hasCapability);
  const canWrite = hasCapability("minutes");
  const posts = useAsync(() => links.length ? data.getPublicPosts() : Promise.resolve(null), [data, links.length]);
  const minutes = useAsync(() => canWrite ? data.getMinutes() : Promise.resolve([]), [data, canWrite]);
  const last = minutes.data?.[0];
  const next = upcomingEvents(posts.data?.events ?? [])[0];
  if (!links.length) return null;
  return <>
    <PageHeader kicker="Admin" title={de ? "Übersicht" : "Dashboard"} />
    <section className="card admin-next">
      {next && <>
        <p className="page-kicker">{whenLabel(next.startsAt, locale)}</p>
        <h2><Link to={`/events/${next.slug}`}>{next.title.full}</Link></h2>
      </>}
      <div className="btn-row">
        {next?.registration && hasCapability("event_registrations_view") &&
          <Link className="btn btn-primary" to={"/admin/registrations?event=" + next.slug}>{de ? "Liste öffnen" : "Open list"}</Link>}
        {next?.eventKind === "karaoke" && hasCapability("karaoke_queue") &&
          <Link className="btn btn-primary" to={"/admin/karaoke?event=" + next.slug}>{de ? "Warteschlange öffnen" : "Open queue"}</Link>}
        {canWrite && <Link className="btn btn-outline" to="/admin/minutes?edit=new">{de ? "Protokoll beginnen" : "Start minutes"}</Link>}
        {canWrite && last && <Link to={"/admin/minutes?edit=" + last.id}>{de ? "Zuletzt" : "Latest"}: {last.title}</Link>}
      </div>
    </section>
    <div className="admin-shortcuts">
      {links.map(item => <Link className={links.length === 1 ? "btn btn-primary" : ""} key={item.to} to={item.to}>
        {item.label[locale]}
      </Link>)}
    </div>
  </>;
}
