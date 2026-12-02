import { describe, it, expect } from "vitest";
import { initDatabase, seedDefaultData } from "../index";

describe("SQLite Database Schema and Seed", () => {
  it("creates all 11 expected tables", () => {
    const { sqlite } = initDatabase(":memory:");
    const rows = sqlite
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
      )
      .all() as Array<{ name: string }>;

    const tableNames = rows.map((r) => r.name);
    const expected = [
      "settings",
      "members",
      "shopping_items",
      "recipes",
      "meal_plans",
      "pantry_items",
      "calendar_events",
      "ical_feeds",
      "chores",
      "chore_logs",
      "notes",
    ];

    for (const name of expected) {
      expect(tableNames).toContain(name);
    }
    sqlite.close();
  });

  it("seeds default members and is idempotent", () => {
    const { sqlite } = initDatabase(":memory:");

    const firstMembers = sqlite
      .prepare("SELECT name, is_pet FROM members ORDER BY sort_order ASC")
      .all() as Array<{ name: string; is_pet: number }>;

    expect(firstMembers).toHaveLength(3);
    expect(firstMembers.map((m) => m.name)).toEqual(["Gon", "Marina", "Neo"]);
    expect(firstMembers[2].is_pet).toBe(1);

    // Call seedDefaultData a second time
    seedDefaultData(sqlite);

    const secondMembers = sqlite
      .prepare("SELECT name FROM members")
      .all() as Array<{ name: string }>;
    expect(secondMembers).toHaveLength(3);

    const recipes = sqlite.prepare("SELECT title FROM recipes").all();
    expect(recipes.length).toBeGreaterThanOrEqual(50);

    const chores = sqlite.prepare("SELECT title FROM chores").all();
    expect(chores).toHaveLength(4);

    sqlite.close();
  });
});
