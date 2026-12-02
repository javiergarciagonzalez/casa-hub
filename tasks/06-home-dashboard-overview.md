# Task 06: Main "At a Glance" Dashboard (`/`)

## Objective
Build the aggregated `GET /api/dashboard` endpoint and the main screen (`/`) in a **DAKboard + Skylight**-style Bento Grid layout, showing at a glance everything important for the day in the kitchen on the iPad.

## Dependencies
- Tasks 02, 03, 04, and 05 completed.

## Files to Create / Modify
- `src/app/api/dashboard/route.ts`
- `src/app/page.tsx`
- `src/components/dashboard/TodayMealsCard.tsx`
- `src/components/dashboard/UpcomingEventsCard.tsx`
- `src/components/dashboard/TodayChoresCard.tsx`
- `src/components/dashboard/ShoppingSummaryCard.tsx`
- `src/components/dashboard/PinnedNotesCard.tsx`
- `src/components/dashboard/ExpiryAlertBanner.tsx`

## Detailed Specification

### 1. `GET /api/dashboard`
Queries SQLite in a single fast request and returns:
```ts
{
  today: string, // YYYY-MM-DD
  todayMeals: Array<{ id, meal_slot, title, recipe_id, servings }>,
  upcomingEvents: Array<{ id, title, start_at, all_day, member_name, member_color }>, // next 2 days (local)
  todayChores: Array<{ id, title, category, icon, completed_today: boolean, assigned_member_name, assigned_member_color }>,
  shopping: { pendingCount: number, previewItems: Array<{ id, name, quantity, aisle }> },
  expiringSoon: Array<{ id, name, location, expiry_date, days_left: number }>, // <= 3 days
  pinnedNotes: Array<{ id, title, content, color }>
}
```
> **Note:** `completed_today` is computed by checking whether `last_completed_at` starts with `today` (`YYYY-MM-DD`).

### 2. Bento Grid Layout in `src/app/page.tsx` (`"use client"`)
Designed to fill a landscape iPad screen (`grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-5`) without feeling crowded:
- **Top conditional banner (`col-span-full`):** `ExpiryAlertBanner` — only appears if `expiringSoon.length > 0` (e.g., `"⚠️ 2 productos caducan pronto: Leche (mañana), Pechuga (hoy)"`, link to `/pantry`).
- **Row 1:**
  - `xl:col-span-7`: `WeatherClockCard` (Large clock + Weather + 5-day forecast).
  - `xl:col-span-5`: `TodayMealsCard` (Today's Breakfast / Lunch / Dinner; if a slot is empty, quick button to go to `/meals`; if it has a recipe, direct button to open `/recipes?cook=<id>`).
- **Row 2:**
  - `xl:col-span-4`: `TodayChoresCard` (Daily chores/routines + highlighted **Neo 🐶** block if there are `category === 'pet'` chores, with **1-tap check** calling `POST /api/chores/[id]/toggle` — if Task 12 does not exist yet, the component handles it gracefully or Task 06 already includes the basic toggle or a link; **better:** have `TodayChoresCard` call `/api/chores/[id]/toggle` when available and refresh `/api/dashboard`).
  - `xl:col-span-4`: `UpcomingEventsCard` (Today and tomorrow's events with member color dot + link to `/calendar`).
  - `xl:col-span-4`: `ShoppingSummaryCard` (Pending count + top 5 items + link to `/shopping`) and below it `PinnedNotesCard` (Post-it style pinned notes + link to `/notes`).
- **Soft auto-refresh:** refresh `/api/dashboard` every 2 minutes and when window focus returns (`visibilitychange`).

## Acceptance Criteria
- [ ] `/` renders cleanly with the seed data right after starting the app.
- [ ] All links to sub-pages (`/meals`, `/shopping`, `/calendar`, `/chores`, `/pantry`, `/notes`) work.
- [ ] In Dark Mode, all cards maintain high contrast and the Deep Navy aesthetic.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
