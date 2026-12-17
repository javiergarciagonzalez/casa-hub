import { desc, eq } from "drizzle-orm";
import { getDb, type CasaHubDb } from "@/db";
import { notes, type Note } from "@/db/schema";

export interface CreateNoteInput {
  title: string;
  content?: string;
  color?: string;
  is_pinned?: number | boolean;
  drawing_data?: string | null;
  author_member_id?: number | null;
}

export function listNotes(db: CasaHubDb = getDb()): Note[] {
  return db
    .select()
    .from(notes)
    .orderBy(desc(notes.is_pinned), desc(notes.updated_at))
    .all();
}

export function createNote(
  input: CreateNoteInput,
  db: CasaHubDb = getDb()
): Note {
  const now = new Date().toISOString();
  return db
    .insert(notes)
    .values({
      title: input.title.trim(),
      content: input.content ?? "",
      color: input.color || "amber",
      is_pinned: input.is_pinned ? 1 : 0,
      drawing_data: input.drawing_data ?? null,
      author_member_id: input.author_member_id ?? null,
      updated_at: now,
    })
    .returning()
    .get();
}

export function updateNote(
  id: number,
  input: Partial<CreateNoteInput>,
  db: CasaHubDb = getDb()
): Note | null {
  const existing = db.select().from(notes).where(eq(notes.id, id)).get();
  if (!existing) return null;

  const updates: Partial<typeof notes.$inferInsert> = {
    updated_at: new Date().toISOString(),
  };
  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.content !== undefined) updates.content = input.content;
  if (input.color !== undefined) updates.color = input.color;
  if (input.is_pinned !== undefined) updates.is_pinned = input.is_pinned ? 1 : 0;
  if (input.drawing_data !== undefined) updates.drawing_data = input.drawing_data;
  if (input.author_member_id !== undefined)
    updates.author_member_id = input.author_member_id;

  return db
    .update(notes)
    .set(updates)
    .where(eq(notes.id, id))
    .returning()
    .get();
}

export function deleteNote(id: number, db: CasaHubDb = getDb()): boolean {
  const existing = db.select().from(notes).where(eq(notes.id, id)).get();
  if (!existing) return false;
  db.delete(notes).where(eq(notes.id, id)).run();
  return true;
}
