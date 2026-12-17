import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, type CasaHubDb } from "@/db";
import { members, shoppingItems, type ShoppingItem } from "@/db/schema";
import { guessAisle } from "@/lib/aisles";

export interface ShoppingItemDTO extends ShoppingItem {
  added_by_member_name?: string | null;
  added_by_member_emoji?: string | null;
  added_by_member_color?: string | null;
}

export interface CreateShoppingInput {
  name: string;
  quantity?: string;
  aisle?: string;
  is_staple?: number | boolean;
  added_by_member_id?: number | null;
  image_url?: string | null;
  notes?: string | null;
}

export interface UpdateShoppingInput {
  name?: string;
  quantity?: string;
  aisle?: string;
  is_checked?: number | boolean;
  is_staple?: number | boolean;
  notes?: string | null;
}

export function listShoppingItems(db: CasaHubDb = getDb()): {
  items: ShoppingItemDTO[];
  staples: ShoppingItemDTO[];
} {
  const allMembers = db.select().from(members).all();
  const memberMap = new Map(allMembers.map((m) => [m.id, m]));

  const rows = db
    .select()
    .from(shoppingItems)
    .orderBy(
      asc(shoppingItems.is_checked),
      asc(shoppingItems.aisle),
      desc(shoppingItems.created_at)
    )
    .all();

  const all: ShoppingItemDTO[] = rows.map((row) => {
    const m = row.added_by_member_id ? memberMap.get(row.added_by_member_id) : undefined;
    return {
      ...row,
      added_by_member_name: m?.name ?? null,
      added_by_member_emoji: m?.avatar_emoji ?? null,
      added_by_member_color: m?.color ?? null,
    };
  });

  const staples = all.filter((i) => i.is_staple === 1 && i.is_checked === 1);
  return { items: all, staples };
}

export function addOrReactivateShoppingItem(
  input: CreateShoppingInput,
  db: CasaHubDb = getDb()
): ShoppingItem {
  const cleanName = input.name.trim();
  const cleanQty = input.quantity?.trim() || "1";
  const resolvedAisle = input.aisle?.trim() || guessAisle(cleanName);
  const now = new Date().toISOString();

  // Check for existing item with same name (case-insensitive)
  const existingAll = db.select().from(shoppingItems).all();
  const existing = existingAll.find(
    (item) => item.name.toLowerCase() === cleanName.toLowerCase()
  );

  if (existing) {
    // Reactivate if checked, or update quantity if already pending
    return db
      .update(shoppingItems)
      .set({
        is_checked: 0,
        quantity: cleanQty,
        aisle: input.aisle?.trim() ? resolvedAisle : existing.aisle,
        is_staple:
          input.is_staple !== undefined
            ? input.is_staple
              ? 1
              : 0
            : existing.is_staple,
        notes: input.notes !== undefined ? input.notes : existing.notes,
        image_url: input.image_url !== undefined ? input.image_url : existing.image_url,
        updated_at: now,
      })
      .where(eq(shoppingItems.id, existing.id))
      .returning()
      .get();
  }

  return db
    .insert(shoppingItems)
    .values({
      name: cleanName,
      quantity: cleanQty,
      aisle: resolvedAisle,
      is_checked: 0,
      is_staple: input.is_staple ? 1 : 0,
      added_by_member_id: input.added_by_member_id ?? null,
      image_url: input.image_url ?? null,
      notes: input.notes ?? null,
      created_at: now,
      updated_at: now,
    })
    .returning()
    .get();
}

export function updateShoppingItem(
  id: number,
  input: UpdateShoppingInput,
  db: CasaHubDb = getDb()
): ShoppingItem | null {
  const existing = db
    .select()
    .from(shoppingItems)
    .where(eq(shoppingItems.id, id))
    .get();
  if (!existing) return null;

  const updates: Partial<typeof shoppingItems.$inferInsert> = {
    updated_at: new Date().toISOString(),
  };
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.quantity !== undefined) updates.quantity = input.quantity.trim() || "1";
  if (input.aisle !== undefined) updates.aisle = input.aisle;
  if (input.is_checked !== undefined) updates.is_checked = input.is_checked ? 1 : 0;
  if (input.is_staple !== undefined) updates.is_staple = input.is_staple ? 1 : 0;
  if (input.notes !== undefined) updates.notes = input.notes;

  return db
    .update(shoppingItems)
    .set(updates)
    .where(eq(shoppingItems.id, id))
    .returning()
    .get();
}

export function deleteShoppingItem(id: number, db: CasaHubDb = getDb()): boolean {
  const existing = db
    .select()
    .from(shoppingItems)
    .where(eq(shoppingItems.id, id))
    .get();
  if (!existing) return false;
  db.delete(shoppingItems).where(eq(shoppingItems.id, id)).run();
  return true;
}

export function clearCheckedShoppingItems(db: CasaHubDb = getDb()): number {
  const toDelete = db
    .select({ id: shoppingItems.id })
    .from(shoppingItems)
    .where(and(eq(shoppingItems.is_checked, 1), eq(shoppingItems.is_staple, 0)))
    .all();

  if (toDelete.length > 0) {
    db.delete(shoppingItems)
      .where(and(eq(shoppingItems.is_checked, 1), eq(shoppingItems.is_staple, 0)))
      .run();
  }
  return toDelete.length;
}

export function replacePendingShoppingItems(
  newItems: Array<{
    name: string;
    quantity?: string;
    aisle?: string;
    image_url?: string | null;
  }>,
  db: CasaHubDb = getDb()
): ShoppingItem[] {
  const now = new Date().toISOString();

  return db.transaction((tx) => {
    tx.delete(shoppingItems).where(eq(shoppingItems.is_checked, 0)).run();

    const inserted: ShoppingItem[] = [];
    for (const item of newItems) {
      const cleanName = item.name.trim();
      if (!cleanName) continue;
      const row = tx
        .insert(shoppingItems)
        .values({
          name: cleanName,
          quantity: item.quantity?.trim() || "1 ud",
          aisle: item.aisle?.trim() || guessAisle(cleanName),
          is_checked: 0,
          is_staple: 0,
          image_url: item.image_url ?? null,
          created_at: now,
          updated_at: now,
        })
        .returning()
        .get();
      inserted.push(row);
    }
    return inserted;
  });
}
