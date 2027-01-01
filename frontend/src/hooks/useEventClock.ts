import { useEffect, useState } from "react";
import type { PublicPost } from "../api/types";

// Wake at actual starts/ends, including when a suspended tab becomes visible.
export function useEventClock(events: PublicPost[] = []) {
  const [, refresh] = useState(0);
  const now = Date.now();
  let boundary = Infinity;
  for (const event of events) {
    for (const iso of [event.startsAt, event.endsAt]) {
      const time = iso && Date.parse(iso);
      if (time && time > now) boundary = Math.min(boundary, time);
    }
  }
  useEffect(() => {
    if (!Number.isFinite(boundary)) return;
    let timer: number;
    const wake = () => {
      window.clearTimeout(timer);
      const delay = boundary - Date.now();
      if (delay <= 0) refresh(n => n + 1);
      else timer = window.setTimeout(wake, Math.min(delay, 2_147_483_647));
    };
    wake();
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [boundary]);
  return now;
}
