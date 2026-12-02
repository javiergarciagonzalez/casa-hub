# Task 02: SQLite Database Schema + Drizzle + Initial Seed

## Objective
Define the complete Drizzle ORM schema (`src/db/schema.ts`), idempotent SQLite initialization in WAL mode with seed data (`src/db/index.ts`), and the base repositories (`settings` and `members`) along with their endpoints and unit tests.

## Dependencies
- Task 01 completed.

## Files to Create / Modify
- `src/db/schema.ts`
- `src/db/index.ts`
- `src/lib/repos/settings.ts`
- `src/lib/repos/members.ts`
- `src/app/api/health/route.ts` *(update to check SQLite connection)*
- `src/app/api/settings/route.ts`
- `src/app/api/members/route.ts`
- `src/app/api/members/[id]/route.ts`
- `src/db/__tests__/db.test.ts`

## Detailed Specification

### 1. `src/db/schema.ts`
Create **exactly** the 11 tables documented in `ARCHITECTURE.md` using `drizzle-orm/sqlite-core`:
1. `settings`
2. `members`
3. `shoppingItems` (`shopping_items`)
4. `recipes`
5. `mealPlans` (`meal_plans`)
6. `pantryItems` (`pantry_items`)
7. `calendarEvents` (`calendar_events`)
8. `icalFeeds` (`ical_feeds`)
9. `chores`
10. `choreLogs` (`chore_logs`)
11. `notes`

Export all inferred types (`typeof table.$inferSelect`, `typeof table.$inferInsert`).

### 2. `src/db/index.ts`
Replicate the singleton pattern from `moneyz`:
- `getDatabasePath()`: uses `process.env.DATABASE_PATH || "./data/casahub.db"`.
- `initDatabase(dbPath?: string)`:
  - Creates the parent directory if it does not exist (unless `dbPath === ":memory:"`).
  - Opens `new Database(dbPath)`.
  - Enables `journal_mode = WAL`, `busy_timeout = 5000`, `foreign_keys = ON`.
  - Executes `CREATE TABLE IF NOT EXISTS` for the 11 tables + unique index `CREATE UNIQUE INDEX IF NOT EXISTS idx_meal_plans_date_slot ON meal_plans(plan_date, meal_slot)`.
  - Executes `seedDefaultData(sqlite)` **idempotently** (only inserts if the tables are empty):
    - `settings`: `location_name = "Madrid"`, `location_lat = "40.4168"`, `location_lon = "-3.7038"`, `theme = "light"`, `auto_dark_start = "21:30"`, `auto_dark_end = "07:30"`, `ambient_idle_minutes = "10"`, `wifi_ssid = ""`, `wifi_password = ""`, `wifi_security = "WPA"`.
    - `members`: `Gon` (`👨`, `#3b82f6`, `is_pet=0`), `Pareja` (`👩`, `#10b981`, `is_pet=0`), `Neo` (`🐶`, `#f59e0b`, `is_pet=1`).
    - `shopping_items`: 5 staples (`Leche`, `Huevos`, `Pan`, `Tomates`, `Comida Neo`) with `is_staple = 1` and `is_checked = 1` (so they appear as quick-add chips without cluttering the pending list).
    - `recipes`: 2 sample recipes in Spanish (`Tortilla de patatas` and `Salmón al horno con verduras`) with ingredients and steps including `timerMinutes`.
    - `chores`: 4 sample chores (`Comida mañana Neo`, `Comida noche Neo`, `Paseo Neo`, `Poner lavavajillas`) with their categories (`pet`, `evening`).
    - `notes`: 1 pinned welcome note (`is_pinned = 1`).
- Export `getDb()` and `getSqlite()` using a singleton on `globalThis`.

### 3. Repositories and Base Endpoints
- `src/lib/repos/settings.ts`: `getAllSettings()`, `getSetting(key)`, `upsertSettings(record)`.
- `src/lib/repos/members.ts`: `listMembers()`, `createMember(...)`, `updateMember(id, ...)`, `deleteMember(id)`.
- `GET /api/settings` and `PATCH /api/settings` (validates a flat key/value object).
- `GET / POST /api/members` and `PATCH / DELETE /api/members/[id]`.
- Update `GET /api/health` to run `SELECT 1` on SQLite and return `{ status: "ok", db: "connected", timestamp }`.

### 4. Tests (`src/db/__tests__/db.test.ts`)
- Initialize `initDatabase(":memory:")`.
- Verify that all 11 tables exist.
- Verify that the seed creates the 3 default members and is idempotent (calling it twice does not duplicate rows).

## Acceptance Criteria
- [ ] All tables from `ARCHITECTURE.md` are defined in `schema.ts` and `index.ts`.
- [ ] `GET /api/health` verifies a real SQLite connection.
- [ ] `npm run build` and `npm test` pass without errors.

## Verification
```bash
npm run build && npm test
```
