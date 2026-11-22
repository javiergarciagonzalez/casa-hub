# Tarea 05: Motor Global de Temporizadores de Cocina (`TimerContext`)

## Objetivo
Crear un sistema global de múltiples temporizadores de cocina que sobreviva a la navegación entre páginas y recargas, con botones rápidos de duración, alarma sonora mediante Web Audio API (sin archivos MP3 externos) y soporte opcional de Screen Wake Lock para mantener el iPad encendido al cocinar.

## Dependencias
- Tarea 03 completada.

## Archivos a crear / modificar
- `src/context/TimerContext.tsx`
- `src/components/ActiveTimersBar.tsx`
- `src/components/AppShell.tsx` *(integrar botón/pill de temporizadores en la cabecera y el drawer)*
- `src/app/layout.tsx` *(envolver con `TimerProvider`)*
- `src/context/__tests__/timer-utils.test.ts`

## Especificación detallada

### 1. Modelo de Temporizador (`KitchenTimer`)
```ts
export interface KitchenTimer {
  id: string;
  label: string;           // Ej: "Pasta", "Horno", "Temporizador 10m"
  durationSeconds: number;
  remainingSeconds: number;
  endAtMs: number | null;  // Timestamp exacto cuando está corriendo (evita deriva en iPad)
  status: "running" | "paused" | "finished";
}
```
> **Importante para iPad Safari:** calcular el tiempo restante con `Math.max(0, Math.ceil((timer.endAtMs - Date.now()) / 1000))` en cada tick (250ms–500ms) para que si Safari suspende brevemente el hilo, el reloj nunca se atrase.

### 2. `src/context/TimerContext.tsx` (`"use client"`)
- Persiste la lista de temporizadores en `localStorage` (`"casahub_timers"`).
- Acciones:
  - `addTimer(minutes: number, label?: string)` → crea y arranca inmediatamente.
  - `togglePause(id: string)`
  - `resetTimer(id: string)`
  - `removeTimer(id: string)`
  - `dismissFinished(id: string)`
  - `isDrawerOpen` / `setDrawerOpen(bool)`
- **Alarma sonora (Web Audio API):**
  - Función `playKitchenChime()` que genera una melodía agradable de 3 tonos suaves con `AudioContext` + `OscillatorNode` (con `try/catch` por si Safari requiere interacción previa).
  - Cuando un temporizador llega a `0`, cambia a `status: "finished"`, suena la alarma y abre/resalta el aviso visual pulsante hasta que el usuario pulse **"Parar alarma"**.
- **Screen Wake Lock:**
  - Si hay al menos un temporizador en estado `"running"`, intentar solicitar `navigator.wakeLock?.request("screen")` (en `try/catch` silencioso) y liberarlo cuando no queden temporizadores activos.

### 3. `src/components/ActiveTimersBar.tsx` (`"use client"`)
- **Pill en la cabecera de `AppShell`:**
  - Si no hay temporizadores: botón táctil `"Timers"` con icono `Timer`.
  - Si hay temporizadores corriendo: muestra el más próximo a terminar (`04:32` en `.num-tabular`) + badge con el total si hay más de 1.
  - Si hay alguno terminado: pill roja/ámbar parpadeante `"¡Listo! Pasta"` que al tocar silencia o abre el panel.
- **Drawer / Modal de Temporizadores:**
  - Botones de acceso rápido en 1 toque (`min-h-[52px]`): **3 min**, **5 min**, **10 min**, **15 min**, **20 min**, **30 min**.
  - Formulario rápido para temporizador personalizado (nombre + minutos).
  - Lista de temporizadores activos con barra de progreso, cuenta atrás gigante, botones Pausar/Reanudar, +1 min, Reiniciar y Eliminar.

### 4. Tests (`src/context/__tests__/timer-utils.test.ts`)
- Extraer funciones puras (`formatCountdown(seconds)` -> `"05:09"` / `"1:02:00"`, `computeRemainingSeconds(endAtMs, nowMs)`) y testearlas con Vitest.

## Criterios de aceptación
- [ ] Se pueden tener 3+ temporizadores simultáneos con nombres distintos.
- [ ] Navegar de `/` a `/shopping` o `/recipes` mantiene el temporizador corriendo sin reiniciarse.
- [ ] Al llegar a `0`, aparece alerta visual clara con botón grande para silenciar/descartar.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
