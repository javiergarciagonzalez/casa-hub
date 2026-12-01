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

const DEFAULT_TIMEZONE = "Europe/Madrid";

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
  input: GoogleCalendarEventInput
): Promise<GoogleCalendarSyncResult> {
  const token = await getValidAccessToken();
  if (!token) {
    return { ok: false, skipped: true };
  }

  try {
    const res = await fetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events",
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
  input: GoogleCalendarEventInput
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
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
        googleEventId
      )}`,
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
  googleEventId: string
): Promise<boolean> {
  const token = await getValidAccessToken();
  if (!token || !googleEventId) return false;

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
        googleEventId
      )}`,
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
