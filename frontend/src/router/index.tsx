import { TutorPanel } from "../features/tutors/CafeTutors";
import { Navigate, createBrowserRouter, createHashRouter } from "react-router-dom";
import { lazy, Suspense, type ReactNode } from "react";

import type { Capability } from "../api/types";
import { useSession } from "../auth/SessionContext";
import { Loading } from "../components/ui";
import { AdminLayout } from "../features/admin/AdminLayout";
import { AccessKeysPanel } from "../features/admin/AccessKeysPanel";
import { DashboardPage } from "../features/admin/DashboardPage";
import { KaraokePanel } from "../features/admin/KaraokePanel";
import { EventRegistrationsPanel } from "../features/admin/EventRegistrationsPanel";
import { FormsInboxPanel } from "../features/admin/FormsInboxPanel";
import { PaymentsPanel } from "../features/admin/PaymentsPanel";
import { SocialPublicationsPanel } from "../features/admin/SocialPublicationsPanel";
import { PostsPanel } from "../features/admin/PostsPanel";
import { TandemPanel } from "../features/admin/TandemPanel";
import { sections } from "../features/admin/sections";
import { capabilityLabel } from "../features/admin/labels";
import { PublicLayout } from "../layouts/PublicLayout";
import { NotFound } from "../components/PublicPageState";
import { SectionLayout, OffersRedirect } from "../layouts/SectionLayouts";
import { CalendarPage } from "../pages/CalendarPage";
import { AboutPage } from "../pages/AboutPage";
import { ContactPage } from "../pages/ContactPage";
import { ContentPage } from "../pages/ContentPage";
import { EventDetailPage } from "../pages/EventDetailPage";
import { LandingPage } from "../pages/LandingPage";
import { RegistrationStatusPage } from "../pages/RegistrationStatusPage";
import { SuggestEventPage } from "../pages/SuggestEventPage";
import { EventsPage } from "../pages/EventsPage";
import { EventArchivePage } from "../pages/EventArchivePage";
import { WikiPage } from "../pages/WikiPage";
import { WorkingGroupsPage } from "../pages/WorkingGroupsPage";
import { EventRecordPage } from "../pages/EventRecordPage";
import { KaraokePage } from "../pages/KaraokePage";
import { JoinPage } from "../pages/JoinPage";
import { TandemFormPage } from "../pages/TandemFormPage";
import { TeamPage } from "../pages/TeamPage";
import { useLocale } from "../i18n/LocaleContext";

const RecipeBook = lazy(() => import("../pages/FoodFromEventsTab").then(module => ({ default: module.FoodFromEvents })));

function RequireCapability({
  capability,
  children,
}: {
  capability: Capability;
  children: ReactNode;
}) {
  const session = useSession();
  const { locale } = useLocale();
  const de = locale === "de";
  if (session.loading) return <Loading />;
  if (!session.hasCapability(capability)) {
    return (
      <div className="state-box">
        <p>
          {de ? "Dieser Bereich benötigt die Berechtigung" : "This panel requires the capability"}{" "}
          <strong>{capabilityLabel(capability, locale, session.capabilityLabels)}</strong>.
        </p>
        <p>{de ? "Aktiviere einen passenden Zugangsschlüssel." : "Activate a matching access key."}</p>
      </div>
    );
  }
  return <>{children}</>;
}

const panels: Record<typeof sections[number]["to"], ReactNode> = {
  "/admin/cafe-tutors": <TutorPanel />,
  "/admin/minutes": <WikiPage />,
  "/admin/posts": <PostsPanel />,
  "/admin/social": <SocialPublicationsPanel />,
  "/admin/registrations": <EventRegistrationsPanel />,
  "/admin/payments": <PaymentsPanel />,
  "/admin/forms": <FormsInboxPanel />,
  "/admin/access-keys": <AccessKeysPanel />,
  "/admin/food": <Suspense fallback={<Loading />}><RecipeBook /></Suspense>,
  "/admin/karaoke": <KaraokePanel />,
  "/admin/tandem": <TandemPanel />,
};

const routes = [
  {
    element: <PublicLayout />,
    children: [
      { path: "/", element: <LandingPage /> },
      { path: "/calendar", element: <CalendarPage /> },
      { path: "/events/:slug", element: <EventDetailPage /> },
      { path: "/team", element: <Navigate to="/about/team" replace /> },
      { path: "/tandem", element: <TandemFormPage /> },
      { path: "/join", element: <JoinPage /> },
      { path: "/events", element: <EventsPage /> },
      { path: "/events/archive", element: <EventArchivePage /> },
      { path: "/events/archive/:record", element: <EventRecordPage /> },
      { path: "/wiki", element: <Navigate to="/admin/minutes" replace /> },
      { path: "/karaoke", element: <KaraokePage /> },
      {
        path: "/about",
        children: [
          { index: true, element: <SectionLayout section="about"><AboutPage /></SectionLayout> },
          { path: "working-groups", element: <SectionLayout section="about"><WorkingGroupsPage /></SectionLayout> },
          { path: "team-meetings", element: <ContentPage slug="team-meetings" section="about" /> },
          { path: "team", element: <SectionLayout section="about"><TeamPage /></SectionLayout> },
          { path: "*", element: <NotFound /> },
        ],
      },
      {
        path: "/offers",
        children: [
          { index: true, element: <OffersRedirect /> },
          { path: ":slug", element: <ContentPage section="offers" /> },
        ],
      },
      { path: "/contact", element: <ContactPage /> },
      { path: "/suggest-event", element: <SuggestEventPage /> },
      { path: "/impressum", element: <ContentPage slug="impressum" section="legal" /> },
      { path: "/privacy", element: <ContentPage slug="privacy" section="legal" /> },
      { path: "/registrations/:publicId", element: <RegistrationStatusPage /> },
      {
        path: "/admin",
        element: <AdminLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: "themes", element: <Navigate to="/admin" replace /> },
          ...sections.map(({ to, capability }) => ({
            path: to,
            element: <RequireCapability capability={capability}>{panels[to]}</RequireCapability>,
          })),
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
];

export const router = import.meta.env.VITE_DATA_MODE === "demo"
  ? createHashRouter(routes)
  : createBrowserRouter(routes);
