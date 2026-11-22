import { describe, it, expect } from "vitest";
import { parseIcsEvents } from "../ical-parser";

describe("iCal (.ics) Parser", () => {
  it("parses all-day events, UTC datetime events, and unfolded lines", () => {
    const sampleIcs = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:ev-1",
      "SUMMARY:Vacaciones en la playa",
      "DTSTART;VALUE=DATE:20261124",
      "DTEND;VALUE=DATE:20261126",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:ev-2",
      "SUMMARY:Cita veterinario",
      " Neo",
      "DTSTART:20261125T103000Z",
      "LOCATION:Clínica Norte",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const events = parseIcsEvents(sampleIcs, "2026-11-22", "2026-11-30");
    expect(events).toHaveLength(2);
    expect(events[0].all_day).toBe(true);
    expect(events[0].start_at).toBe("2026-11-24");

    expect(events[1].all_day).toBe(false);
    expect(events[1].title).toBe("Cita veterinarioNeo");
    expect(events[1].location).toBe("Clínica Norte");
  });
});
