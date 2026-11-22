# ARCHITECTURE.md — Arquitectura, Esquema DB y Contratos API (`casa-hub`)

Este documento es la **fuente única de verdad** para la estructura de carpetas, el esquema de SQLite/Drizzle y los endpoints REST de CasaHub.

---

## 1. Estructura de Directorios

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
│   │   ├── page.tsx                    # Dashboard principal "De un vistazo"
│   │   ├── shopping/page.tsx           # Lista de la compra por pasillos
│   │   ├── recipes/page.tsx            # Recetario + Importador URL + Modo Cocina
│   │   ├── meals/page.tsx              # Planificador semanal de comidas
│   │   ├── pantry/page.tsx             # Despensa, nevera, congelador y caducidades
│   │   ├── calendar/page.tsx           # Calendario familiar + feeds iCal
│   │   ├── chores/page.tsx             # Tareas, rutinas y cuidado de mascotas (Neo)
│   │   ├── notes/page.tsx              # Tablón de notas + Datos útiles de casa
│   │   ├── settings/page.tsx           # Ajustes, miembros, ubicación, iCal, PIN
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
│   │   ├── AppContext.tsx              # Tema, modo noche auto, filtro miembro, modo ambiente
│   │   └── TimerContext.tsx            # Temporizadores globales de cocina + Web Audio + WakeLock
│   ├── components/
│   │   ├── AppShell.tsx                # Rail lateral iPad landscape + barra inferior portrait + cabecera
│   │   ├── ActiveTimersBar.tsx         # Barra/drawer global de temporizadores
│   │   ├── AmbientScreensaver.tsx      # Modo reposo/reloj nocturno para iPad
│   │   ├── WeatherClockCard.tsx        # Widget de reloj grande + tiempo Open-Meteo
│   │   ├── CookingModeModal.tsx        # Vista paso a paso a pantalla completa
│   │   ├── WifiQrCard.tsx              # Tarjeta Wi-Fi con QR SVG puro (sin API externa)
│   │   └── ui/                         # Primitivos reutilizables (Modal, EmptyState, Badge)
│   ├── db/
│   │   ├── index.ts                    # Singleton SQLite WAL + CREATE TABLE IF NOT EXISTS + seed
│   │   ├── schema.ts                   # Tablas Drizzle ORM
│   │   └── __tests__/db.test.ts
│   └── lib/
│       ├── weather.ts                  # Cliente Open-Meteo + caché en memoria (15 min)
│       ├── ical-parser.ts              # Parser ligero de VEVENT (.ics) sin dependencias pesadas
│       ├── recipe-importer.ts          # Extractor JSON-LD schema.org/Recipe desde HTML
│       ├── formatters.ts               # Fechas en español, días de caducidad, duraciones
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

## 2. Esquema de Base de Datos (SQLite + Drizzle ORM)

Archivo: `src/db/schema.ts` y creación idempotente en `src/db/index.ts`.

### `settings`
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `key` | `TEXT PRIMARY KEY` | Ej: `location_name`, `location_lat`, `location_lon`, `theme`, `auto_dark_start`, `auto_dark_end`, `ambient_idle_minutes`, `settings_pin`, `wifi_ssid`, `wifi_password`, `wifi_security`, `home_contacts_json`, `trash_schedule_json` |
| `value` | `TEXT NOT NULL` | Valor serializado (string o JSON) |
| `updated_at` | `TEXT NOT NULL` | ISO timestamp |

### `members` (Miembros del hogar + mascotas)
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `name` | `TEXT NOT NULL` | Ej: `Gon`, `Pareja`, `Neo` |
| `avatar_emoji` | `TEXT NOT NULL DEFAULT '🙂'` | Ej: `👨`, `👩`, `🐶` |
| `color` | `TEXT NOT NULL DEFAULT '#3b82f6'` | Hex para badges y calendario |
| `is_pet` | `INTEGER NOT NULL DEFAULT 0` | `1` para mascotas (Neo) |
| `sort_order` | `INTEGER NOT NULL DEFAULT 0` | |
| `created_at` | `TEXT NOT NULL` | ISO timestamp |

### `shopping_items` (Lista de la compra)
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `name` | `TEXT NOT NULL` | Nombre del producto |
| `quantity` | `TEXT NOT NULL DEFAULT '1'` | Ej: `2`, `500g`, `1 pack` |
| `aisle` | `TEXT NOT NULL DEFAULT 'otros'` | `fruta_verdura`, `carne_pescado`, `lacteos`, `panaderia`, `despensa`, `congelados`, `bebidas`, `limpieza`, `mascota`, `otros` |
| `is_checked` | `INTEGER NOT NULL DEFAULT 0` | `0` o `1` |
| `is_staple` | `INTEGER NOT NULL DEFAULT 0` | `1` si aparece en chips de añadido rápido |
| `added_by_member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | Opcional |
| `notes` | `TEXT` | Opcional |
| `created_at` | `TEXT NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT NOT NULL` | ISO timestamp |

### `recipes` (Recetario)
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `title` | `TEXT NOT NULL` | |
| `description` | `TEXT` | |
| `image_url` | `TEXT` | URL opcional o vacío |
| `source_url` | `TEXT` | URL original si se importó |
| `prep_minutes` | `INTEGER NOT NULL DEFAULT 15` | |
| `cook_minutes` | `INTEGER NOT NULL DEFAULT 20` | |
| `servings` | `INTEGER NOT NULL DEFAULT 2` | Raciones base |
| `tags_json` | `TEXT NOT NULL DEFAULT '[]'` | JSON array de strings (`["rápida", "cena", "saludable"]`) |
| `ingredients_json` | `TEXT NOT NULL DEFAULT '[]'` | JSON array de `{ name: string, quantity: number \| null, unit: string, aisle: string }` |
| `steps_json` | `TEXT NOT NULL DEFAULT '[]'` | JSON array de `{ text: string, timerMinutes?: number }` |
| `is_favorite` | `INTEGER NOT NULL DEFAULT 0` | `0` o `1` |
| `created_at` | `TEXT NOT NULL` | ISO timestamp |
| `updated_at` | `TEXT NOT NULL` | ISO timestamp |

### `meal_plans` (Planificador semanal de comidas)
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `plan_date` | `TEXT NOT NULL` | Formato `YYYY-MM-DD` |
| `meal_slot` | `TEXT NOT NULL` | `breakfast` \| `lunch` \| `dinner` \| `snack` |
| `recipe_id` | `INTEGER REFERENCES recipes(id) ON DELETE SET NULL` | Opcional si es texto libre |
| `custom_title` | `TEXT` | Ej: "Sobras de lentejas" o "Pizza casera" |
| `servings` | `INTEGER NOT NULL DEFAULT 2` | |
| `notes` | `TEXT` | |
| `created_at` | `TEXT NOT NULL` | ISO timestamp |

*(Índice único recomendado o lógica upsert en `(plan_date, meal_slot)`).*

### `pantry_items` (Despensa / Nevera / Congelador)
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `name` | `TEXT NOT NULL` | |
| `location` | `TEXT NOT NULL DEFAULT 'pantry'` | `fridge` \| `freezer` \| `pantry` |
| `quantity` | `REAL NOT NULL DEFAULT 1` | Número para +/- rápido |
| `unit` | `TEXT NOT NULL DEFAULT 'ud'` | `ud`, `g`, `kg`, `L`, `pack` |
| `expiry_date` | `TEXT` | Formato `YYYY-MM-DD` o `NULL` |
| `aisle` | `TEXT NOT NULL DEFAULT 'despensa'` | Para enviar a lista de compra |
| `notes` | `TEXT` | |
| `updated_at` | `TEXT NOT NULL` | ISO timestamp |

### `calendar_events` (Eventos locales del hogar)
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `title` | `TEXT NOT NULL` | |
| `start_at` | `TEXT NOT NULL` | ISO string (`YYYY-MM-DDTHH:mm:ss` o `YYYY-MM-DD`) |
| `end_at` | `TEXT` | ISO string opcional |
| `all_day` | `INTEGER NOT NULL DEFAULT 0` | `0` o `1` |
| `member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | `NULL` = Toda la casa |
| `location` | `TEXT` | |
| `notes` | `TEXT` | |
| `created_at` | `TEXT NOT NULL` | ISO timestamp |

### `ical_feeds` (Suscripciones externas solo lectura)
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `name` | `TEXT NOT NULL` | Ej: `Google Gon`, `iCloud Casa` |
| `url` | `TEXT NOT NULL` | URL `.ics` privada |
| `color` | `TEXT NOT NULL DEFAULT '#10b981'` | |
| `member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | |
| `is_enabled` | `INTEGER NOT NULL DEFAULT 1` | |
| `last_synced_at` | `TEXT` | |
| `last_error` | `TEXT` | |

### `chores` (Tareas y rutinas del hogar)
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `title` | `TEXT NOT NULL` | Ej: `Paseo mañana Neo`, `Poner lavavajillas` |
| `category` | `TEXT NOT NULL DEFAULT 'daily'` | `morning` \| `evening` \| `daily` \| `weekly` \| `pet` \| `once` |
| `assigned_member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | |
| `frequency_days` | `INTEGER` | `1` diaria, `7` semanal, `NULL` puntual |
| `icon` | `TEXT NOT NULL DEFAULT 'CheckCircle2'` | Nombre de icono `lucide-react` |
| `last_completed_at` | `TEXT` | ISO timestamp |
| `last_completed_by_member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | |
| `streak_count` | `INTEGER NOT NULL DEFAULT 0` | |
| `is_active` | `INTEGER NOT NULL DEFAULT 1` | |
| `sort_order` | `INTEGER NOT NULL DEFAULT 0` | |

### `chore_logs` (Historial de completado)
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `chore_id` | `INTEGER NOT NULL REFERENCES chores(id) ON DELETE CASCADE` | |
| `completed_by_member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | |
| `completed_at` | `TEXT NOT NULL` | ISO timestamp |

### `notes` (Tablón de notas / post-its)
| Columna | Tipo SQL | Notas |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | |
| `title` | `TEXT NOT NULL` | |
| `content` | `TEXT NOT NULL DEFAULT ''` | Texto o checklist markdown simple |
| `color` | `TEXT NOT NULL DEFAULT 'amber'` | `amber` \| `sky` \| `emerald` \| `rose` \| `slate` |
| `is_pinned` | `INTEGER NOT NULL DEFAULT 0` | `1` = aparece en el dashboard principal |
| `author_member_id` | `INTEGER REFERENCES members(id) ON DELETE SET NULL` | |
| `updated_at` | `TEXT NOT NULL` | ISO timestamp |

---

## 3. Contratos REST API

Todas las respuestas siguen el formato JSON limpio con códigos HTTP estándar (`200`, `201`, `400`, `404`, `500`).

- `GET /api/health` → `{ status: "ok", timestamp: string, db: "connected" }`
- `GET /api/dashboard` → Resumen agregado para `/` (menú de hoy, eventos próximos 48h, tareas pendientes de hoy, conteo/top compra, alertas de caducidad despensa ≤3 días, notas fijadas).
- `GET /api/weather` → Tiempo actual + previsión 5 días (Open-Meteo, caché 15 min).
- `GET / PATCH /api/settings` → Lee o actualiza pares clave/valor de `settings`.
- `GET / POST /api/members` y `PATCH / DELETE /api/members/[id]`
- `GET / POST /api/shopping`, `PATCH / DELETE /api/shopping/[id]`, `POST /api/shopping/clear-checked`
- `GET / POST /api/recipes`, `GET / PATCH / DELETE /api/recipes/[id]`, `POST /api/recipes/import` (`{ url }` → receta parseada sin guardar o guardada)
- `GET / POST /api/meals?start=YYYY-MM-DD&end=YYYY-MM-DD`, `DELETE /api/meals/[id]`, `POST /api/meals/to-shopping` (`{ start, end }` → añade ingredientes de las recetas planificadas a `shopping_items`)
- `GET / POST /api/pantry`, `PATCH / DELETE /api/pantry/[id]`
- `GET / POST /api/calendar/events?start=...&end=...` (combina eventos locales + feeds iCal activos), `PATCH / DELETE /api/calendar/events/[id]`
- `GET / POST /api/calendar/ical-feeds`, `PATCH / DELETE /api/calendar/ical-feeds/[id]`
- `GET / POST /api/chores`, `PATCH / DELETE /api/chores/[id]`, `POST /api/chores/[id]/toggle` (`{ memberId?: number }`)
- `GET / POST /api/notes`, `PATCH / DELETE /api/notes/[id]`

---

## 4. Despliegue en NAS (Red Privada)

- **Repositorio desarrollo:** `/home/gon/casa-hub`
- **Repositorio producción:** `/home/gon/services/casa-hub`
- **Puerto host:** `3070` → `3000` interno (`http://192.168.1.100:3070`)
- **Base de datos persistente:** `/GonData/casa-hub/db/casahub.db` montado en `/app/data/casahub.db`
- **Red Docker:** `services_network` (external), lista por si en el futuro se expone tras Caddy en un subdominio local.
