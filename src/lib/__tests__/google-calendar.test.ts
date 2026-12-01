import { describe, it, expect } from "vitest";
import {
  buildGoogleEventPayload,
  extractGoogleCalendarIdFromIcalUrl,
  parseGoogleDateTimeToLocal,
} from "../google-calendar";

describe("google-calendar payload builder", () => {
  it("builds all-day single and multi-day payloads with exclusive end.date", () => {
    const single = buildGoogleEventPayload({
      title: "Festivo",
      start_at: "2026-12-06",
      all_day: true,
    });
    expect(single.start).toEqual({ date: "2026-12-06" });
    expect(single.end).toEqual({ date: "2026-12-07" });

    const multi = buildGoogleEventPayload({
      title: "Vacaciones",
      start_at: "2026-12-05",
      end_at: "2026-12-08",
      all_day: true,
      location: "Sierra",
    });
    expect(multi.start).toEqual({ date: "2026-12-05" });
    expect(multi.end).toEqual({ date: "2026-12-09" });
    expect(multi.location).toBe("Sierra");
  });

  it("builds timed payloads with Europe/Madrid timezone and 1h default duration", () => {
    const timed = buildGoogleEventPayload({
      title: "Dentista",
      start_at: "2026-12-01T10:30:00",
      all_day: false,
    });
    expect(timed.start).toEqual({
      dateTime: "2026-12-01T10:30:00",
      timeZone: "Europe/Madrid",
    });
    expect(timed.end).toEqual({
      dateTime: "2026-12-01T11:30:00",
      timeZone: "Europe/Madrid",
    });
  });

  it("parses Google RFC3339 timestamps into Europe/Madrid local ISO strings", () => {
    // 2026-12-01 is CET (UTC+1)
    expect(parseGoogleDateTimeToLocal("2026-12-01T09:30:00Z")).toBe(
      "2026-12-01T10:30:00"
    );
    // 2026-07-01 is CEST (UTC+2)
    expect(parseGoogleDateTimeToLocal("2026-07-01T08:15:00Z")).toBe(
      "2026-07-01T10:15:00"
    );
  });

  it("extracts Google Calendar IDs from Google iCal URLs", () => {
    expect(
      extractGoogleCalendarIdFromIcalUrl(
        "https://calendar.google.com/calendar/ical/family123%40group.calendar.google.com/private-abc/basic.ics"
      )
    ).toBe("family123@group.calendar.google.com");
    expect(
      extractGoogleCalendarIdFromIcalUrl("https://example.com/calendar.ics")
    ).toBeNull();
  });
});
