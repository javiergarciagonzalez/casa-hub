# Tarea 03: AppContext, Layout iPad (`AppShell`) y Rutas Base

## Objetivo
Crear el contexto global de interfaz (`AppContext`), el shell de navegación optimizado para iPad (`AppShell` con rail lateral en horizontal y barra inferior en vertical/móvil + cabecera de estado) y las páginas iniciales para todas las rutas de la app.

## Dependencias
- Tareas 01 y 02 completadas.

## Archivos a crear / modificar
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

## Especificación detallada

### 1. `src/context/AppContext.tsx` (`"use client"`)
Gestionar estado global de la app:
- `theme`: `"light" | "dark"` persistido en `localStorage.getItem("casahub_theme")` y sincronizado con `document.documentElement.classList.toggle("dark", theme === "dark")`.
- `toggleTheme()`: alterna entre claro y oscuro.
- `members`: lista cargada desde `GET /api/members` + función `refreshMembers()`.
- `activeMemberId`: `number | null` (`null` = "Toda la casa").
- `isAmbientMode`: `boolean` + `setAmbientMode(bool)` (se usará en la Tarea 14).
- `settings`: mapa `Record<string, string>` cargado desde `GET /api/settings` + `refreshSettings()`.
- **Modo oscuro automático (opcional según settings):** si `auto_dark_enabled === "true"`, comprueba cada minuto si la hora actual está entre `auto_dark_start` (ej. `21:30`) y `auto_dark_end` (ej. `07:30`) y aplica tema oscuro automáticamente (si el usuario no lo ha forzado manualmente en la sesión).

### 2. `src/components/AppShell.tsx` (`"use client"`)
Diseño responsive iPad-first según `DESIGN_SYSTEM.md`:
- **Rail lateral izquierdo (visible en `lg:flex`, `w-20`):**
  - Enlaces con icono `lucide-react` (`w-6 h-6`) + texto corto (`text-[11px] font-medium`) y área mínima `min-h-[56px]`:
    1. `/` — `Inicio` (`LayoutDashboard`)
    2. `/shopping` — `Compra` (`ShoppingCart`)
    3. `/recipes` — `Recetas` (`BookOpen`)
    4. `/meals` — `Menú` (`UtensilsCrossed`)
    5. `/pantry` — `Despensa` (`Refrigerator`)
    6. `/calendar` — `Agenda` (`CalendarDays`)
    7. `/chores` — `Tareas` (`CheckSquare`)
    8. `/notes` — `Notas` (`StickyNote`)
    9. `/settings` — `Ajustes` (`Settings`)
  - Indicador visual claro de ruta activa (`usePathname()`).
- **Cabecera superior compacta (`h-16`, fija arriba):**
  - Izquierda: Título de la sección actual + hora actual compacta en vivo (`HH:mm`, `.num-tabular`).
  - Derecha:
    - Slot reservado para pill de temporizadores activos (se conectará en la Tarea 05).
    - Botón de Modo Ambiente (`MoonStar` / `Monitor`).
    - Botón de Cambio de Tema (`Sun` / `Moon`, `min-h-[48px] min-w-[48px]`).
- **Barra inferior fija (visible en `< lg`, `lg:hidden`):**
  - 5 pestañas: `Inicio`, `Compra`, `Menú`, `Tareas`, y `Más` (abre un cajón/modal táctil con `Recetas`, `Despensa`, `Agenda`, `Notas`, `Ajustes`).
  - Respetar `pb-[env(safe-area-inset-bottom)]`.

### 3. Páginas placeholder limpias
Crear cada `page.tsx` (`/shopping`, `/recipes`, `/meals`, `/pantry`, `/calendar`, `/chores`, `/notes`, `/settings`) con una tarjeta limpia indicando el título de la sección para que toda la navegación funcione sin errores 404.

## Criterios de aceptación
- [ ] Todas las 9 rutas navegan correctamente sin 404 ni errores de hidratación.
- [ ] El selector de tema alterna `html.dark` y persiste al recargar.
- [ ] En viewport >= 1024px se muestra el rail lateral; en < 1024px se muestra la barra inferior + menú "Más".
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
