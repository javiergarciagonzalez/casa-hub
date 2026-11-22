# Tarea 11: Calendario Familiar + Feeds Externos iCal (`/calendar`, estilo Skylight)

## Objetivo
Implementar el calendario familiar táctil con vistas Día, Semana y Mes, eventos codificados por color según miembro del hogar y sincronización solo lectura de feeds externos `.ics` (Google Calendar / Apple iCloud) cacheados en el servidor.

## Dependencias
- Tareas 02 y 03 completadas.

## Archivos a crear / modificar
- `src/lib/ical-parser.ts`
- `src/lib/repos/calendar.ts`
- `src/app/api/calendar/events/route.ts`
- `src/app/api/calendar/events/[id]/route.ts`
- `src/app/api/calendar/ical-feeds/route.ts`
- `src/app/api/calendar/ical-feeds/[id]/route.ts`
- `src/app/calendar/page.tsx`
- `src/lib/__tests__/ical-parser.test.ts`

## Especificación detallada

### 1. `src/lib/ical-parser.ts` (Sin dependencias externas pesadas)
- Parser ligero y robusto de archivos `.ics` (RFC 5545 básico):
  - Desdobla líneas continuadas (`\r\n ` o `\n `).
  - Extrae bloques `BEGIN:VEVENT` ... `END:VEVENT`.
  - Parsea `UID`, `SUMMARY`, `DTSTART` (soportando `YYYYMMDD`, `YYYYMMDDTHHMMSSZ`, `DTSTART;TZID=...:YYYYMMDDTHHMMSS`), `DTEND`, `LOCATION`, `DESCRIPTION`.
  - Filtra eventos dentro de un rango `[startDate, endDate]`.
- Caché en memoria de servidor (15 minutos por `feed.id`) para no saturar Google/Apple en cada recarga del iPad.
- Si un feed falla al descargarse, guarda `last_error` en `ical_feeds` y devuelve los demás eventos sin romper la respuesta.

### 2. Endpoints
- `GET /api/calendar/events?start=YYYY-MM-DD&end=YYYY-MM-DD&memberId=...`:
  - Combina `calendar_events` locales + eventos parseados de `ical_feeds` con `is_enabled = 1`.
  - Marca cada evento con `source: "local" | "ical"` y `read_only: boolean`.
- `POST /api/calendar/events` y `PATCH / DELETE /api/calendar/events/[id]`: CRUD para eventos locales.
- `GET / POST /api/calendar/ical-feeds` y `PATCH / DELETE /api/calendar/ical-feeds/[id]`: gestión de suscripciones `.ics` (validando URL `http://` o `https://`).

### 3. UI en `src/app/calendar/page.tsx` (`"use client"`)
Inspirada en **Skylight Calendar**:
- **Cabecera:** selector de vista (`Semana` por defecto en iPad | `Día` | `Mes`), navegación `< Anterior` / `Hoy` / `Siguiente >`, filtro rápido por chips de miembros (`Todos`, `Gon`, `Pareja`, `Neo`), y botón **`+ Nuevo evento`**.
- **Vista Semana:** 7 columnas limpias con tarjetas de eventos coloreadas según el miembro asignado (o color del feed iCal).
- **Vista Mes:** cuadrícula clásica 7×5/6 con chips de eventos por día y detalle al tocar un día.
- **Vista Día:** lista cronológica amplia ideal para revisar la agenda de hoy.
- **Modal de crear/editar evento local:** título, fecha inicio/fin, toggle "Todo el día", selector de miembro, ubicación y notas. Los eventos `source === "ical"` abren un modal de solo lectura con el nombre del calendario de origen.

### 4. Tests (`src/lib/__tests__/ical-parser.test.ts`)
- Testear `parseIcsEvents` con un string `.ics` de prueba que incluya un evento de todo el día (`VALUE=DATE`), un evento con hora UTC (`Z`) y líneas dobladas.

## Criterios de aceptación
- [ ] Crear, editar y borrar eventos locales funciona y se muestra en `/` (`UpcomingEventsCard`).
- [ ] El parser `.ics` pasa todos los tests unitarios y tolera feeds inválidos sin romper `/calendar`.
- [ ] Las vistas Semana, Día y Mes son claras y táctiles en iPad.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
