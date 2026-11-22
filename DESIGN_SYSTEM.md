# DESIGN_SYSTEM.md — Guía Visual e Interfaz iPad-First (`casa-hub`)

CasaHub hereda el lenguaje visual limpio de **`moneyz`** (Modo Claro en piedra/blanco y Modo Oscuro en azul marino profundo) adaptado para **lectura a distancia en la cocina** y **uso 100% táctil en iPad**.

---

## 1. Paleta de Colores (Idéntica a `moneyz`)

### Modo Claro (`light`, por defecto de día)
- **Fondo principal:** `#fafaf9` (`bg-stone-50`)
- **Tarjetas y paneles:** `#ffffff` (`bg-white`) con borde `border-stone-200/80` y sombra sutil `shadow-sm`
- **Superficies secundarias:** `bg-slate-50` / `bg-stone-100`
- **Texto principal:** `#1c1917` (`text-stone-900`)
- **Texto secundario:** `text-stone-500` / `text-slate-600`
- **Botón CTA primario:** `bg-stone-900 text-white`

### Modo Oscuro (`html.dark`, automático de noche en la cocina)
Configurado en `src/app/globals.css` con overrides `html.dark`:
- **Fondo principal:** `#060b19` (Midnight Navy)
- **Tarjetas / Modales / Cabecera:** `#0f1b33` (Deep Navy)
- **Superficies anidadas:** `#0a1326`
- **Pills / botones secundarios:** `#162647`
- **Bordes:** `#1e3358`
- **Acento secundario:** `#5B8FB9` (Steel Blue)
- **Botón CTA primario:** `#B6EADA` (Mint Aqua) con texto `#060b19`
- **Texto principal:** `#f4fbf9`, secundario `#9bb3cc`

> **Regla crítica:** Nunca uses fondos pastel claros (`bg-amber-50`, `bg-rose-50`, `bg-emerald-50`) sin añadir su correspondiente versión oscura (`dark:bg-amber-950/40 dark:text-amber-200` o regla en `globals.css`).

---

## 2. Ergonomía iPad (Landscape & Portrait)

El dispositivo principal es un **iPad en la encimera o pared de la cocina**:

- **iPad Landscape (`>= 1024px`, `lg:`):**
  - **Rail de navegación lateral fijo a la izquierda (`w-20` / `80px`):** iconos grandes con etiqueta corta debajo (`Inicio`, `Compra`, `Recetas`, `Menú`, `Despensa`, `Agenda`, `Tareas`, `Notas`, `Ajustes`).
  - **Barra superior compacta (`h-16`):** reloj en vivo + fecha, pill de tiempo actual, pill de temporizadores activos (abre drawer de timers), selector de tema (Sol/Luna) y botón de Modo Reposo.
  - **Contenido principal:** Bento Grid de 12 columnas con scroll vertical suave y padding generoso (`p-5 lg:p-6`).
- **iPad Portrait y Móvil (`< 1024px`):**
  - **Barra inferior fija (`h-16` + `env(safe-area-inset-bottom)`):** 5 accesos principales (`Inicio`, `Compra`, `Menú`, `Tareas`, `Más`) con menú/hoja para el resto de secciones.
- **Objetivos táctiles (Touch Targets):**
  - Todo elemento interactivo: mínimo `48px × 48px` (`min-h-[48px]`).
  - Checkboxes en Lista de la Compra y Tareas: toda la fila debe ser clicable, no solo el cuadradito.
  - Botones de `+` / `-` en Despensa y Escalador de Recetas: `w-12 h-12 rounded-xl`.
- **Legibilidad a distancia:**
  - Reloj principal: `text-5xl lg:text-6xl font-bold num-tabular`.
  - Títulos de tarjetas: `text-lg font-semibold`.
  - Texto de ingredientes y pasos en **Modo Cocina**: `text-xl lg:text-2xl leading-relaxed`.
  - Usar `.num-tabular` (`font-variant-numeric: tabular-nums`) en relojes, temporizadores, temperaturas y cantidades.

---

## 3. Paleta de Miembros y Estados

- **Colores sugeridos de miembros:**
  - Gon: `#3b82f6` (Azul)
  - Pareja: `#10b981` (Esmeralda)
  - Neo 🐶: `#f59e0b` (Ámbar)
  - Toda la casa: `#64748b` (Pizarra)
- **Estados de caducidad (Despensa):**
  - Caducado o hoy: rojo (`bg-rose-500/15 text-rose-700 dark:text-rose-300`)
  - 1–3 días: ámbar (`bg-amber-500/15 text-amber-700 dark:text-amber-300`)
  - > 3 días: verde/neutro (`bg-emerald-500/15 text-emerald-700 dark:text-emerald-300`)

---

## 4. Detalles PWA para Safari en iPadOS

- `public/manifest.json` con `display: "standalone"`, `orientation: "any"`, `background_color: "#060b19"`, `theme_color: "#060b19"`.
- En `src/app/layout.tsx`:
  - `appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "CasaHub" }`
  - `viewport: { width: "device-width", initialScale: 1, viewportFit: "cover" }`
- `touch-action: manipulation` en botones para eliminar el retraso de 300ms en Safari iOS/iPadOS.
