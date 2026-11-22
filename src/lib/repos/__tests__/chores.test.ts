import { describe, it, expect } from "vitest";
import { initDatabase } from "@/db";
import { createChore, toggleChoreToday } from "../chores";

describe("Chores Repository", () => {
  it("toggles chore completion today, increments streak, and cleanly undoes on second tap", () => {
    const { db, sqlite } = initDatabase(":memory:");

    const created = createChore({ title: "Paseo tarde Neo", category: "pet" }, db);
    const now = new Date("2026-11-22T18:30:00");

    const completed = toggleChoreToday(created.id, 1, db, now);
    expect(completed?.completed_today).toBe(true);
    expect(completed?.streak_count).toBe(1);
    expect(completed?.last_completed_by_member_id).toBe(1);

    // Second tap same day undoes completion
    const undone = toggleChoreToday(created.id, 1, db, now);
    expect(undone?.completed_today).toBe(false);
    expect(undone?.streak_count).toBe(0);
    expect(undone?.last_completed_at).toBeNull();

    sqlite.close();
  });
});
