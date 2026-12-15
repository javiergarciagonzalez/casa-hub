export interface CalendarEventSpan {
  start_at: string;
  end_at?: string | null;
  all_day?: boolean | number;
  source?: "local" | "ical" | "google";
}

export function addIsoDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getEventInclusiveDateRange(ev: CalendarEventSpan): {
  startDay: string;
  endDay: string;
} {
  const startDay = ev.start_at.slice(0, 10);
  if (!ev.end_at) {
    return { startDay, endDay: startDay };
  }

  const rawEndDay = ev.end_at.slice(0, 10);
  if (rawEndDay <= startDay) {
    return { startDay, endDay: startDay };
  }

  const isAllDay = Boolean(ev.all_day) || ev.start_at.length <= 10;

  let endDay = rawEndDay;
  if (isAllDay && ev.source === "ical") {
    // RFC 5545: DTEND for DATE values is exclusive.
    endDay = addIsoDays(rawEndDay, -1);
  } else if (!isAllDay && ev.end_at.length > 10 && ev.end_at.slice(11, 16) === "00:00") {
    // Events ending exactly at midnight do not span into the next day.
    endDay = addIsoDays(rawEndDay, -1);
  }

  if (endDay < startDay) {
    endDay = startDay;
  }

  return { startDay, endDay };
}

export function eventOverlapsDateRange(
  ev: CalendarEventSpan,
  rangeStart?: string,
  rangeEnd?: string
): boolean {
  const { startDay, endDay } = getEventInclusiveDateRange(ev);
  if (rangeStart && endDay < rangeStart) return false;
  if (rangeEnd && startDay > rangeEnd) return false;
  return true;
}

export function eventOccursOnDate(ev: CalendarEventSpan, isoDate: string): boolean {
  return eventOverlapsDateRange(ev, isoDate, isoDate);
}

export function formatEventDayTimeLabel(ev: CalendarEventSpan, isoDate: string): string {
  const isAllDay = Boolean(ev.all_day) || ev.start_at.length <= 10;
  if (isAllDay) return "Todo el día";

  const { startDay, endDay } = getEventInclusiveDateRange(ev);
  if (startDay < endDay) {
    if (isoDate === startDay) {
      return `Desde ${ev.start_at.slice(11, 16)}`;
    }
    if (isoDate === endDay && ev.end_at && ev.end_at.length > 10) {
      return `Hasta ${ev.end_at.slice(11, 16)}`;
    }
    return "Todo el día";
  }

  return ev.start_at.slice(11, 16);
}

export function formatEventRangeSummary(ev: CalendarEventSpan): string {
  const isAllDay = Boolean(ev.all_day) || ev.start_at.length <= 10;
  const { startDay, endDay } = getEventInclusiveDateRange(ev);

  if (isAllDay) {
    if (startDay === endDay) return `${startDay} · Todo el día`;
    return `${startDay} → ${endDay} · Todo el día`;
  }

  const startFormatted = ev.start_at.replace("T", " ").slice(0, 16);
  if (ev.end_at) {
    const endFormatted = ev.end_at.replace("T", " ").slice(0, 16);
    if (endFormatted !== startFormatted) {
      return `${startFormatted} → ${endFormatted}`;
    }
  }
  return startFormatted;
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toLocalIsoDateTimeMinute(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${toLocalIsoDate(date)}T${hh}:${mm}`;
}

export function pickNextUpcomingEvent<T extends CalendarEventSpan>(
  events: T[],
  now: Date = new Date()
): T | null {
  if (!events || events.length === 0) return null;

  const todayIso = toLocalIsoDate(now);
  const nowMinute = toLocalIsoDateTimeMinute(now);

  const upcoming = events.filter((ev) => {
    const isAllDay = Boolean(ev.all_day) || ev.start_at.length <= 10;
    if (isAllDay) {
      const { endDay } = getEventInclusiveDateRange(ev);
      return endDay >= todayIso;
    }
    const endRef =
      ev.end_at && ev.end_at.length > 10
        ? ev.end_at.slice(0, 16)
        : ev.start_at.slice(0, 16);
    return endRef >= nowMinute;
  });

  if (upcoming.length === 0) return null;

  return [...upcoming].sort((a, b) => a.start_at.localeCompare(b.start_at))[0];
}

export function formatNextEventWhenLabel(
  ev: CalendarEventSpan,
  now: Date = new Date()
): string {
  const todayIso = toLocalIsoDate(now);
  const tomorrowIso = addIsoDays(todayIso, 1);
  const { startDay, endDay } = getEventInclusiveDateRange(ev);

  const targetDay =
    startDay <= todayIso && todayIso <= endDay ? todayIso : startDay;

  let dayLabel: string;
  if (targetDay === todayIso) {
    dayLabel = "Hoy";
  } else if (targetDay === tomorrowIso) {
    dayLabel = "Mañana";
  } else {
    const [y, m, d] = targetDay.split("-").map(Number);
    if (y && m && d) {
      const dt = new Date(y, m - 1, d);
      const formatted = dt
        .toLocaleDateString("es-ES", {
          weekday: "short",
          day: "numeric",
          month: "short",
        })
        .replace(/\./g, "");
      dayLabel = formatted.charAt(0).toUpperCase() + formatted.slice(1);
    } else {
      dayLabel = targetDay;
    }
  }

  const timeLabel = formatEventDayTimeLabel(ev, targetDay);
  return `${dayLabel} · ${timeLabel}`;
}
