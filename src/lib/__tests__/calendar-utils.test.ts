import { describe, it, expect } from "vitest";
import {
  eventOccursOnDate,
  eventOverlapsDateRange,
  formatEventDayTimeLabel,
  formatEventRangeSummary,
  formatNextEventWhenLabel,
  getEventInclusiveDateRange,
  pickNextUpcomingEvent,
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

describe("calendar-utils next upcoming event", () => {
  it("skips past timed events and picks the earliest upcoming or ongoing one", () => {
    const now = new Date(2026, 11, 15, 11, 54);
    const events = [
      { id: 1, title: "Pasado", start_at: "2026-12-15T09:00:00", end_at: "2026-12-15T10:00:00", all_day: 0 },
      { id: 2, title: "Mañana", start_at: "2026-12-16T10:00:00", end_at: "2026-12-16T11:00:00", all_day: 0 },
      { id: 3, title: "Fisioterapia", start_at: "2026-12-15T17:30:00", end_at: "2026-12-15T18:30:00", all_day: 0 },
    ];
    const picked = pickNextUpcomingEvent(events, now);
    expect(picked?.id).toBe(3);
    expect(formatNextEventWhenLabel(picked!, now)).toBe("Hoy · 17:30");
  });

  it("formats tomorrow and future dates with day and time or all-day", () => {
    const now = new Date(2026, 11, 15, 11, 54);
    const tomorrowEvent = {
      start_at: "2026-12-16",
      end_at: "2026-12-17",
      all_day: 1,
      source: "ical" as const,
    };
    expect(formatNextEventWhenLabel(tomorrowEvent, now)).toBe("Mañana · Todo el día");

    const futureEvent = {
      start_at: "2026-12-17T10:15:00",
      end_at: "2026-12-17T11:00:00",
      all_day: 0,
    };
    const label = formatNextEventWhenLabel(futureEvent, now);
    expect(label).toContain("17");
    expect(label).toContain("10:15");
  });
});
