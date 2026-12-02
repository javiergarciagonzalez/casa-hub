import { describe, it, expect } from "vitest";
import {
  eventOccursOnDate,
  eventOverlapsDateRange,
  formatEventDayTimeLabel,
  formatEventRangeSummary,
  getEventInclusiveDateRange,
} from "../calendar-utils";

describe("calendar-utils multi-day events", () => {
  it("treats iCal all-day DTEND as exclusive", () => {
    const ev = {
      start_at: "2026-11-24",
      end_at: "2026-11-26",
      all_day: true,
      source: "ical" as const,
    };
    expect(getEventInclusiveDateRange(ev)).toEqual({
      startDay: "2026-11-24",
      endDay: "2026-11-25",
    });
    expect(eventOccursOnDate(ev, "2026-11-24")).toBe(true);
    expect(eventOccursOnDate(ev, "2026-11-25")).toBe(true);
    expect(eventOccursOnDate(ev, "2026-11-26")).toBe(false);
  });

  it("treats single-day iCal all-day event (DTEND = next day) as single day", () => {
    const ev = {
      start_at: "2026-11-24",
      end_at: "2026-11-25",
      all_day: true,
      source: "ical" as const,
    };
    expect(getEventInclusiveDateRange(ev)).toEqual({
      startDay: "2026-11-24",
      endDay: "2026-11-24",
    });
    expect(eventOccursOnDate(ev, "2026-11-24")).toBe(true);
    expect(eventOccursOnDate(ev, "2026-11-25")).toBe(false);
  });

  it("treats local all-day multi-day events as inclusive", () => {
    const ev = {
      start_at: "2026-11-24",
      end_at: "2026-11-26",
      all_day: true,
      source: "local" as const,
    };
    expect(eventOccursOnDate(ev, "2026-11-24")).toBe(true);
    expect(eventOccursOnDate(ev, "2026-11-25")).toBe(true);
    expect(eventOccursOnDate(ev, "2026-11-26")).toBe(true);
    expect(eventOccursOnDate(ev, "2026-11-27")).toBe(false);
  });

  it("handles timed multi-day events and midnight end boundary", () => {
    const trip = {
      start_at: "2026-11-24T18:00:00",
      end_at: "2026-11-26T10:00:00",
      all_day: false,
      source: "local" as const,
    };
    expect(eventOccursOnDate(trip, "2026-11-24")).toBe(true);
    expect(eventOccursOnDate(trip, "2026-11-25")).toBe(true);
    expect(eventOccursOnDate(trip, "2026-11-26")).toBe(true);
    expect(formatEventDayTimeLabel(trip, "2026-11-24")).toBe("Desde 18:00");
    expect(formatEventDayTimeLabel(trip, "2026-11-25")).toBe("Todo el día");
    expect(formatEventDayTimeLabel(trip, "2026-11-26")).toBe("Hasta 10:00");
    expect(formatEventRangeSummary(trip)).toBe("2026-11-24 18:00 → 2026-11-26 10:00");

    const endsAtMidnight = {
      start_at: "2026-11-24T20:00:00",
      end_at: "2026-11-25T00:00:00",
      all_day: false,
      source: "ical" as const,
    };
    expect(eventOccursOnDate(endsAtMidnight, "2026-11-24")).toBe(true);
    expect(eventOccursOnDate(endsAtMidnight, "2026-11-25")).toBe(false);
  });

  it("checks range overlap for events starting before rangeStart", () => {
    const ev = {
      start_at: "2026-11-20",
      end_at: "2026-11-25",
      all_day: true,
      source: "ical" as const,
    };
    expect(eventOverlapsDateRange(ev, "2026-11-22", "2026-11-24")).toBe(true);
    expect(eventOverlapsDateRange(ev, "2026-11-25", "2026-11-28")).toBe(false);
  });
});
