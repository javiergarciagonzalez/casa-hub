# CasaHub (`casa-hub`) — Dashboard Doméstico y de Cocina para iPad

**CasaHub** es una aplicación web autoalojada diseñada específicamente para usarse en un **iPad en la cocina** (y accesible desde cualquier dispositivo de casa por red privada, ej. `http://192.168.1.100:3070`).

Centraliza la gestión diaria del hogar inspirándose en las mejores aplicaciones del mercado:

| Referente | Qué replicamos en CasaHub |
| :--- | :--- |
| **Skylight Calendar** | Calendario familiar codificado por colores, vista semanal/diaria táctil, planificación de comidas y listas compartidas. |
| **Hearth Display** | Rutinas diarias (mañana/noche), tareas del hogar con check rápido sin fricción y reducción de carga mental. |
| **DAKboard** | Pantalla principal "de un vistazo" (reloj grande, tiempo local, menú de hoy, próximos eventos) + modo reposo/ambiente. |
| **Mealie** | Recetario con importador desde URL (`JSON-LD`), escalador de raciones, planificador semanal con envío de ingredientes a la compra en 1 toque y **Modo Cocina** (texto grande, pantalla siempre encendida). |
| **Bring! / AnyList** | Lista de la compra agrupada por pasillos del supermercado, chips de productos frecuentes y tachado rápido. |
| **Grocy (Lite)** | Control ligero de despensa/nevera/congelador con alertas visuales de caducidad próxima y paso a lista de compra en 1 toque. |

---

## Stack Tecnológico (Idéntico a `moneyz`)

- **Framework:** Next.js 15 (App Router, `output: "standalone"`) + React 19 + TypeScript 5.7
- **Estilos:** Tailwind CSS 3.4 (`darkMode: "class"`) + `lucide-react`
- **Base de datos:** SQLite embebido (`better-sqlite3`, modo WAL) + Drizzle ORM (`drizzle-orm`)
- **Tests:** Vitest + `@testing-library/react` + `happy-dom`
- **Despliegue:** Docker (`node:22-alpine` multi-stage) en NAS (`192.168.1.100:3070`) con volumen persistente en `/GonData/casa-hub/db/casahub.db`

---

## Cómo ejecutar este plan con modelos más sencillos

Este repositorio está estructurado para que modelos más pequeños/económicos puedan implementar la aplicación completa **tarea a tarea** sin perder el contexto:

1. **Lee primero los 3 documentos base** (solo lectura, fuente única de verdad):
   - [`AGENTS.md`](./AGENTS.md) — Reglas obligatorias de ejecución, comandos y restricciones.
   - [`ARCHITECTURE.md`](./ARCHITECTURE.md) — Estructura de carpetas, esquema exacto de SQLite/Drizzle y contratos de API.
   - [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) — Sistema de diseño iPad-first, temas Claro/Oscuro y ergonomía táctil.
2. **Consulta [`TASKS_INDEX.md`](./TASKS_INDEX.md)** para ver la siguiente tarea pendiente `[ ]`.
3. **Ejecuta UNA sola tarea** leyendo su archivo en `tasks/XX-nombre.md`.
4. **Valida** con `npm run build` y `npm test`, marca `[x]` en `TASKS_INDEX.md` y haz commit.

---

## Acceso en Red Privada (iPad)

Una vez completada la Fase 5 (Tarea 16):
1. Abre Safari en el iPad y navega a `http://192.168.1.100:3070` (o el dominio local en Caddy).
2. Pulsa **Compartir → Añadir a pantalla de inicio**.
3. Al abrir el icono desde el escritorio del iPad, CasaHub se ejecutará a pantalla completa (PWA sin barra de Safari).
