import type { PublicPost } from "../api/types";

// A capacity-limited occurrence can require a booking even when admission costs nothing.
export function acceptsApplications(event: PublicPost) {
  return event.isLive && event.registration?.hasQueue === true &&
    event.registration.availability !== "closed" && (!event.endsAt || Date.parse(event.endsAt) > Date.now());
}

export function registrationLink(event: PublicPost) {
  return "/events?event=" + encodeURIComponent(event.slug) + "#register";
}
