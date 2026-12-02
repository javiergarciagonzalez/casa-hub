# TASKS_INDEX.md — Master Task Plan (`casa-hub`)

Ordered list of **16 atomic tasks** designed to be executed sequentially by lightweight models. Each task has its full specification in `tasks/XX-*.md`.

> **Rule:** Do not mark `[x]` until `npm run build` and `npm test` exit with code `0` and all acceptance criteria for the task are verified.

---

## Phase 1: Foundation, Stack & iPad Layout

- [x] **Task 01** — [`tasks/01-project-scaffold.md`](./tasks/01-project-scaffold.md)
  - Scaffold Next.js 15 + React 19 + TS + Tailwind 3.4 + Drizzle + `better-sqlite3` + Vitest + `globals.css` (Light/Dark) + `/api/health` + PWA manifest.
  - *Dependencies:* None | *Complexity:* Low
- [x] **Task 02** — [`tasks/02-database-schema-and-seed.md`](./tasks/02-database-schema-and-seed.md)
  - Full schema in `src/db/schema.ts`, idempotent WAL initialization + seed data in `src/db/index.ts`, base repositories (`settings`, `members`), and unit tests.
  - *Dependencies:* Task 01 | *Complexity:* Medium
- [x] **Task 03** — [`tasks/03-ipad-shell-and-navigation.md`](./tasks/03-ipad-shell-and-navigation.md)
  - `AppContext` (theme, auto dark mode, active member, ambient mode), `AppShell` (iPad side rail + mobile bottom bar + header), and placeholder pages.
  - *Dependencies:* Task 01, 02 | *Complexity:* Low-Medium

## Phase 2: Main Dashboard Widgets (DAKboard + Skylight)

- [x] **Task 04** — [`tasks/04-weather-and-clock-widget.md`](./tasks/04-weather-and-clock-widget.md)
  - Keyless Open-Meteo client with server cache (`/api/weather`) + `WeatherClockCard` component (large live clock, Spanish date, current weather, and 5-day forecast).
  - *Dependencies:* Task 02, 03 | *Complexity:* Low-Medium
- [x] **Task 05** — [`tasks/05-kitchen-timers-engine.md`](./tasks/05-kitchen-timers-engine.md)
  - Global kitchen timer engine (`TimerContext` with `localStorage` persistence, Web Audio API alarm sound, Screen Wake Lock) + bar/drawer accessible from any screen.
  - *Dependencies:* Task 03 | *Complexity:* Medium
- [x] **Task 06** — [`tasks/06-home-dashboard-overview.md`](./tasks/06-home-dashboard-overview.md)
  - Aggregated `GET /api/dashboard` endpoint and main Bento Grid (`/`) with clock/weather, today's menu, 48h agenda, today's chores, shopping summary, expiry alerts, and pinned notes.
  - *Dependencies:* Task 02, 03, 04, 05 | *Complexity:* Medium

## Phase 3: Smart Kitchen (Mealie + Bring! + Grocy Lite)

- [x] **Task 07** — [`tasks/07-shopping-list-module.md`](./tasks/07-shopping-list-module.md)
  - Shopping list (`/shopping`) grouped by aisles, one-tap frequent-item chips, quick check-off, clear bought items, full API, and tests.
  - *Dependencies:* Task 02, 03 | *Complexity:* Low-Medium
- [x] **Task 08** — [`tasks/08-recipes-and-cooking-mode.md`](./tasks/08-recipes-and-cooking-mode.md)
  - Recipe book (`/recipes`), URL recipe importer (`JSON-LD` at `/api/recipes/import`), serving scaler, and full-screen **Cooking Mode** with Wake Lock and integrated timers.
  - *Dependencies:* Task 02, 03, 05 | *Complexity:* Medium-High
- [x] **Task 09** — [`tasks/09-weekly-meal-planner.md`](./tasks/09-weekly-meal-planner.md)
  - Weekly planner (`/meals`) Monday–Sunday (Breakfast/Lunch/Dinner), recipe or free-text assignment, copy previous week, and **"Send ingredients to shopping list"** button.
  - *Dependencies:* Task 07, 08 | *Complexity:* Medium
- [x] **Task 10** — [`tasks/10-pantry-and-expiry-tracker.md`](./tasks/10-pantry-and-expiry-tracker.md)
  - Pantry, Fridge, and Freezer (`/pantry`) with upcoming expiry badges, quick `+/-` adjustment, and one-tap send to shopping list.
  - *Dependencies:* Task 07 | *Complexity:* Low-Medium

## Phase 4: Home & Family Organization (Skylight + Hearth)

- [x] **Task 11** — [`tasks/11-family-calendar-and-ical.md`](./tasks/11-family-calendar-and-ical.md)
  - Family calendar (`/calendar`) with Day/Week/Month views, per-member events, and external `.ics` feed sync (Google/Apple iCloud) cached on the server.
  - *Dependencies:* Task 02, 03 | *Complexity:* Medium-High
- [x] **Task 12** — [`tasks/12-chores-and-routines.md`](./tasks/12-chores-and-routines.md)
  - Chores & routines (`/chores`) Hearth Display style (Morning/Night/Weekly/Pet Neo 🐶), streaks, history, and one-tap completion.
  - *Dependencies:* Task 02, 03 | *Complexity:* Low-Medium
- [x] **Task 13** — [`tasks/13-noticeboard-and-home-info.md`](./tasks/13-noticeboard-and-home-info.md)
  - Sticky noticeboard (`/notes`) with pin-to-home + "Useful Home Info" panel (Wi-Fi with pure-SVG QR code, emergency/vet phone numbers, trash schedule).
  - *Dependencies:* Task 02, 03 | *Complexity:* Low-Medium

## Phase 5: iPad Polish, Settings & NAS Deployment

- [x] **Task 14** — [`tasks/14-ambient-screensaver-and-settings.md`](./tasks/14-ambient-screensaver-and-settings.md)
  - Settings page (`/settings`: members, weather location, iCal feeds, auto dark mode schedule, optional PIN) + inactivity **Ambient/Screensaver Mode**.
  - *Dependencies:* Task 03, 04, 11 | *Complexity:* Medium
- [x] **Task 15** — [`tasks/15-ipad-pwa-offline-and-polish.md`](./tasks/15-ipad-pwa-offline-and-polish.md)
  - PWA icons, responsive iPad landscape/portrait polish, empty/loading/error state handling, and Vitest integration test suite.
  - *Dependencies:* Tasks 01–14 | *Complexity:* Low-Medium
- [x] **Task 16** — [`tasks/16-docker-and-nas-deployment.md`](./tasks/16-docker-and-nas-deployment.md)
  - Multi-stage standalone `Dockerfile` (`moneyz` pattern), `docker-compose.yml` (port `3070`, volume `/GonData/casa-hub/db`), `.env.example`, Docker build verification, and iPad installation guide.
  - *Dependencies:* Task 15 | *Complexity:* Low
