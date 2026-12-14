import { addIsoDays } from "./calendar-utils";
import { getValidAccessToken } from "./google-tasks";

export interface GoogleCalendarEventInput {
  title: string;
  start_at: string;
  end_at?: string | null;
  all_day?: boolean | number;
  location?: string | null;
  notes?: string | null;
}

export interface GoogleCalendarSyncResult {
  ok: boolean;
  skipped?: boolean;
  googleEventId?: string;
  iCalUID?: string;
  error?: string;
}

export interface GoogleCalendarEventDTO {
  id: string;
  calendarId: string;
  title: string;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  location: string | null;
  notes: string | null;
  iCalUID?: string;
}

const DEFAULT_TIMEZONE = "Europe/Madrid";

export function extractGoogleCalendarIdFromIcalUrl(url: string): string | null {
  const match = url.match(
    /^https?:\/\/calendar\.google\.com\/calendar\/ical\/([^/]+)\//i
  );
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function parseGoogleDateTimeToLocal(rawDateTime: string): string {
  const dt = new Date(rawDateTime);
  if (Number.isNaN(dt.getTime())) {
    return rawDateTime.slice(0, 19);
  }
  const formatted = new Intl.DateTimeFormat("sv-SE", {
    timeZone: DEFAULT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(dt);
  // sv-SE outputs "YYYY-MM-DD HH:mm:ss" (or "24:00:00" on rare midnight edge cases)
  return formatted.replace(" ", "T").replace("T24:", "T00:");
}

export async function listGoogleCalendarEvents(
  startDate: string,
  endDate: string,
  calendarId = "primary"
): Promise<GoogleCalendarEventDTO[]> {
  const token = await getValidAccessToken();
  if (!token) return [];

  try {
    const timeMin = `${addIsoDays(startDate, -1)}T00:00:00Z`;
    const timeMax = `${addIsoDays(endDate, 1)}T23:59:59Z`;

    const params = new URLSearchParams({
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
      timeMin,
      timeMax,
    });

    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events?${params.toString()}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );

    if (!res.ok) return [];

    const data = (await res.json()) as {
      items?: Array<{
        id?: string;
        status?: string;
        summary?: string;
        description?: string;
        location?: string;
        iCalUID?: string;
        start?: { date?: string; dateTime?: string };
        end?: { date?: string; dateTime?: string };
      }>;
    };

    const out: GoogleCalendarEventDTO[] = [];
    for (const item of data.items ?? []) {
      if (!item.id || item.status === "cancelled") continue;

      const allDay = Boolean(item.start?.date && !item.start?.dateTime);
      let start_at = "";
      let end_at: string | null = null;

      if (allDay && item.start?.date) {
        start_at = item.start.date;
        if (item.end?.date) {
          const inclusiveEnd = addIsoDays(item.end.date, -1);
          end_at = inclusiveEnd > start_at ? inclusiveEnd : null;
        }
      } else if (item.start?.dateTime) {
        start_at = parseGoogleDateTimeToLocal(item.start.dateTime);
        if (item.end?.dateTime) {
          end_at = parseGoogleDateTimeToLocal(item.end.dateTime);
        }
      } else {
        continue;
      }

      out.push({
        id: item.id,
        calendarId,
        title: item.summary?.trim() || "(Sin título)",
        start_at,
        end_at,
        all_day: allDay,
        location: item.location?.trim() || null,
        notes: item.description?.trim() || null,
        iCalUID: item.iCalUID,
      });
    }

    return out;
  } catch {
    return [];
  }
}

function ensureIsoDateTime(raw: string): string {
  // Expected formats: YYYY-MM-DDTHH:mm or YYYY-MM-DDTHH:mm:ss
  if (raw.length === 16) return `${raw}:00`;
  return raw;
}

function addOneHourLocal(rawDateTime: string): string {
  const normalized = ensureIsoDateTime(rawDateTime);
  const [datePart, timePart = "10:00:00"] = normalized.split("T");
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm, ss = 0] = timePart.split(":").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, hh + 1, mm, ss));
  const yy = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  const h = String(dt.getUTCHours()).padStart(2, "0");
  const min = String(dt.getUTCMinutes()).padStart(2, "0");
  const sec = String(dt.getUTCSeconds()).padStart(2, "0");
  return `${yy}-${mo}-${dd}T${h}:${min}:${sec}`;
}

export function buildGoogleEventPayload(input: GoogleCalendarEventInput) {
  const isAllDay = Boolean(input.all_day) || input.start_at.length <= 10;

  const startDay = input.start_at.slice(0, 10);
  const rawEndDay = input.end_at ? input.end_at.slice(0, 10) : startDay;
  const inclusiveEndDay = rawEndDay >= startDay ? rawEndDay : startDay;

  const payload: Record<string, unknown> = {
    summary: input.title.trim(),
  };
  if (input.location?.trim()) payload.location = input.location.trim();
  if (input.notes?.trim()) payload.description = input.notes.trim();

  if (isAllDay) {
    payload.start = { date: startDay };
    // Google Calendar API requires exclusive end.date for all-day events
    payload.end = { date: addIsoDays(inclusiveEndDay, 1) };
  } else {
    const startDt = ensureIsoDateTime(input.start_at);
    const endDt =
      input.end_at && input.end_at.length > 10 && input.end_at > input.start_at
        ? ensureIsoDateTime(input.end_at)
        : addOneHourLocal(startDt);

    payload.start = { dateTime: startDt, timeZone: DEFAULT_TIMEZONE };
    payload.end = { dateTime: endDt, timeZone: DEFAULT_TIMEZONE };
  }

  return payload;
}

export async function createGoogleCalendarEvent(
  input: GoogleCalendarEventInput,
  calendarId = "primary"
): Promise<GoogleCalendarSyncResult> {
  const token = await getValidAccessToken();
  if (!token) {
    return { ok: false, skipped: true };
  }

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(buildGoogleEventPayload(input)),
      }
    );

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return {
        ok: false,
        error: errBody.error?.message || `Google Calendar HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as { id?: string; iCalUID?: string };
    return {
      ok: true,
      googleEventId: data.id,
      iCalUID: data.iCalUID,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error de red con Google Calendar",
    };
  }
}

export async function updateGoogleCalendarEvent(
  googleEventId: string,
  input: GoogleCalendarEventInput,
  calendarId = "primary"
): Promise<GoogleCalendarSyncResult> {
  const token = await getValidAccessToken();
  if (!token || !googleEventId) {
    return { ok: false, skipped: true };
  }

  try {
    const payload = buildGoogleEventPayload(input);
    // Explicitly clear location/description when removed during edit
    if (payload.location === undefined) payload.location = "";
    if (payload.description === undefined) payload.description = "";

    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events/${encodeURIComponent(googleEventId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return {
        ok: false,
        error: errBody.error?.message || `Google Calendar HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as { id?: string; iCalUID?: string };
    return {
      ok: true,
      googleEventId: data.id ?? googleEventId,
      iCalUID: data.iCalUID,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error de red con Google Calendar",
    };
  }
}

export async function deleteGoogleCalendarEvent(
  googleEventId: string,
  calendarId = "primary"
): Promise<boolean> {
  const token = await getValidAccessToken();
  if (!token || !googleEventId) return false;

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events/${encodeURIComponent(googleEventId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    return res.ok || res.status === 404 || res.status === 410;
  } catch {
    return false;
  }
}
