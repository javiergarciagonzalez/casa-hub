import { asc, eq } from "drizzle-orm";
import { getDb, type CasaHubDb } from "@/db";
import {
  calendarEvents,
  hiddenIcalEvents,
  icalFeeds,
  members,
  settings,
  type IcalFeed,
} from "@/db/schema";
import { parseIcsEvents, type ParsedIcsEvent } from "@/lib/ical-parser";
import { eventOverlapsDateRange } from "@/lib/calendar-utils";
import {
  extractGoogleCalendarIdFromIcalUrl,
  listGoogleCalendarEvents,
} from "@/lib/google-calendar";

export interface UnifiedCalendarEvent {
  id: string;
  numeric_id?: number;
  google_event_id?: string;
  google_calendar_id?: string;
  feed_id?: number;
  external_uid?: string;
  title: string;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  member_id: number | null;
  member_name: string | null;
  color: string;
  location: string | null;
  notes: string | null;
  source: "local" | "ical" | "google";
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
  google_event_id?: string | null;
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
    return cached.events.filter((ev) =>
      eventOverlapsDateRange({ ...ev, source: "ical" }, startDate, endDate)
    );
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

    return parsedAll.filter((ev) =>
      eventOverlapsDateRange({ ...ev, source: "ical" }, startDate, endDate)
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error de descarga";
    db.update(icalFeeds)
      .set({ last_error: msg })
      .where(eq(icalFeeds.id, feed.id))
      .run();
    if (cached) {
      return cached.events.filter((ev) =>
        eventOverlapsDateRange({ ...ev, source: "ical" }, startDate, endDate)
      );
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
      google_event_id: calendarEvents.google_event_id,
      member_name: members.name,
      member_color: members.color,
    })
    .from(calendarEvents)
    .leftJoin(members, eq(calendarEvents.member_id, members.id))
    .orderBy(asc(calendarEvents.start_at))
    .all();

  const unified: UnifiedCalendarEvent[] = localRows
    .filter((row) => {
      if (
        !eventOverlapsDateRange(
          {
            start_at: row.start_at,
            end_at: row.end_at,
            all_day: row.all_day,
            source: "local",
          },
          startDate,
          endDate
        )
      ) {
        return false;
      }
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

  const syncedGoogleIds = new Set(
    localRows
      .map((r) => r.google_event_id)
      .filter((id): id is string => Boolean(id))
  );

  // External iCal feeds (loaded early so Google Calendar feeds can use OAuth API directly)
  const enabledFeeds = db
    .select()
    .from(icalFeeds)
    .where(eq(icalFeeds.is_enabled, 1))
    .all();

  const googleTargets: Array<{
    calendarId: string;
    sourceName: string;
    color: string;
    memberId: number | null;
  }> = [];

  const showPrimarySetting = db
    .select()
    .from(settings)
    .where(eq(settings.key, "google_show_primary_calendar"))
    .get();
  const showPrimaryCalendar = showPrimarySetting?.value === "true";

  if (!memberId && showPrimaryCalendar) {
    googleTargets.push({
      calendarId: "primary",
      sourceName: "Google Calendar",
      color: "#0284c7",
      memberId: null,
    });
  }

  for (const feed of enabledFeeds) {
    if (memberId && feed.member_id !== memberId) continue;
    const calId = extractGoogleCalendarIdFromIcalUrl(feed.url);
    if (calId && !googleTargets.some((t) => t.calendarId === calId)) {
      googleTargets.push({
        calendarId: calId,
        sourceName: feed.name,
        color: feed.color || "#0284c7",
        memberId: feed.member_id,
      });
    }
  }

  const googleResults = await Promise.all(
    googleTargets.map(async (target) => ({
      target,
      events: await listGoogleCalendarEvents(startDate, endDate, target.calendarId),
    }))
  );

  for (const { target, events: googleEvents } of googleResults) {
    for (const gev of googleEvents) {
      if (gev.iCalUID) syncedGoogleIds.add(gev.iCalUID);
      if (syncedGoogleIds.has(gev.id)) continue;
      syncedGoogleIds.add(gev.id);

      if (
        !eventOverlapsDateRange(
          {
            start_at: gev.start_at,
            end_at: gev.end_at,
            all_day: gev.all_day,
            source: "google",
          },
          startDate,
          endDate
        )
      ) {
        continue;
      }

      unified.push({
        id: `google-${target.calendarId}-${gev.id}`,
        google_event_id: gev.id,
        google_calendar_id: target.calendarId,
        title: gev.title,
        start_at: gev.start_at,
        end_at: gev.end_at,
        all_day: gev.all_day,
        member_id: target.memberId,
        member_name: target.memberId ? target.sourceName : null,
        color: target.color,
        location: gev.location,
        notes: gev.notes,
        source: "google",
        source_name: target.sourceName,
        read_only: false,
      });
    }
  }

  const hiddenRows = db
    .select({
      feed_id: hiddenIcalEvents.feed_id,
      uid: hiddenIcalEvents.uid,
    })
    .from(hiddenIcalEvents)
    .all();
  const hiddenKeys = new Set(hiddenRows.map((r) => `${r.feed_id}::${r.uid}`));

  for (const feed of enabledFeeds) {
    if (memberId && feed.member_id !== memberId) continue;
    const feedEvents = await fetchFeedEvents(feed, startDate, endDate, db, forceRefresh);
    for (const ev of feedEvents) {
      if (hiddenKeys.has(`${feed.id}::${ev.uid}`)) continue;
      const isAlreadyLocal =
        syncedGoogleIds.has(ev.uid) ||
        Array.from(syncedGoogleIds).some((gid) => ev.uid.startsWith(`${gid}@`));
      if (isAlreadyLocal) continue;

      unified.push({
        id: `ical-${feed.id}-${ev.uid}`,
        feed_id: feed.id,
        external_uid: ev.uid,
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
      google_event_id: input.google_event_id ?? null,
      created_at: now,
    })
    .returning()
    .get();
}

export function getLocalEventById(id: number, db: CasaHubDb = getDb()) {
  return db
    .select()
    .from(calendarEvents)
    .where(eq(calendarEvents.id, id))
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
  if (input.google_event_id !== undefined) updates.google_event_id = input.google_event_id;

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

export function getIcalFeedById(
  id: number,
  db: CasaHubDb = getDb()
): IcalFeed | undefined {
  return db.select().from(icalFeeds).where(eq(icalFeeds.id, id)).get();
}

export function hideIcalEvent(
  feedId: number,
  uid: string,
  db: CasaHubDb = getDb()
): void {
  db.insert(hiddenIcalEvents)
    .values({
      feed_id: feedId,
      uid,
      hidden_at: new Date().toISOString(),
    })
    .onConflictDoNothing()
    .run();
  icalCache.delete(feedId);
}

/**
 * Resolves the target Google Calendar ID for creating/syncing local events.
 * Respects `google_default_calendar_id` if configured; otherwise falls back to
 * `"primary"` if personal calendar is enabled, or the first enabled Google iCal feed.
 */
export function resolveDefaultGoogleCalendarId(
  db: CasaHubDb = getDb()
): string {
  const configured = db
    .select()
    .from(settings)
    .where(eq(settings.key, "google_default_calendar_id"))
    .get();
  if (configured?.value?.trim()) {
    return configured.value.trim();
  }

  const showPrimary = db
    .select()
    .from(settings)
    .where(eq(settings.key, "google_show_primary_calendar"))
    .get();
  if (showPrimary?.value === "true") {
    return "primary";
  }

  const enabledFeeds = db
    .select()
    .from(icalFeeds)
    .where(eq(icalFeeds.is_enabled, 1))
    .all();
  for (const feed of enabledFeeds) {
    const calId = extractGoogleCalendarIdFromIcalUrl(feed.url);
    if (calId) return calId;
  }

  return "primary";
}
