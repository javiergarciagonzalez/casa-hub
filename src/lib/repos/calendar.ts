import { asc, eq } from "drizzle-orm";
import { getDb, type CasaHubDb } from "@/db";
import { calendarEvents, icalFeeds, members, type IcalFeed } from "@/db/schema";
import { parseIcsEvents, type ParsedIcsEvent } from "@/lib/ical-parser";

export interface UnifiedCalendarEvent {
  id: string;
  numeric_id?: number;
  title: string;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  member_id: number | null;
  member_name: string | null;
  color: string;
  location: string | null;
  notes: string | null;
  source: "local" | "ical";
  source_name: string;
  read_only: boolean;
}

export interface CreateEventInput {
  title: string;
  start_at: string;
  end_at?: string | null;
  all_day?: boolean | number;
  member_id?: number | null;
  location?: string | null;
  notes?: string | null;
}

interface FeedCacheEntry {
  events: ParsedIcsEvent[];
  expiresAt: number;
}

const FEED_CACHE_TTL_MS = 15 * 60 * 1000;
const icalCache = new Map<number, FeedCacheEntry>();

async function fetchFeedEvents(
  feed: IcalFeed,
  startDate: string,
  endDate: string,
  db: CasaHubDb,
  forceRefresh = false
): Promise<ParsedIcsEvent[]> {
  const now = Date.now();
  const cached = icalCache.get(feed.id);
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return cached.events.filter((ev) => {
      const d = ev.start_at.slice(0, 10);
      return d >= startDate && d <= endDate;
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(feed.url, { signal: controller.signal, cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const text = await res.text();
    const parsedAll = parseIcsEvents(text);

    icalCache.set(feed.id, {
      events: parsedAll,
      expiresAt: now + FEED_CACHE_TTL_MS,
    });

    db.update(icalFeeds)
      .set({ last_synced_at: new Date().toISOString(), last_error: null })
      .where(eq(icalFeeds.id, feed.id))
      .run();

    return parsedAll.filter((ev) => {
      const d = ev.start_at.slice(0, 10);
      return d >= startDate && d <= endDate;
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error de descarga";
    db.update(icalFeeds)
      .set({ last_error: msg })
      .where(eq(icalFeeds.id, feed.id))
      .run();
    if (cached) {
      return cached.events.filter((ev) => {
        const d = ev.start_at.slice(0, 10);
        return d >= startDate && d <= endDate;
      });
    }
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

export async function listUnifiedCalendarEvents(
  startDate: string,
  endDate: string,
  memberId?: number | null,
  db: CasaHubDb = getDb(),
  forceRefresh = false
): Promise<UnifiedCalendarEvent[]> {
  const localRows = db
    .select({
      id: calendarEvents.id,
      title: calendarEvents.title,
      start_at: calendarEvents.start_at,
      end_at: calendarEvents.end_at,
      all_day: calendarEvents.all_day,
      member_id: calendarEvents.member_id,
      location: calendarEvents.location,
      notes: calendarEvents.notes,
      member_name: members.name,
      member_color: members.color,
    })
    .from(calendarEvents)
    .leftJoin(members, eq(calendarEvents.member_id, members.id))
    .orderBy(asc(calendarEvents.start_at))
    .all();

  const unified: UnifiedCalendarEvent[] = localRows
    .filter((row) => {
      const day = row.start_at.slice(0, 10);
      if (day < startDate || day > endDate) return false;
      if (memberId && row.member_id !== memberId) return false;
      return true;
    })
    .map((row) => ({
      id: `local-${row.id}`,
      numeric_id: row.id,
      title: row.title,
      start_at: row.start_at,
      end_at: row.end_at,
      all_day: row.all_day === 1,
      member_id: row.member_id,
      member_name: row.member_name,
      color: row.member_color || "#64748b",
      location: row.location,
      notes: row.notes,
      source: "local",
      source_name: "CasaHub",
      read_only: false,
    }));

  // External iCal feeds
  const enabledFeeds = db
    .select()
    .from(icalFeeds)
    .where(eq(icalFeeds.is_enabled, 1))
    .all();

  for (const feed of enabledFeeds) {
    if (memberId && feed.member_id !== memberId) continue;
    const feedEvents = await fetchFeedEvents(feed, startDate, endDate, db, forceRefresh);
    for (const ev of feedEvents) {
      unified.push({
        id: `ical-${feed.id}-${ev.uid}`,
        title: ev.title,
        start_at: ev.start_at,
        end_at: ev.end_at,
        all_day: ev.all_day,
        member_id: feed.member_id,
        member_name: feed.name,
        color: feed.color || "#10b981",
        location: ev.location,
        notes: ev.notes,
        source: "ical",
        source_name: feed.name,
        read_only: true,
      });
    }
  }

  unified.sort((a, b) => a.start_at.localeCompare(b.start_at));
  return unified;
}

export function createLocalEvent(
  input: CreateEventInput,
  db: CasaHubDb = getDb()
) {
  const now = new Date().toISOString();
  return db
    .insert(calendarEvents)
    .values({
      title: input.title.trim(),
      start_at: input.start_at,
      end_at: input.end_at ?? null,
      all_day: input.all_day ? 1 : 0,
      member_id: input.member_id ?? null,
      location: input.location ?? null,
      notes: input.notes ?? null,
      created_at: now,
    })
    .returning()
    .get();
}

export function updateLocalEvent(
  id: number,
  input: Partial<CreateEventInput>,
  db: CasaHubDb = getDb()
) {
  const existing = db
    .select()
    .from(calendarEvents)
    .where(eq(calendarEvents.id, id))
    .get();
  if (!existing) return null;

  const updates: Partial<typeof calendarEvents.$inferInsert> = {};
  if (input.title !== undefined) updates.title = input.title.trim();
  if (input.start_at !== undefined) updates.start_at = input.start_at;
  if (input.end_at !== undefined) updates.end_at = input.end_at;
  if (input.all_day !== undefined) updates.all_day = input.all_day ? 1 : 0;
  if (input.member_id !== undefined) updates.member_id = input.member_id;
  if (input.location !== undefined) updates.location = input.location;
  if (input.notes !== undefined) updates.notes = input.notes;

  return db
    .update(calendarEvents)
    .set(updates)
    .where(eq(calendarEvents.id, id))
    .returning()
    .get();
}

export function deleteLocalEvent(id: number, db: CasaHubDb = getDb()): boolean {
  const existing = db
    .select()
    .from(calendarEvents)
    .where(eq(calendarEvents.id, id))
    .get();
  if (!existing) return false;
  db.delete(calendarEvents).where(eq(calendarEvents.id, id)).run();
  return true;
}

export function listIcalFeeds(db: CasaHubDb = getDb()): IcalFeed[] {
  return db.select().from(icalFeeds).all();
}

export function createIcalFeed(
  input: { name: string; url: string; color?: string; member_id?: number | null },
  db: CasaHubDb = getDb()
): IcalFeed {
  return db
    .insert(icalFeeds)
    .values({
      name: input.name.trim(),
      url: input.url.trim(),
      color: input.color || "#10b981",
      member_id: input.member_id ?? null,
      is_enabled: 1,
    })
    .returning()
    .get();
}

export function updateIcalFeed(
  id: number,
  input: {
    name?: string;
    url?: string;
    color?: string;
    member_id?: number | null;
    is_enabled?: number | boolean;
  },
  db: CasaHubDb = getDb()
): IcalFeed | null {
  const existing = db.select().from(icalFeeds).where(eq(icalFeeds.id, id)).get();
  if (!existing) return null;

  const updates: Partial<typeof icalFeeds.$inferInsert> = {};
  if (input.name !== undefined) updates.name = input.name.trim();
  if (input.url !== undefined) updates.url = input.url.trim();
  if (input.color !== undefined) updates.color = input.color;
  if (input.member_id !== undefined) updates.member_id = input.member_id;
  if (input.is_enabled !== undefined) updates.is_enabled = input.is_enabled ? 1 : 0;

  return db
    .update(icalFeeds)
    .set(updates)
    .where(eq(icalFeeds.id, id))
    .returning()
    .get();
}

export function deleteIcalFeed(id: number, db: CasaHubDb = getDb()): boolean {
  const existing = db.select().from(icalFeeds).where(eq(icalFeeds.id, id)).get();
  if (!existing) return false;
  db.delete(icalFeeds).where(eq(icalFeeds.id, id)).run();
  icalCache.delete(id);
  return true;
}
