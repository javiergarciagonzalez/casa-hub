# ARCHITECTURE.md — Architecture, DB Schema & API Contracts (`casa-hub`)

This document is the **single source of truth** for the folder structure, SQLite/Drizzle schema, and REST endpoints of CasaHub.

---

## 1. Directory Structure

```text
/home/gon/casa-hub/
├── Dockerfile
├── docker-compose.yml
├── .env.example
├── next.config.ts
├── tailwind.config.ts
├── postcss.config.mjs
├── tsconfig.json
├── vitest.config.ts
├── package.json
├── public/
│   ├── manifest.json
│   └── icons/ (icon-192.png, icon-512.png, apple-touch-icon.png)
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── page.tsx                    # Main "At-a-glance" dashboard
│   │   ├── shopping/page.tsx           # Shopping list grouped by aisles
│   │   ├── recipes/page.tsx            # Recipe book + URL importer + Cooking Mode
│   │   ├── meals/page.tsx              # Weekly meal planner
│   │   ├── pantry/page.tsx             # Pantry, fridge, freezer & expiry dates
│   │   ├── calendar/page.tsx           # Family calendar + iCal feeds
│   │   ├── chores/page.tsx             # Chores, routines & pet care (Neo)
│   │   ├── notes/page.tsx              # Noticeboard + Useful home info
│   │   ├── settings/page.tsx           # Settings, members, location, iCal, PIN
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── dashboard/route.ts
│   │       ├── weather/route.ts
│   │       ├── settings/route.ts
│   │       ├── members/route.ts
│   │       ├── members/[id]/route.ts
│   │       ├── shopping/route.ts
│   │       ├── shopping/[id]/route.ts
│   │       ├── shopping/clear-checked/route.ts
│   │       ├── recipes/route.ts
│   │       ├── recipes/[id]/route.ts
│   │       ├── recipes/import/route.ts
│   │       ├── meals/route.ts
│   │       ├── meals/[id]/route.ts
│   │       ├── meals/to-shopping/route.ts
│   │       ├── pantry/route.ts
│   │       ├── pantry/[id]/route.ts
│   │       ├── calendar/events/route.ts
│   │       ├── calendar/events/[id]/route.ts
│   │       ├── calendar/ical-feeds/route.ts
│   │       ├── calendar/ical-feeds/[id]/route.ts
│   │       ├── chores/route.ts
│   │       ├── chores/[id]/route.ts
│   │       ├── chores/[id]/toggle/route.ts
│   │       ├── notes/route.ts
│   │       └── notes/[id]/route.ts
│   ├── context/
│   │   ├── AppContext.tsx              # Theme, auto night mode, member filter, ambient mode
│   │   └── TimerContext.tsx            # Global kitchen timers + Web Audio + WakeLock
│   ├── components/
│   │   ├── AppShell.tsx                # iPad landscape side rail + portrait bottom bar + header
│   │   ├── ActiveTimersBar.tsx         # Global timers bar/drawer
│   │   ├── AmbientScreensaver.tsx      # Ambient/night clock mode for iPad
│   │   ├── WeatherClockCard.tsx        # Large clock widget + Open-Meteo weather
│   │   ├── CookingModeModal.tsx        # Full-screen step-by-step view
│   │   ├── WifiQrCard.tsx              # Wi-Fi card with pure-SVG QR (no external API)
│   │   └── ui/                         # Reusable primitives (Modal, EmptyState, Badge)
│   ├── db/
│   │   ├── index.ts                    # SQLite WAL singleton + CREATE TABLE IF NOT EXISTS + seed
│   │   ├── schema.ts                   # Drizzle ORM tables
│   │   └── __tests__/db.test.ts
│   └── lib/
│       ├── weather.ts                  # Open-Meteo client + in-memory cache (15 min)
│       ├── ical-parser.ts              # Lightweight VEVENT (.ics) parser without heavy deps
│       ├── recipe-importer.ts          # JSON-LD schema.org/Recipe extractor from HTML
│       ├── formatters.ts               # Spanish date formatters, expiry days, durations
│       └── repos/
│           ├── members.ts
│           ├── settings.ts
│           ├── shopping.ts
│           ├── recipes.ts
│           ├── meals.ts
│           ├── pantry.ts
│           ├── calendar.ts
│           ├── chores.ts
│           └── notes.ts
```

---

## 2. Database Schema (SQLite + Drizzle ORM)

File: `src/db/schema.ts` and idempotent creation in `src/db/index.ts`.

### `settings`
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `key` | `TEXT PRIMARY KEY` | E.g.: `location_name`, `location_lat`, `location_lon`, `theme`, `auto_dark_start`, `auto_dark_end`, `ambient_idle_minutes`, `settings_pin`, `wifi_ssid`, `wifi_password`, `wifi_security`, `home_contacts_json`, `trash_schedule_json` |
| `value` | `TEXT NOT NULL` | Serialized value (string or JSON) |
| `updated_at` | `TEXT NOT NULL` | ISO timestamp |

### `members` (Household members + pets)
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `name` | `TEXT NOT NULL` | E.g.: `Gon`, `Pareja`, `Neo` |
| `avatar_emoji` | `TEXT NOT NULL DEFAULT '🙂'` | E.g.: `👨`, `👩`, `🐶` |
| `color` | `TEXT NOT NULL DEFAULT '#3b82f6'` | Hex color for badges and calendar |
| `is_pet` | `INTEGER NOT NULL DEFAULT 0` | `1` for pets (Neo) |
| `sort_order` | `INTEGER NOT NULL DEFAULT 0` | |
| `created_at` | `TEXT NOT NULL` | ISO timestamp |

### `shopping_items` (Shopping list)
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `name` | `TEXT NOT NULL` | Item name |
| `quantity` | `TEXT NOT NULL DEFAULT '1'` | E.g.: `2`, `500g`, `1 pack` |
| `aisle` | `TEXT NOT NULL DEFAULT 'otros'` | `fruta_verdura`, `carne_pescado`, `lacteos`, `panaderia`, `despensa`, `congelados`, `bebidas`, `limpieza`, `mascota`, `otros` |
| `is_checked` | `INTEGER NOT NULL DEFAULT 0` | `0` or `1` |
| `is_staple` | `INTEGER NOT NULL DEFAULT 0` | `1` if shown in quick-add chips |
| `added_by_member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | Optional |
| `notes` | `TEXT` | Optional |
| `created_at` | `TEXT NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT NOT NULL` | ISO timestamp |

### `recipes` (Recipe book)
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `title` | `TEXT NOT NULL` | |
| `description` | `TEXT` | |
| `image_url` | `TEXT` | Optional URL or empty |
| `source_url` | `TEXT` | Original URL if imported |
| `prep_minutes` | `INTEGER NOT NULL DEFAULT 15` | |
| `cook_minutes` | `INTEGER NOT NULL DEFAULT 20` | |
| `servings` | `INTEGER NOT NULL DEFAULT 2` | Base servings |
| `tags_json` | `TEXT NOT NULL DEFAULT '[]'` | JSON array of strings (`["rápida", "cena", "saludable"]`) |
| `ingredients_json` | `TEXT NOT NULL DEFAULT '[]'` | JSON array of `{ name: string, quantity: number \| null, unit: string, aisle: string }` |
| `steps_json` | `TEXT NOT NULL DEFAULT '[]'` | JSON array of `{ text: string, timerMinutes?: number }` |
| `is_favorite` | `INTEGER NOT NULL DEFAULT 0` | `0` or `1` |
| `created_at` | `TEXT NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT NOT NULL` | ISO timestamp |

### `meal_plans` (Weekly meal planner)
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `plan_date` | `TEXT NOT NULL` | Format `YYYY-MM-DD` |
| `meal_slot` | `TEXT NOT NULL` | `breakfast` \| `lunch` \| `dinner` \| `snack` |
| `recipe_id` | `INTEGER REFERENCES recipes(id) ON DELETE SET NULL` | Optional if free text |
| `custom_title` | `TEXT` | E.g.: "Sobras de lentejas" or "Pizza casera" |
| `servings` | `INTEGER NOT NULL DEFAULT 2` | |
| `notes` | `TEXT` | |
| `created_at` | `TEXT NOT NULL` | ISO timestamp |

*(Recommended unique index or upsert logic on `(plan_date, meal_slot)`).*

### `pantry_items` (Pantry / Fridge / Freezer)
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `name` | `TEXT NOT NULL` | |
| `location` | `TEXT NOT NULL DEFAULT 'pantry'` | `fridge` \| `freezer` \| `pantry` |
| `quantity` | `REAL NOT NULL DEFAULT 1` | Number for quick +/- |
| `unit` | `TEXT NOT NULL DEFAULT 'ud'` | `ud`, `g`, `kg`, `L`, `pack` |
| `expiry_date` | `TEXT` | Format `YYYY-MM-DD` or `NULL` |
| `aisle` | `TEXT NOT NULL DEFAULT 'despensa'` | Used when sending to shopping list |
| `notes` | `TEXT` | |
| `updated_at` | `TEXT NOT NULL` | ISO timestamp |

### `calendar_events` (Local household events)
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `title` | `TEXT NOT NULL` | |
| `start_at` | `TEXT NOT NULL` | ISO string (`YYYY-MM-DDTHH:mm:ss` or `YYYY-MM-DD`) |
| `end_at` | `TEXT` | Optional ISO string |
| `all_day` | `INTEGER NOT NULL DEFAULT 0` | `0` or `1` |
| `member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | `NULL` = Toda la casa |
| `location` | `TEXT` | |
| `notes` | `TEXT` | |
| `created_at` | `TEXT NOT NULL` | ISO timestamp |

### `ical_feeds` (Read-only external subscriptions)
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `name` | `TEXT NOT NULL` | E.g.: `Google Gon`, `iCloud Casa` |
| `url` | `TEXT NOT NULL` | Private `.ics` URL |
| `color` | `TEXT NOT NULL DEFAULT '#10b981'` | |
| `member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | |
| `is_enabled` | `INTEGER NOT NULL DEFAULT 1` | |
| `last_synced_at` | `TEXT` | |
| `last_error` | `TEXT` | |

### `chores` (Household chores and routines)
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `title` | `TEXT NOT NULL` | E.g.: `Paseo mañana Neo`, `Poner lavavajillas` |
| `category` | `TEXT NOT NULL DEFAULT 'daily'` | `morning` \| `evening` \| `daily` \| `weekly` \| `pet` \| `once` |
| `assigned_member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | |
| `frequency_days` | `INTEGER` | `1` daily, `7` weekly, `NULL` one-off |
| `icon` | `TEXT NOT NULL DEFAULT 'CheckCircle2'` | `lucide-react` icon name |
| `last_completed_at` | `TEXT` | ISO timestamp |
| `last_completed_by_member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | |
| `streak_count` | `INTEGER NOT NULL DEFAULT 0` | |
| `is_active` | `INTEGER NOT NULL DEFAULT 1` | |
| `sort_order` | `INTEGER NOT NULL DEFAULT 0` | |

### `chore_logs` (Completion history)
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `chore_id` | `INTEGER NOT NULL REFERENCES chores(id) ON DELETE CASCADE` | |
| `completed_by_member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | |
| `completed_at` | `TEXT NOT NULL` | ISO timestamp |

### `notes` (Noticeboard / sticky notes)
| Column | SQL Type | Notes |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `title` | `TEXT NOT NULL` | |
| `content` | `TEXT NOT NULL DEFAULT ''` | Plain text or simple markdown checklist |
| `color` | `TEXT NOT NULL DEFAULT 'amber'` | `amber` \| `sky` \| `emerald` \| `rose` \| `slate` |
| `is_pinned` | `INTEGER NOT NULL DEFAULT 0` | `1` = shown on main dashboard |
| `author_member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | |
| `updated_at` | `TEXT NOT NULL` | ISO timestamp |

---

## 3. REST API Contracts

All responses follow a clean JSON format with standard HTTP status codes (`200`, `201`, `400`, `404`, `500`).

- `GET /api/health` → `{ status: "ok", timestamp: string, db: "connected" }`
- `GET /api/dashboard` → Aggregated summary for `/` (today's menu, upcoming 48h events, today's pending chores, shopping count/top items, pantry expiry alerts ≤3 days, pinned notes).
- `GET /api/weather` → Current weather + 5-day forecast (Open-Meteo, 15 min cache).
- `GET / PATCH /api/settings` → Read or update key/value pairs in `settings`.
- `GET / POST /api/members` and `PATCH / DELETE /api/members/[id]`
- `GET / POST /api/shopping`, `PATCH / DELETE /api/shopping/[id]`, `POST /api/shopping/clear-checked`
- `GET / POST /api/recipes`, `GET / PATCH / DELETE /api/recipes/[id]`, `POST /api/recipes/import` (`{ url }` → parsed recipe unsaved or saved)
- `GET / POST /api/meals?start=YYYY-MM-DD&end=YYYY-MM-DD`, `DELETE /api/meals/[id]`, `POST /api/meals/to-shopping` (`{ start, end }` → adds ingredients from planned recipes to `shopping_items`)
- `GET / POST /api/pantry`, `PATCH / DELETE /api/pantry/[id]`
- `GET / POST /api/calendar/events?start=...&end=...` (combines local events + enabled iCal feeds), `PATCH / DELETE /api/calendar/events/[id]`
- `GET / POST /api/calendar/ical-feeds`, `PATCH / DELETE /api/calendar/ical-feeds/[id]`
- `GET / POST /api/chores`, `PATCH / DELETE /api/chores/[id]`, `POST /api/chores/[id]/toggle` (`{ memberId?: number }`)
- `GET / POST /api/notes`, `PATCH / DELETE /api/notes/[id]`

---

## 4. NAS Deployment (Private Network)

- **Development repository:** `/home/gon/casa-hub`
- **Production repository:** `/home/gon/services/casa-hub`
- **Host port:** `3070` → `3000` internal (`http://192.168.1.100:3070`)
- **Persistent database:** `/GonData/casa-hub/db/casahub.db` mounted at `/app/data/casahub.db`
- **Docker network:** `services_network` (external), ready in case it is later exposed behind Caddy on a local subdomain.
