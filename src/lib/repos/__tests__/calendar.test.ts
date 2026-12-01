import { describe, it, expect } from "vitest";
import { initDatabase } from "@/db";
import {
  createLocalEvent,
  deleteLocalEvent,
  getLocalEventById,
  listUnifiedCalendarEvents,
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
});
