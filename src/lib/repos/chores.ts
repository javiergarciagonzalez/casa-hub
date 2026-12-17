import { and, asc, desc, eq, like } from "drizzle-orm";
import { getDb, type CasaHubDb } from "@/db";
import { choreLogs, chores, members, type Chore } from "@/db/schema";
import { getTodayIsoDate } from "@/lib/formatters";

export interface ChoreDTO extends Chore {
  completed_today: boolean;
  days_since_last: number | null;
  assigned_member_name: string | null;
  assigned_member_emoji: string | null;
  assigned_member_color: string | null;
  last_completed_by_name: string | null;
  last_completed_by_emoji: string | null;
}

export interface CreateChoreInput {
  title: string;
  category?: string;
  assigned_member_id?: number | null;
  frequency_days?: number | null;
  icon?: string;
  sort_order?: number;
}

export function listChores(
  db: CasaHubDb = getDb(),
  nowDate: Date = new Date()
): {
  chores: ChoreDTO[];
  recentLogs: Array<{
    id: number;
    chore_id: number;
    chore_title: string;
    completed_by_name: string | null;
    completed_at: string;
  }>;
} {
  const today = getTodayIsoDate(nowDate);
  const allMembers = db.select().from(members).all();
  const memberMap = new Map(allMembers.map((m) => [m.id, m]));

  const rows = db
    .select()
    .from(chores)
    .where(eq(chores.is_active, 1))
    .orderBy(asc(chores.category), asc(chores.sort_order), asc(chores.id))
    .all();

  const choreList: ChoreDTO[] = rows.map((c) => {
    const assigned = c.assigned_member_id
      ? memberMap.get(c.assigned_member_id)
      : undefined;
    const completedBy = c.last_completed_by_member_id
      ? memberMap.get(c.last_completed_by_member_id)
      : undefined;
    let daysSinceLast: number | null = null;
    if (c.last_completed_at) {
      const datePart = c.last_completed_at.slice(0, 10);
      const [y, m, d] = datePart.split("-").map(Number);
      if (y && m && d) {
        const lastMs = new Date(y, m - 1, d).getTime();
        const todayMs = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
        daysSinceLast = Math.max(0, Math.round((todayMs - lastMs) / 86_400_000));
      }
    }
    return {
      ...c,
      completed_today: Boolean(
        c.last_completed_at && c.last_completed_at.startsWith(today)
      ),
      days_since_last: daysSinceLast,
      assigned_member_name: assigned?.name ?? null,
      assigned_member_emoji: assigned?.avatar_emoji ?? null,
      assigned_member_color: assigned?.color ?? null,
      last_completed_by_name: completedBy?.name ?? null,
      last_completed_by_emoji: completedBy?.avatar_emoji ?? null,
    };
  });

  const logs = db
    .select({
      id: choreLogs.id,
      chore_id: choreLogs.chore_id,
      chore_title: chores.title,
      completed_by_member_id: choreLogs.completed_by_member_id,
      completed_at: choreLogs.completed_at,
    })
    .from(choreLogs)
    .innerJoin(chores, eq(choreLogs.chore_id, chores.id))
    .orderBy(desc(choreLogs.completed_at), desc(choreLogs.id))
    .limit(10)
    .all()
    .map((l) => ({
      id: l.id,
      chore_id: l.chore_id,
      chore_title: l.chore_title,
      completed_by_name: l.completed_by_member_id
        ? memberMap.get(l.completed_by_member_id)?.name ?? null
        : null,
      completed_at: l.completed_at,
    }));

  return { chores: choreList, recentLogs: logs };
}

export function createChore(
  input: CreateChoreInput,
  db: CasaHubDb = getDb()
): Chore {
  return db
    .insert(chores)
    .values({
      title: input.title.trim(),
      category: input.category || "daily",
      assigned_member_id: input.assigned_member_id ?? null,
      frequency_days: input.frequency_days ?? 1,
      icon: input.icon || "CheckCircle2",
      sort_order: input.sort_order ?? 0,
      is_active: 1,
      streak_count: 0,
    })
    .returning()
    .get();
}

export function updateChore(
  id: number,
  input: Partial<CreateChoreInput> & { is_active?: number | boolean },
  db: CasaHubDb = getDb()
): Chore | null {
  const existing = db.select().from(chores).where(eq(chores.id, id)).get();
  if (!existing) return null;

  const updates: Partial<typeof chores.$inferInsert> = {};
  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.category !== undefined) updates.category = input.category;
  if (input.assigned_member_id !== undefined)
    updates.assigned_member_id = input.assigned_member_id;
  if (input.frequency_days !== undefined)
    updates.frequency_days = input.frequency_days;
  if (input.icon !== undefined) updates.icon = input.icon;
  if (input.sort_order !== undefined) updates.sort_order = input.sort_order;
  if (input.is_active !== undefined) updates.is_active = input.is_active ? 1 : 0;

  return db
    .update(chores)
    .set(updates)
    .where(eq(chores.id, id))
    .returning()
    .get();
}

export function deleteChore(id: number, db: CasaHubDb = getDb()): boolean {
  const existing = db.select().from(chores).where(eq(chores.id, id)).get();
  if (!existing) return false;
  db.delete(chores).where(eq(chores.id, id)).run();
  return true;
}

export function toggleChoreToday(
  choreId: number,
  memberId?: number | null,
  db: CasaHubDb = getDb(),
  nowDate: Date = new Date()
): ChoreDTO | null {
  const chore = db.select().from(chores).where(eq(chores.id, choreId)).get();
  if (!chore) return null;

  const today = getTodayIsoDate(nowDate);
  const yesterdayDate = new Date(nowDate);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getTodayIsoDate(yesterdayDate);

  const isCompletedToday = Boolean(
    chore.last_completed_at && chore.last_completed_at.startsWith(today)
  );

  if (!isCompletedToday) {
    const nowIso = `${today}T${String(nowDate.getHours()).padStart(2, "0")}:${String(
      nowDate.getMinutes()
    ).padStart(2, "0")}:${String(nowDate.getSeconds()).padStart(2, "0")}`;

    const wasYesterday = Boolean(
      chore.last_completed_at && chore.last_completed_at.startsWith(yesterday)
    );
    const nextStreak =
      chore.streak_count === 0 || wasYesterday ? chore.streak_count + 1 : 1;

    db.update(chores)
      .set({
        last_completed_at: nowIso,
        last_completed_by_member_id: memberId ?? null,
        streak_count: nextStreak,
      })
      .where(eq(chores.id, choreId))
      .run();

    db.insert(choreLogs)
      .values({
        chore_id: choreId,
        completed_by_member_id: memberId ?? null,
        completed_at: nowIso,
      })
      .run();
  } else {
    // Undo today's completion
    const todayLog = db
      .select()
      .from(choreLogs)
      .where(
        and(
          eq(choreLogs.chore_id, choreId),
          like(choreLogs.completed_at, `${today}%`)
        )
      )
      .orderBy(desc(choreLogs.id))
      .get();

    if (todayLog) {
      db.delete(choreLogs).where(eq(choreLogs.id, todayLog.id)).run();
    }

    const prevLog = db
      .select()
      .from(choreLogs)
      .where(eq(choreLogs.chore_id, choreId))
      .orderBy(desc(choreLogs.completed_at), desc(choreLogs.id))
      .get();

    db.update(chores)
      .set({
        last_completed_at: prevLog ? prevLog.completed_at : null,
        last_completed_by_member_id: prevLog
          ? prevLog.completed_by_member_id
          : null,
        streak_count: Math.max(0, chore.streak_count - 1),
      })
      .where(eq(chores.id, choreId))
      .run();
  }

  return listChores(db, nowDate).chores.find((c) => c.id === choreId) ?? null;
}
