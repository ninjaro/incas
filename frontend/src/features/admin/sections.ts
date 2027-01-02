import type { Capability, Locale } from "../../api/types";

export const sections = [
  { to: "/admin/cafe-tutors", label: { en: "Café Lingua tutors", de: "Café Lingua Sprachbetreuung" }, capability: "cafe_tutors" },
  { to: "/admin/minutes", label: { en: "Meeting Minutes", de: "Sitzungsprotokolle" }, capability: "minutes" },
  { to: "/admin/posts", label: { en: "Posts & Events", de: "Beiträge & Events" }, capability: "posts" },
  { to: "/admin/social", label: { en: "Social Publications", de: "Social-Media-Beiträge" }, capability: "posts" },
  { to: "/admin/registrations", label: { en: "Event Registrations", de: "Eventanmeldungen" }, capability: "event_registrations_view" },
  { to: "/admin/payments", label: { en: "Payments", de: "Zahlungen" }, capability: "event_registrations" },
  { to: "/admin/forms", label: { en: "Forms Inbox", de: "Formular-Eingang" }, capability: "forms_triage" },
  { to: "/admin/access-keys", label: { en: "Access Keys", de: "Zugangsschlüssel" }, capability: "access_keys" },
  { to: "/admin/food", label: { en: "Recipe book · Experimental", de: "Rezeptbuch · Experimentell" }, capability: "recipe_book" },
  { to: "/admin/karaoke", label: { en: "Karaoke Queue", de: "Karaoke-Warteschlange" }, capability: "karaoke_queue" },
  { to: "/admin/tandem", label: { en: "Language Tandem", de: "Sprachtandem" }, capability: "language_tandem_blind" },
] as const satisfies readonly {
  to: string;
  label: Record<Locale, string>;
  capability: Capability;
}[];

export function availableSections(has: (capability: Capability) => boolean) {
  return sections.filter(section => has(section.capability));
}
