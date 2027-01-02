import { describe, expect, it } from "vitest";

import { EVENT_KINDS } from "../../domain/eventKinds";
import { changeKind, EMPTY_EDITOR, editorToInput, nextScheduledStart } from "./PostsPanel";

describe("post editor contracts", () => {
  it("sends explicit nulls when optional event fields are cleared", () => {
    const input = editorToInput({
      ...EMPTY_EDITOR,
      title: "Converted post",
      status: "draft",
    });

    expect(input).toMatchObject({
      eventKind: null,
      startsAt: null,
      endsAt: null,
      publishAt: null,
    });
  });

  it("chooses the next configured Tuesday without changing its time", () => {
    const monday = new Date(2026, 6, 6, 12, 0, 0);
    expect(nextScheduledStart({ weekday: 1, time: "20:00" }, monday))
      .toBe("2026-07-07T20:00");
  });

  it("chooses the next configured Saturday", () => {
    const monday = new Date(2026, 6, 6, 12, 0, 0);
    expect(nextScheduledStart({ weekday: 5, time: "09:00" }, monday))
      .toBe("2026-07-11T09:00");
  });

  it("leaves the date empty when a kind has no schedule", () => {
    expect(nextScheduledStart(null, new Date(2026, 6, 6, 12, 0, 0))).toBe("");
  });
});

describe("event defaults", () => {
  it.each(["2027-01-02T07:00Z", "2027-01-02T08:30Z", "2027-01-05T19:01Z", "2027-07-14T09:00Z"])(
    "matches a direct selection for every ordered pair at %s", instant => {
      const now = new Date(instant);
      const kinds = Object.keys(EVENT_KINDS);
      const clean = new Set<never>();
      for (const a of kinds) {
        const first = changeKind(EMPTY_EDITOR, a, clean, now).editor;
        for (const b of [...kinds, ""]) {
          if (a === b) continue;
          const switched = changeKind(first, b, clean, now).editor;
          expect(switched, a + " to " + b).toEqual(changeKind(EMPTY_EDITOR, b, clean, now).editor);
          if (!b) expect(switched).toEqual(EMPTY_EDITOR);
        }
      }
    },
  );

  it("preserves explicit free signup, time and capacity and identifies overrides", () => {
    const manual = { ...EMPTY_EDITOR, startsAt: "2027-01-05T18:17", registrationLimitEnabled: true,
      registrationLimit: "21", priceEuros: "0", registrationMode: "queue" as const };
    const next = changeKind(manual, "board_games", new Set([
      "startsAt", "registrationLimitEnabled", "registrationLimit", "priceEuros", "registrationMode",
    ]));
    expect(next.overrides).toContain("registrationLimit");
    expect(next.editor.startsAt).toBe(manual.startsAt);
    expect(editorToInput(next.editor)).toMatchObject({
      registrationPriceCents: 0, registrationLimitEnabled: true, registrationLimit: 21, registrationMode: "queue",
    });
    expect(editorToInput({ ...next.editor, priceEuros: "19.99" }).registrationPriceCents).toBe(1999);
  });
});
