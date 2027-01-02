import { expect, it } from "vitest";
import type { EventQueueSummary } from "../../api/types";
import { currentQueue } from "./EventRegistrationsPanel";

it("selects ongoing, upcoming, then latest past queues regardless of response order", () => {
  const queues = [1, 2, 3].map(postId => ({
    postId, title: "Breakfast", startsAt: "2027-01-0" + postId + "T09:00Z",
    endsAt: "2027-01-0" + postId + "T11:00Z",
  } as EventQueueSummary));
  for (const input of [queues, [...queues].reverse(), [queues[2], queues[0], queues[1]]]) {
    expect(currentQueue(input, Date.parse("2027-01-02T10:00Z")).postId).toBe(2);
    expect(currentQueue(input, Date.parse("2027-01-02T11:00Z")).postId).toBe(3);
    expect(currentQueue(input, Date.parse("2027-01-04T11:00Z")).postId).toBe(3);
  }
});
