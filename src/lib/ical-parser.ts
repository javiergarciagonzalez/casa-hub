import { eventOverlapsDateRange } from "./calendar-utils";

export interface ParsedIcsEvent {
  uid: string;
  title: string;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  location: string | null;
  notes: string | null;
}

function unfoldIcsLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const unfolded = normalized.replace(/\n[ \t]/g, "");
  return unfolded.split("\n");
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

function parseIcsDate(rawVal: string): { iso: string; allDay: boolean } | null {
  const val = rawVal.trim();
  // YYYYMMDD
  const dateOnly = val.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    return {
      iso: `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`,
      allDay: true,
    };
  }

  // YYYYMMDDTHHMMSS(Z)?
  const dateTime = val.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/i
  );
  if (dateTime) {
    const [, y, m, d, hh, mm, ss, z] = dateTime;
    if (z) {
      const dt = new Date(Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss));
      const ly = dt.getFullYear();
      const lm = String(dt.getMonth() + 1).padStart(2, "0");
      const ld = String(dt.getDate()).padStart(2, "0");
      const lh = String(dt.getHours()).padStart(2, "0");
      const lmin = String(dt.getMinutes()).padStart(2, "0");
      const ls = String(dt.getSeconds()).padStart(2, "0");
      return {
        iso: `${ly}-${lm}-${ld}T${lh}:${lmin}:${ls}`,
        allDay: false,
      };
    }
    return {
      iso: `${y}-${m}-${d}T${hh}:${mm}:${ss}`,
      allDay: false,
    };
  }

  return null;
}

export function parseIcsEvents(
  icsContent: string,
  startDate?: string,
  endDate?: string
): ParsedIcsEvent[] {
  const lines = unfoldIcsLines(icsContent);
  const events: ParsedIcsEvent[] = [];

  let inEvent = false;
  let current: Partial<ParsedIcsEvent> & { dtstartRaw?: string; dtendRaw?: string } =
    {};

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "BEGIN:VEVENT") {
      inEvent = true;
      current = {};
      continue;
    }

    if (trimmed === "END:VEVENT") {
      if (inEvent && current.dtstartRaw) {
        const startParsed = parseIcsDate(current.dtstartRaw);
        if (startParsed) {
          const endParsed = current.dtendRaw
            ? parseIcsDate(current.dtendRaw)
            : null;
          const parsedEvent: ParsedIcsEvent = {
            uid:
              current.uid ||
              `${startParsed.iso}-${current.title || "evento"}`,
            title: current.title || "Evento sin título",
            start_at: startParsed.iso,
            end_at: endParsed ? endParsed.iso : null,
            all_day: startParsed.allDay,
            location: current.location || null,
            notes: current.notes || null,
          };

          const inRange = eventOverlapsDateRange(
            { ...parsedEvent, source: "ical" },
            startDate,
            endDate
          );

          if (inRange) {
            events.push(parsedEvent);
          }
        }
      }
      inEvent = false;
      current = {};
      continue;
    }

    if (!inEvent) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const keyPart = line.slice(0, colonIdx).toUpperCase();
    const valPart = line.slice(colonIdx + 1);
    const baseKey = keyPart.split(";")[0];

    switch (baseKey) {
      case "UID":
        current.uid = valPart.trim();
        break;
      case "SUMMARY":
        current.title = unescapeIcsText(valPart);
        break;
      case "DTSTART":
        current.dtstartRaw = valPart.trim();
        break;
      case "DTEND":
        current.dtendRaw = valPart.trim();
        break;
      case "LOCATION":
        current.location = unescapeIcsText(valPart);
        break;
      case "DESCRIPTION":
        current.notes = unescapeIcsText(valPart);
        break;
      default:
        break;
    }
  }

  return events;
}
