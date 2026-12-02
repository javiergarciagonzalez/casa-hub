# Task 11: Family Calendar + External iCal Feeds (`/calendar`, Skylight style)

## Objective
Implement the touch-friendly family calendar with Day, Week, and Month views, color-coded events by household member, and read-only synchronization of external `.ics` feeds (Google Calendar / Apple iCloud) cached on the server.

## Dependencies
- Tasks 02 and 03 completed.

## Files to create / modify
- `src/lib/ical-parser.ts`
- `src/lib/repos/calendar.ts`
- `src/app/api/calendar/events/route.ts`
- `src/app/api/calendar/events/[id]/route.ts`
- `src/app/api/calendar/ical-feeds/route.ts`
- `src/app/api/calendar/ical-feeds/[id]/route.ts`
- `src/app/calendar/page.tsx`
- `src/lib/__tests__/ical-parser.test.ts`

## Detailed Specification

### 1. `src/lib/ical-parser.ts` (No heavy external dependencies)
- Lightweight and robust `.ics` file parser (basic RFC 5545):
  - Unfolds continuation lines (`\r\n ` or `\n `).
  - Extracts `BEGIN:VEVENT` ... `END:VEVENT` blocks.
  - Parses `UID`, `SUMMARY`, `DTSTART` (supporting `YYYYMMDD`, `YYYYMMDDTHHMMSSZ`, `DTSTART;TZID=...:YYYYMMDDTHHMMSS`), `DTEND`, `LOCATION`, `DESCRIPTION`.
  - Filters events within a `[startDate, endDate]` range.
- Server-side in-memory cache (15 minutes per `feed.id`) to avoid hammering Google/Apple on every iPad reload.
- If a feed fails to download, stores `last_error` in `ical_feeds` and returns the remaining events without breaking the response.

### 2. Endpoints
- `GET /api/calendar/events?start=YYYY-MM-DD&end=YYYY-MM-DD&memberId=...`:
  - Combines local `calendar_events` + parsed events from `ical_feeds` with `is_enabled = 1`.
  - Marks each event with `source: "local" | "ical"` and `read_only: boolean`.
- `POST /api/calendar/events` and `PATCH / DELETE /api/calendar/events/[id]`: CRUD for local events.
- `GET / POST /api/calendar/ical-feeds` and `PATCH / DELETE /api/calendar/ical-feeds/[id]`: management of `.ics` subscriptions (validating `http://` or `https://` URLs).

### 3. UI in `src/app/calendar/page.tsx` (`"use client"`)
Inspired by **Skylight Calendar**:
- **Header:** view selector (`Week` by default on iPad | `Day` | `Month`), navigation `< Previous` / `Today` / `Next >`, quick filter by member chips (`All`, `Gon`, `Partner`, `Neo`), and **`+ New event`** button.
- **Week View:** 7 clean columns with event cards colored by assigned member (or iCal feed color).
- **Month View:** classic 7×5/6 grid with event chips per day and details when tapping a day.
- **Day View:** spacious chronological list ideal for reviewing today's schedule.
- **Create/edit local event modal:** title, start/end date, "All day" toggle, member selector, location, and notes. Events with `source === "ical"` open a read-only modal showing the source calendar name.

### 4. Tests (`src/lib/__tests__/ical-parser.test.ts`)
- Test `parseIcsEvents` with a sample `.ics` string that includes an all-day event (`VALUE=DATE`), a UTC timed event (`Z`), and folded lines.

## Acceptance Criteria
- [ ] Creating, editing, and deleting local events works and displays on `/` (`UpcomingEventsCard`).
- [ ] The `.ics` parser passes all unit tests and tolerates invalid feeds without breaking `/calendar`.
- [ ] Week, Day, and Month views are clear and touch-friendly on iPad.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
