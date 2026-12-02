# Task 03: AppContext, iPad Layout (`AppShell`), and Base Routes

## Objective
Create the global UI context (`AppContext`), the iPad-optimized navigation shell (`AppShell` with a left sidebar rail in landscape and a bottom bar in portrait/mobile + status header), and the initial placeholder pages for all app routes.

## Dependencies
- Tasks 01 and 02 completed.

## Files to Create / Modify
- `src/context/AppContext.tsx`
- `src/components/AppShell.tsx`
- `src/app/layout.tsx`
- `src/app/page.tsx`
- `src/app/shopping/page.tsx`
- `src/app/recipes/page.tsx`
- `src/app/meals/page.tsx`
- `src/app/pantry/page.tsx`
- `src/app/calendar/page.tsx`
- `src/app/chores/page.tsx`
- `src/app/notes/page.tsx`
- `src/app/settings/page.tsx`

## Detailed Specification

### 1. `src/context/AppContext.tsx` (`"use client"`)
Manage global app state:
- `theme`: `"light" | "dark"` persisted in `localStorage.getItem("casahub_theme")` and synced with `document.documentElement.classList.toggle("dark", theme === "dark")`.
- `toggleTheme()`: switches between light and dark.
- `members`: list loaded from `GET /api/members` + `refreshMembers()` function.
- `activeMemberId`: `number | null` (`null` = "Toda la casa").
- `isAmbientMode`: `boolean` + `setAmbientMode(bool)` (will be used in Task 14).
- `settings`: `Record<string, string>` map loaded from `GET /api/settings` + `refreshSettings()`.
- **Automatic dark mode (optional based on settings):** if `auto_dark_enabled === "true"`, checks every minute whether the current time is between `auto_dark_start` (e.g., `21:30`) and `auto_dark_end` (e.g., `07:30`) and automatically applies dark theme (if the user has not manually overridden it in the session).

### 2. `src/components/AppShell.tsx` (`"use client"`)
iPad-first responsive design according to `DESIGN_SYSTEM.md`:
- **Left sidebar rail (visible at `lg:flex`, `w-20`):**
  - Links with `lucide-react` icon (`w-6 h-6`) + short label (`text-[11px] font-medium`) and minimum hit area `min-h-[56px]`:
    1. `/` — `Inicio` (`LayoutDashboard`)
    2. `/shopping` — `Compra` (`ShoppingCart`)
    3. `/recipes` — `Recetas` (`BookOpen`)
    4. `/meals` — `Menú` (`UtensilsCrossed`)
    5. `/pantry` — `Despensa` (`Refrigerator`)
    6. `/calendar` — `Agenda` (`CalendarDays`)
    7. `/chores` — `Tareas` (`CheckSquare`)
    8. `/notes` — `Notas` (`StickyNote`)
    9. `/settings` — `Ajustes` (`Settings`)
  - Clear visual active-route indicator (`usePathname()`).
- **Compact top header (`h-16`, fixed at top):**
  - Left: Current section title + compact live time (`HH:mm`, `.num-tabular`).
  - Right:
    - Reserved slot for active timers pill (will be wired up in Task 05).
    - Ambient Mode button (`MoonStar` / `Monitor`).
    - Theme Toggle button (`Sun` / `Moon`, `min-h-[48px] min-w-[48px]`).
- **Fixed bottom bar (visible at `< lg`, `lg:hidden`):**
  - 5 tabs: `Inicio`, `Compra`, `Menú`, `Tareas`, and `Más` (opens a touch drawer/modal with `Recetas`, `Despensa`, `Agenda`, `Notas`, `Ajustes`).
  - Respect `pb-[env(safe-area-inset-bottom)]`.

### 3. Clean Placeholder Pages
Create each `page.tsx` (`/shopping`, `/recipes`, `/meals`, `/pantry`, `/calendar`, `/chores`, `/notes`, `/settings`) with a clean card displaying the section title so all navigation works without 404 errors.

## Acceptance Criteria
- [ ] All 9 routes navigate cleanly without 404s or hydration errors.
- [ ] The theme switcher toggles `html.dark` and persists across reloads.
- [ ] At viewport >= 1024px the sidebar rail is shown; at < 1024px the bottom bar + "Más" menu is shown.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
