# Tarea 06: Dashboard Principal "De un Vistazo" (`/`)

## Objetivo
Construir el endpoint agregado `GET /api/dashboard` y la pantalla principal (`/`) en formato Bento Grid estilo **DAKboard + Skylight**, mostrando de un vistazo todo lo importante del día en la cocina del iPad.

## Dependencias
- Tareas 02, 03, 04 y 05 completadas.

## Archivos a crear / modificar
- `src/app/api/dashboard/route.ts`
- `src/app/page.tsx`
- `src/components/dashboard/TodayMealsCard.tsx`
- `src/components/dashboard/UpcomingEventsCard.tsx`
- `src/components/dashboard/TodayChoresCard.tsx`
- `src/components/dashboard/ShoppingSummaryCard.tsx`
- `src/components/dashboard/PinnedNotesCard.tsx`
- `src/components/dashboard/ExpiryAlertBanner.tsx`

## Especificación detallada

### 1. `GET /api/dashboard`
Consulta SQLite en una sola petición rápida y devuelve:
```ts
{
  today: string, // YYYY-MM-DD
  todayMeals: Array<{ id, meal_slot, title, recipe_id, servings }>,
  upcomingEvents: Array<{ id, title, start_at, all_day, member_name, member_color }>, // próximos 2 días (locales)
  todayChores: Array<{ id, title, category, icon, completed_today: boolean, assigned_member_name, assigned_member_color }>,
  shopping: { pendingCount: number, previewItems: Array<{ id, name, quantity, aisle }> },
  expiringSoon: Array<{ id, name, location, expiry_date, days_left: number }>, // <= 3 días
  pinnedNotes: Array<{ id, title, content, color }>
}
```
> **Nota:** `completed_today` se calcula comprobando si `last_completed_at` empieza por `today` (`YYYY-MM-DD`).

### 2. Layout Bento Grid en `src/app/page.tsx` (`"use client"`)
Diseñado para llenar la pantalla de un iPad horizontal (`grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-5`) sin sentirse recargado:
- **Banner condicional superior (`col-span-full`):** `ExpiryAlertBanner` — solo aparece si `expiringSoon.length > 0` (ej. `"⚠️ 2 productos caducan pronto: Leche (mañana), Pechuga (hoy)"`, enlace a `/pantry`).
- **Fila 1:**
  - `xl:col-span-7`: `WeatherClockCard` (Reloj grande + Tiempo + Previsión 5 días).
  - `xl:col-span-5`: `TodayMealsCard` (Desayuno / Comida / Cena de hoy; si un hueco está vacío, botón rápido para ir a `/meals`; si tiene receta, botón directo para abrir `/recipes?cook=<id>`).
- **Fila 2:**
  - `xl:col-span-4`: `TodayChoresCard` (Tareas/rutinas del día + bloque destacado de **Neo 🐶** si hay tareas `category === 'pet'`, con **check en 1 toque** llamando a `POST /api/chores/[id]/toggle` — si la Tarea 12 aún no existe, el componente maneja graciosamente o la Tarea 06 ya incluye el toggle básico o un enlace; **mejor:** hacer que `TodayChoresCard` llame a `/api/chores/[id]/toggle` cuando exista y refresque `/api/dashboard`).
  - `xl:col-span-4`: `UpcomingEventsCard` (Eventos de hoy y mañana con punto de color por miembro + enlace a `/calendar`).
  - `xl:col-span-4`: `ShoppingSummaryCard` (Contador de pendientes + top 5 productos + enlace a `/shopping`) y debajo `PinnedNotesCard` (Notas fijadas estilo post-it + enlace a `/notes`).
- **Auto-refresco suave:** refrescar `/api/dashboard` cada 2 minutos y al volver el foco a la ventana (`visibilitychange`).

## Criterios de aceptación
- [ ] `/` renderiza limpio con los datos semilla recién arrancada la app.
- [ ] Todos los enlaces a sub-páginas (`/meals`, `/shopping`, `/calendar`, `/chores`, `/pantry`, `/notes`) funcionan.
- [ ] En Modo Oscuro todas las tarjetas mantienen contraste alto y estética Deep Navy.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
