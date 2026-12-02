# DESIGN_SYSTEM.md — Visual Guide & iPad-First UI (`casa-hub`)

CasaHub inherits the clean visual language of **`moneyz`** (Light Mode in stone/white and Dark Mode in deep navy blue) adapted for **distance reading in the kitchen** and **100% touch usage on iPad**.

---

## 1. Color Palette (Identical to `moneyz`)

### Light Mode (`light`, default during daytime)
- **Main background:** `#fafaf9` (`bg-stone-50`)
- **Cards & panels:** `#ffffff` (`bg-white`) with `border-stone-200/80` border and subtle `shadow-sm`
- **Secondary surfaces:** `bg-slate-50` / `bg-stone-100`
- **Primary text:** `#1c1917` (`text-stone-900`)
- **Secondary text:** `text-stone-500` / `text-slate-600`
- **Primary CTA button:** `bg-stone-900 text-white`

### Dark Mode (`html.dark`, automatic at night in the kitchen)
Configured in `src/app/globals.css` with `html.dark` overrides:
- **Main background:** `#060b19` (Midnight Navy)
- **Cards / Modals / Header:** `#0f1b33` (Deep Navy)
- **Nested surfaces:** `#0a1326`
- **Pills / secondary buttons:** `#162647`
- **Borders:** `#1e3358`
- **Secondary accent:** `#5B8FB9` (Steel Blue)
- **Primary CTA button:** `#B6EADA` (Mint Aqua) with `#060b19` text
- **Primary text:** `#f4fbf9`, secondary `#9bb3cc`

> **Critical rule:** Never use light pastel backgrounds (`bg-amber-50`, `bg-rose-50`, `bg-emerald-50`) without adding their dark-mode counterpart (`dark:bg-amber-950/40 dark:text-amber-200` or a rule in `globals.css`).

---

## 2. iPad Ergonomics (Landscape & Portrait)

The primary device is an **iPad on the kitchen counter or wall**:

- **iPad Landscape (`>= 1024px`, `lg:`):**
  - **Fixed left navigation rail (`w-20` / `80px`):** large icons with short labels below (`Inicio`, `Compra`, `Recetas`, `Menú`, `Despensa`, `Agenda`, `Tareas`, `Notas`, `Ajustes`).
  - **Compact top bar (`h-16`):** live clock + date, current weather pill, active timers pill (opens timers drawer), theme toggle (Sun/Moon), and Ambient Mode button.
  - **Main content:** 12-column Bento Grid with smooth vertical scroll and generous padding (`p-5 lg:p-6`).
- **iPad Portrait & Mobile (`< 1024px`):**
  - **Fixed bottom bar (`h-16` + `env(safe-area-inset-bottom)`):** 5 primary shortcuts (`Inicio`, `Compra`, `Menú`, `Tareas`, `Más`) with a menu/sheet for the remaining sections.
- **Touch Targets:**
  - Every interactive element: minimum `48px × 48px` (`min-h-[48px]`).
  - Checkboxes in Shopping List and Chores: the entire row must be clickable, not just the checkbox square.
  - `+` / `-` buttons in Pantry and Recipe Scaler: `w-12 h-12 rounded-xl`.
- **Distance Readability:**
  - Main clock: `text-5xl lg:text-6xl font-bold num-tabular`.
  - Card titles: `text-lg font-semibold`.
  - Ingredients and steps in **Cooking Mode**: `text-xl lg:text-2xl leading-relaxed`.
  - Use `.num-tabular` (`font-variant-numeric: tabular-nums`) on clocks, timers, temperatures, and quantities.

---

## 3. Member & Status Palette

- **Suggested member colors:**
  - Gon: `#3b82f6` (Blue)
  - Pareja: `#10b981` (Emerald)
  - Neo 🐶: `#f59e0b` (Amber)
  - Toda la casa: `#64748b` (Slate)
- **Expiry statuses (Pantry):**
  - Expired or today: red (`bg-rose-500/15 text-rose-700 dark:text-rose-300`)
  - 1–3 days: amber (`bg-amber-500/15 text-amber-700 dark:text-amber-300`)
  - > 3 days: green/neutral (`bg-emerald-500/15 text-emerald-700 dark:text-emerald-300`)

---

## 4. PWA Details for iPadOS Safari

- `public/manifest.json` with `display: "standalone"`, `orientation: "any"`, `background_color: "#060b19"`, `theme_color: "#060b19"`.
- In `src/app/layout.tsx`:
  - `appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "CasaHub" }`
  - `viewport: { width: "device-width", initialScale: 1, viewportFit: "cover" }`
- `touch-action: manipulation` on buttons to eliminate the 300ms tap delay in iOS/iPadOS Safari.
