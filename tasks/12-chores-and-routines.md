# Tarea 12: Tareas, Rutinas del Hogar y Cuidado de Neo (`/chores`, estilo Hearth)

## Objetivo
Crear el módulo de rutinas diarias (Mañana, Noche, Semanales, Puntuales) y un bloque destacado de **Cuidado de Neo 🐶** (comida mañana/noche, paseos, medicación), con completado en 1 toque, racha de días consecutivos e historial reciente.

## Dependencias
- Tareas 02 y 03 completadas.

## Archivos a crear / modificar
- `src/lib/repos/chores.ts`
- `src/app/api/chores/route.ts`
- `src/app/api/chores/[id]/route.ts`
- `src/app/api/chores/[id]/toggle/route.ts`
- `src/app/chores/page.tsx`
- `src/lib/repos/__tests__/chores.test.ts`

## Especificación detallada

### 1. Lógica de Completado (`src/lib/repos/chores.ts`)
- Una tarea se considera **"completada hoy"** (`completed_today`) si `last_completed_at` corresponde a la fecha de hoy (`YYYY-MM-DD`).
- Para tareas semanales (`category === 'weekly'`), considerar además `completed_this_week` (dentro de los últimos 7 días o misma semana ISO).
- `toggleChoreToday(choreId, memberId?)`:
  - Si **no** estaba completada hoy:
    - Actualiza `last_completed_at = nowIso`, `last_completed_by_member_id = memberId`.
    - Incrementa `streak_count` (+1 si se completó ayer o era 0; reinicia a 1 si rompió la racha).
    - Inserta registro en `chore_logs`.
  - Si **sí** estaba completada hoy (deshacer toque accidental):
    - Borra el último `chore_log` de hoy para esa tarea.
    - Restaura `last_completed_at` al log anterior (o `NULL`) y decrementa `streak_count` (mínimo `0`).

### 2. Endpoints
- `GET /api/chores`: lista tareas activas ordenadas por categoría y `sort_order`, incluyendo `completed_today`, `assigned_member`, `last_completed_by_member` y últimos 10 `recent_logs`.
- `POST /api/chores`: crea nueva tarea/rutina.
- `PATCH / DELETE /api/chores/[id]`: edita o archiva/borra tarea.
- `POST /api/chores/[id]/toggle`: ejecuta `toggleChoreToday` y devuelve la tarea actualizada.

### 3. UI en `src/app/chores/page.tsx` (`"use client"`)
Inspirada en **Hearth Display**:
- **Selector superior "¿Quién está marcando?"** (chips grandes con avatar emoji: `Gon`, `Pareja`) para atribuir rápidamente quién completó la tarea o quién dio de comer a Neo.
- **Tarjeta destacada "🐶 Cuidado de Neo":** agrupa las tareas `category === 'pet'` con botones gigantes de estado (`Comida mañana`, `Comida noche`, `Paseo`...) mostrando a qué hora y quién lo hizo hoy (evita la clásica pregunta *"¿ya le diste de comer a Neo?"*!).
- **Columnas/Secciones de Rutinas:**
  - `🌅 Mañana` (`morning`)
  - `🌙 Noche` (`evening`)
  - `🔄 Diarias / Semanales` (`daily`, `weekly`)
  - `📌 Puntuales` (`once`)
- Cada tarjeta de tarea muestra: checkbox grande táctil, título, badge de racha (`🔥 5 días`), última vez completada y botón de editar/borrar.
- **Modal "+ Nueva rutina/tarea"** con selector de categoría, frecuencia, icono y miembro asignado.

### 4. Tests (`src/lib/repos/__tests__/chores.test.ts`)
- Testear `toggleChoreToday` (marcar completada -> suma racha y crea log; volver a pulsar mismo día -> deshace limpiamente).

## Criterios de aceptación
- [ ] Marcar y desmarcar tareas en 1 toque funciona tanto desde `/chores` como desde `/` (`TodayChoresCard`).
- [ ] El bloque de Neo muestra claramente la hora y persona del último check de hoy.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
