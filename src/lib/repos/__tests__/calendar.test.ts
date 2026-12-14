import { describe, it, expect, vi, afterEach } from "vitest";
import { initDatabase } from "@/db";
import { settings } from "@/db/schema";
import * as googleCalendar from "@/lib/google-calendar";
import {
  createIcalFeed,
  createLocalEvent,
  deleteLocalEvent,
  getLocalEventById,
  hideIcalEvent,
  listUnifiedCalendarEvents,
  resolveDefaultGoogleCalendarId,
  updateLocalEvent,
} from "../calendar";

describe("Calendar Repository", () => {
  it("returns local multi-day events when querying middle or end days of the span", async () => {
    const { db, sqlite } = initDatabase(":memory:");

    createLocalEvent(
      {
        title: "Puente de diciembre",
        start_at: "2026-12-05",
        end_at: "2026-12-08",
        all_day: true,
      },
      db
    );

    const middleDay = await listUnifiedCalendarEvents(
      "2026-12-06",
      "2026-12-06",
      null,
      db
    );
    expect(middleDay.some((e) => e.title === "Puente de diciembre")).toBe(true);

    const endDay = await listUnifiedCalendarEvents(
      "2026-12-08",
      "2026-12-08",
      null,
      db
    );
    expect(endDay.some((e) => e.title === "Puente de diciembre")).toBe(true);

    const afterRange = await listUnifiedCalendarEvents(
      "2026-12-09",
      "2026-12-10",
      null,
      db
    );
    expect(afterRange.some((e) => e.title === "Puente de diciembre")).toBe(false);

    sqlite.close();
  });

  it("updates and deletes local events", () => {
    const { db, sqlite } = initDatabase(":memory:");

    const created = createLocalEvent(
      {
        title: "Dentista",
        start_at: "2026-12-10T10:00:00",
        end_at: "2026-12-10T11:00:00",
        all_day: false,
        location: "Clínica Centro",
      },
      db
    );

    const updated = updateLocalEvent(
      created.id,
      {
        title: "Dentista (revisión)",
        start_at: "2026-12-10T12:00:00",
        end_at: "2026-12-10T13:00:00",
        location: null,
        notes: "Llevar radiografía",
      },
      db
    );

    expect(updated).not.toBeNull();
    expect(updated?.title).toBe("Dentista (revisión)");
    expect(updated?.start_at).toBe("2026-12-10T12:00:00");
    expect(updated?.location).toBeNull();
    expect(updated?.notes).toBe("Llevar radiografía");

    expect(deleteLocalEvent(created.id, db)).toBe(true);
    expect(getLocalEventById(created.id, db)).toBeUndefined();
    expect(deleteLocalEvent(created.id, db)).toBe(false);

    sqlite.close();
  });

  it("hides deleted external iCal events from listUnifiedCalendarEvents", async () => {
    const { db, sqlite } = initDatabase(":memory:");
    const feed = createIcalFeed(
      {
        name: "Google Casa",
        url: "https://calendar.google.com/calendar/ical/test/basic.ics",
      },
      db
    );

    const sampleIcs = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:ev-123@google.com",
      "DTSTART;VALUE=DATE:20261215",
      "DTEND;VALUE=DATE:20261216",
      "SUMMARY:Reunión colegio",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(sampleIcs, { status: 200 })
    );

    try {
      const before = await listUnifiedCalendarEvents(
        "2026-12-15",
        "2026-12-15",
        null,
        db,
        true
      );
      expect(before.some((e) => e.external_uid === "ev-123@google.com")).toBe(true);

      hideIcalEvent(feed.id, "ev-123@google.com", db);

      const after = await listUnifiedCalendarEvents(
        "2026-12-15",
        "2026-12-15",
        null,
        db,
        true
      );
      expect(after.some((e) => e.external_uid === "ev-123@google.com")).toBe(false);
    } finally {
      fetchSpy.mockRestore();
      sqlite.close();
    }
  });

  it("only queries Google primary calendar when google_show_primary_calendar is true", async () => {
    const { db, sqlite } = initDatabase(":memory:");
    createIcalFeed(
      {
        name: "Familia",
        url: "https://calendar.google.com/calendar/ical/family123%40group.calendar.google.com/private-abc/basic.ics",
      },
      db
    );

    const googleSpy = vi
      .spyOn(googleCalendar, "listGoogleCalendarEvents")
      .mockImplementation(async (_start, _end, calendarId = "primary") => [
        {
          id: `ev-${calendarId}`,
          calendarId,
          title: calendarId === "primary" ? "Personal" : "Familia",
          start_at: "2026-12-15T10:00:00",
          end_at: "2026-12-15T11:00:00",
          all_day: false,
          location: null,
          notes: null,
        },
      ]);
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("BEGIN:VCALENDAR\r\nEND:VCALENDAR", { status: 200 }));

    try {
      const withoutPrimary = await listUnifiedCalendarEvents(
        "2026-12-15",
        "2026-12-15",
        null,
        db,
        true
      );
      expect(withoutPrimary.map((e) => e.title)).toEqual(["Familia"]);

      db.insert(settings)
        .values({
          key: "google_show_primary_calendar",
          value: "true",
          updated_at: new Date().toISOString(),
        })
        .run();

      const withPrimary = await listUnifiedCalendarEvents(
        "2026-12-15",
        "2026-12-15",
        null,
        db,
        true
      );
      expect(withPrimary.map((e) => e.title).sort()).toEqual(["Familia", "Personal"]);
    } finally {
      googleSpy.mockRestore();
      fetchSpy.mockRestore();
      sqlite.close();
    }
  });

  it("resolves default Google calendar ID from settings or first Google iCal feed", () => {
    const { db, sqlite } = initDatabase(":memory:");

    expect(resolveDefaultGoogleCalendarId(db)).toBe("primary");

    createIcalFeed(
      {
        name: "Familia",
        url: "https://calendar.google.com/calendar/ical/family123%40group.calendar.google.com/private-abc/basic.ics",
      },
      db
    );
    expect(resolveDefaultGoogleCalendarId(db)).toBe(
      "family123@group.calendar.google.com"
    );

    db.insert(settings)
      .values({
        key: "google_default_calendar_id",
        value: "primary",
        updated_at: new Date().toISOString(),
      })
      .run();
    expect(resolveDefaultGoogleCalendarId(db)).toBe("primary");

    sqlite.close();
  });
});
