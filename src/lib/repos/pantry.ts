import { eq } from "drizzle-orm";
import { getDb, type CasaHubDb } from "@/db";
import { pantryItems, type PantryItem } from "@/db/schema";
import { getDaysDifference } from "@/lib/formatters";
import { guessAisle } from "@/lib/aisles";

export interface PantryItemDTO extends PantryItem {
  days_left: number | null;
}

export interface CreatePantryInput {
  name: string;
  location?: "fridge" | "freezer" | "pantry" | string;
  quantity?: number;
  unit?: string;
  expiry_date?: string | null;
  aisle?: string;
  image_url?: string | null;
  stock_level?: "ok" | "low" | "empty" | string;
  notes?: string | null;
}

export interface UpdatePantryInput {
  name?: string;
  location?: string;
  quantity?: number;
  unit?: string;
  expiry_date?: string | null;
  aisle?: string;
  image_url?: string | null;
  stock_level?: "ok" | "low" | "empty" | string;
  notes?: string | null;
}

function toDto(row: PantryItem): PantryItemDTO {
  return {
    ...row,
    days_left: row.expiry_date ? getDaysDifference(row.expiry_date) : null,
  };
}

export function listPantryItems(
  location?: string,
  db: CasaHubDb = getDb()
): PantryItemDTO[] {
  const rows = db.select().from(pantryItems).all();
  let list = rows.map(toDto);

  if (location && location !== "all") {
    list = list.filter((i) => i.location === location);
  }

  // Sort: expiry_date IS NULL last, then earliest expiry_date, then name ASC
  list.sort((a, b) => {
    if (a.expiry_date && !b.expiry_date) return -1;
    if (!a.expiry_date && b.expiry_date) return 1;
    if (a.expiry_date && b.expiry_date) {
      const cmp = a.expiry_date.localeCompare(b.expiry_date);
      if (cmp !== 0) return cmp;
    }
    return a.name.localeCompare(b.name, "es");
  });

  return list;
}

export function createPantryItem(
  input: CreatePantryInput,
  db: CasaHubDb = getDb()
): PantryItemDTO {
  const now = new Date().toISOString();
  const cleanName = input.name.trim();
  const row = db
    .insert(pantryItems)
    .values({
      name: cleanName,
      location: input.location || "pantry",
      quantity: typeof input.quantity === "number" ? input.quantity : 1,
      unit: input.unit?.trim() || "ud",
      expiry_date: input.expiry_date || null,
      aisle: input.aisle?.trim() || guessAisle(cleanName),
      image_url: input.image_url ?? null,
      stock_level: input.stock_level || ((input.quantity ?? 1) <= 0 ? "empty" : "ok"),
      notes: input.notes ?? null,
      updated_at: now,
    })
    .returning()
    .get();
  return toDto(row);
}

export function updatePantryItem(
  id: number,
  input: UpdatePantryInput,
  db: CasaHubDb = getDb()
): PantryItemDTO | null {
  const existing = db
    .select()
    .from(pantryItems)
    .where(eq(pantryItems.id, id))
    .get();
  if (!existing) return null;

  const updates: Partial<typeof pantryItems.$inferInsert> = {
    updated_at: new Date().toISOString(),
  };
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.location !== undefined) updates.location = input.location;
  if (input.quantity !== undefined) {
    updates.quantity = Math.max(0, input.quantity);
    if (input.stock_level === undefined) {
      updates.stock_level = updates.quantity <= 0 ? "empty" : existing.stock_level === "empty" ? "ok" : existing.stock_level;
    }
  }
  if (input.unit !== undefined) updates.unit = input.unit;
  if (input.expiry_date !== undefined) updates.expiry_date = input.expiry_date;
  if (input.aisle !== undefined) updates.aisle = input.aisle;
  if (input.stock_level !== undefined) updates.stock_level = input.stock_level;
  if (input.notes !== undefined) updates.notes = input.notes;

  const updated = db
    .update(pantryItems)
    .set(updates)
    .where(eq(pantryItems.id, id))
    .returning()
    .get();
  return toDto(updated);
}

export function deletePantryItem(id: number, db: CasaHubDb = getDb()): boolean {
  const existing = db
    .select()
    .from(pantryItems)
    .where(eq(pantryItems.id, id))
    .get();
  if (!existing) return false;
  db.delete(pantryItems).where(eq(pantryItems.id, id)).run();
  return true;
}
