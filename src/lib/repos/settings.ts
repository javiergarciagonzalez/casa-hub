import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";

export async function getAllSettings(): Promise<Record<string, string>> {
  const db = getDb();
  const rows = db.select().from(settings).all();
  const result: Record<string, string> = {};
  for (const row of rows) {
    result[row.key] = row.value;
  }
  return result;
}

export async function getSetting(key: string): Promise<string | null> {
  const db = getDb();
  const row = db.select().from(settings).where(eq(settings.key, key)).get();
  return row ? row.value : null;
}

export async function upsertSettings(
  record: Record<string, string>
): Promise<Record<string, string>> {
  const db = getDb();
  const now = new Date().toISOString();

  for (const [key, value] of Object.entries(record)) {
    db.insert(settings)
      .values({ key, value: String(value), updated_at: now })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value: String(value), updated_at: now },
      })
      .run();
  }

  return getAllSettings();
}
