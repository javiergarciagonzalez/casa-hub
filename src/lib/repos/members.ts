import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { members, type Member } from "@/db/schema";

export interface CreateMemberInput {
  name: string;
  avatar_emoji?: string;
  color?: string;
  is_pet?: number | boolean;
  sort_order?: number;
}

export interface UpdateMemberInput {
  name?: string;
  avatar_emoji?: string;
  color?: string;
  is_pet?: number | boolean;
  sort_order?: number;
}

export function listMembers(): Member[] {
  const db = getDb();
  return db
    .select()
    .from(members)
    .orderBy(asc(members.sort_order), asc(members.id))
    .all();
}

export function getMemberById(id: number): Member | undefined {
  const db = getDb();
  return db.select().from(members).where(eq(members.id, id)).get();
}

export function createMember(input: CreateMemberInput): Member {
  const db = getDb();
  const now = new Date().toISOString();
  const res = db
    .insert(members)
    .values({
      name: input.name.trim(),
      avatar_emoji: input.avatar_emoji || "🙂",
      color: input.color || "#3b82f6",
      is_pet: input.is_pet ? 1 : 0,
      sort_order: input.sort_order ?? 0,
      created_at: now,
    })
    .returning()
    .get();
  return res;
}

export function updateMember(id: number, input: UpdateMemberInput): Member | null {
  const db = getDb();
  const existing = getMemberById(id);
  if (!existing) return null;

  const updates: Partial<typeof members.$inferInsert> = {};
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.avatar_emoji !== undefined) updates.avatar_emoji = input.avatar_emoji;
  if (input.color !== undefined) updates.color = input.color;
  if (input.is_pet !== undefined) updates.is_pet = input.is_pet ? 1 : 0;
  if (input.sort_order !== undefined) updates.sort_order = input.sort_order;

  if (Object.keys(updates).length === 0) return existing;

  return db
    .update(members)
    .set(updates)
    .where(eq(members.id, id))
    .returning()
    .get();
}

export function deleteMember(id: number): boolean {
  const db = getDb();
  const existing = getMemberById(id);
  if (!existing) return false;
  db.delete(members).where(eq(members.id, id)).run();
  return true;
}
