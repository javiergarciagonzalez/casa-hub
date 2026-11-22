# Tarea 02: Esquema de Base de Datos SQLite + Drizzle + Seed Inicial

## Objetivo
Definir el esquema completo de Drizzle ORM (`src/db/schema.ts`), la inicialización idempotente de SQLite en modo WAL con datos semilla (`src/db/index.ts`) y los repositorios base (`settings` y `members`) junto con sus endpoints y tests unitarios.

## Dependencias
- Tarea 01 completada.

## Archivos a crear / modificar
- `src/db/schema.ts`
- `src/db/index.ts`
- `src/lib/repos/settings.ts`
- `src/lib/repos/members.ts`
- `src/app/api/health/route.ts` *(actualizar para comprobar conexión SQLite)*
- `src/app/api/settings/route.ts`
- `src/app/api/members/route.ts`
- `src/app/api/members/[id]/route.ts`
- `src/db/__tests__/db.test.ts`

## Especificación detallada

### 1. `src/db/schema.ts`
Crear **exactamente** las 11 tablas documentadas en `ARCHITECTURE.md` usando `drizzle-orm/sqlite-core`:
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

Exportar todos los tipos inferidos (`typeof table.$inferSelect`, `typeof table.$inferInsert`).

### 2. `src/db/index.ts`
Replicar el patrón singleton de `moneyz`:
- `getDatabasePath()`: usa `process.env.DATABASE_PATH || "./data/casahub.db"`.
- `initDatabase(dbPath?: string)`:
  - Crea directorio padre si no existe (salvo si `dbPath === ":memory:"`).
  - Abre `new Database(dbPath)`.
  - Activa `journal_mode = WAL`, `busy_timeout = 5000`, `foreign_keys = ON`.
  - Ejecuta `CREATE TABLE IF NOT EXISTS` para las 11 tablas + índice único `CREATE UNIQUE INDEX IF NOT EXISTS idx_meal_plans_date_slot ON meal_plans(plan_date, meal_slot)`.
  - Ejecuta `seedDefaultData(sqlite)` de forma **idempotente** (solo inserta si las tablas están vacías):
    - `settings`: `location_name = "Madrid"`, `location_lat = "40.4168"`, `location_lon = "-3.7038"`, `theme = "light"`, `auto_dark_start = "21:30"`, `auto_dark_end = "07:30"`, `ambient_idle_minutes = "10"`, `wifi_ssid = ""`, `wifi_password = ""`, `wifi_security = "WPA"`.
    - `members`: `Gon` (`👨`, `#3b82f6`, `is_pet=0`), `Pareja` (`👩`, `#10b981`, `is_pet=0`), `Neo` (`🐶`, `#f59e0b`, `is_pet=1`).
    - `shopping_items`: 5 habituales (`Leche`, `Huevos`, `Pan`, `Tomates`, `Comida Neo`) con `is_staple = 1` y `is_checked = 1` (para que aparezcan como chips de añadido rápido sin ensuciar la lista pendiente).
    - `recipes`: 2 recetas de ejemplo en español (`Tortilla de patatas` y `Salmón al horno con verduras`) con ingredientes y pasos con `timerMinutes`.
    - `chores`: 4 tareas de ejemplo (`Comida mañana Neo`, `Comida noche Neo`, `Paseo Neo`, `Poner lavavajillas`) con sus categorías (`pet`, `evening`).
    - `notes`: 1 nota fijada de bienvenida (`is_pinned = 1`).
- Exportar `getDb()` y `getSqlite()` usando singleton en `globalThis`.

### 3. Repositorios y Endpoints Base
- `src/lib/repos/settings.ts`: `getAllSettings()`, `getSetting(key)`, `upsertSettings(record)`.
- `src/lib/repos/members.ts`: `listMembers()`, `createMember(...)`, `updateMember(id, ...)`, `deleteMember(id)`.
- `GET /api/settings` y `PATCH /api/settings` (valida objeto plano clave/valor).
- `GET / POST /api/members` y `PATCH / DELETE /api/members/[id]`.
- Actualizar `GET /api/health` para ejecutar `SELECT 1` en SQLite y devolver `{ status: "ok", db: "connected", timestamp }`.

### 4. Tests (`src/db/__tests__/db.test.ts`)
- Inicializar `initDatabase(":memory:")`.
- Verificar que existen las 11 tablas.
- Verificar que el seed crea los 3 miembros por defecto y es idempotente (llamar 2 veces no duplica filas).

## Criterios de aceptación
- [ ] Todas las tablas de `ARCHITECTURE.md` están definidas en `schema.ts` y `index.ts`.
- [ ] `GET /api/health` verifica SQLite real.
- [ ] `npm run build` y `npm test` pasan sin errores.

## Verificación
```bash
npm run build && npm test
```
