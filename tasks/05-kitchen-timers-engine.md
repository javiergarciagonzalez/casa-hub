# Task 05: Global Kitchen Timers Engine (`TimerContext`)

## Objective
Create a global multi-timer kitchen system that survives page navigation and reloads, with quick duration buttons, an audio alarm via the Web Audio API (no external MP3 files), and optional Screen Wake Lock support to keep the iPad awake while cooking.

## Dependencies
- Task 03 completed.

## Files to Create / Modify
- `src/context/TimerContext.tsx`
- `src/components/ActiveTimersBar.tsx`
- `src/components/AppShell.tsx` *(integrate timer button/pill in the header and drawer)*
- `src/app/layout.tsx` *(wrap with `TimerProvider`)*
- `src/context/__tests__/timer-utils.test.ts`

## Detailed Specification

### 1. Timer Model (`KitchenTimer`)
```ts
export interface KitchenTimer {
  id: string;
  label: string;           // e.g., "Pasta", "Horno", "Temporizador 10m"
  durationSeconds: number;
  remainingSeconds: number;
  endAtMs: number | null;  // Exact timestamp when running (prevents drift on iPad)
  status: "running" | "paused" | "finished";
}
```
> **Important for iPad Safari:** compute remaining time with `Math.max(0, Math.ceil((timer.endAtMs - Date.now()) / 1000))` on every tick (250ms–500ms) so that if Safari briefly suspends the thread, the clock never falls behind.

### 2. `src/context/TimerContext.tsx` (`"use client"`)
- Persists the timer list in `localStorage` (`"casahub_timers"`).
- Actions:
  - `addTimer(minutes: number, label?: string)` → creates and starts immediately.
  - `togglePause(id: string)`
  - `resetTimer(id: string)`
  - `removeTimer(id: string)`
  - `dismissFinished(id: string)`
  - `isDrawerOpen` / `setDrawerOpen(bool)`
- **Audio alarm (Web Audio API):**
  - Function `playKitchenChime()` that generates a pleasant 3-soft-tone chime using `AudioContext` + `OscillatorNode` (with `try/catch` in case Safari requires prior user interaction).
  - When a timer reaches `0`, it switches to `status: "finished"`, plays the alarm, and opens/highlights the pulsing visual alert until the user taps **"Parar alarma"**.
- **Screen Wake Lock:**
  - If at least one timer is in `"running"` status, attempt to request `navigator.wakeLock?.request("screen")` (inside a silent `try/catch`) and release it when no active timers remain.

### 3. `src/components/ActiveTimersBar.tsx` (`"use client"`)
- **Pill in `AppShell` header:**
  - If there are no timers: touch button `"Timers"` with `Timer` icon.
  - If timers are running: displays the one closest to finishing (`04:32` in `.num-tabular`) + badge with total count if more than 1.
  - If any timer is finished: blinking red/amber pill `"¡Listo! Pasta"` that silences or opens the panel when tapped.
- **Timers Drawer / Modal:**
  - One-tap quick preset buttons (`min-h-[52px]`): **3 min**, **5 min**, **10 min**, **15 min**, **20 min**, **30 min**.
  - Quick form for a custom timer (name + minutes).
  - List of active timers with progress bar, giant countdown, Pause/Resume, +1 min, Reset, and Delete buttons.

### 4. Tests (`src/context/__tests__/timer-utils.test.ts`)
- Extract pure functions (`formatCountdown(seconds)` -> `"05:09"` / `"1:02:00"`, `computeRemainingSeconds(endAtMs, nowMs)`) and test them with Vitest.

## Acceptance Criteria
- [ ] 3+ simultaneous timers with distinct names can run at the same time.
- [ ] Navigating from `/` to `/shopping` or `/recipes` keeps the timer running without resetting.
- [ ] On reaching `0`, a clear visual alert appears with a large button to silence/dismiss.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
