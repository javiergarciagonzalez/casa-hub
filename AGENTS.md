# AGENTS.md — Instrucciones para Agentes de Implementación (`casa-hub`)

Este documento define las **reglas estrictas** que cualquier agente o modelo (especialmente modelos rápidos/sencillos) debe seguir al ejecutar las tareas de [`tasks/`](./tasks/).

---

## 1. Protocolo de Ejecución de una Tarea

Antes de escribir una sola línea de código:

1. **Lee el archivo de tu tarea** en `tasks/XX-*.md`.
2. **Consulta `ARCHITECTURE.md`** para confirmar nombres exactos de tablas, columnas, rutas API y rutas de ficheros. **NO inventes nombres de columnas ni rutas distintas.**
3. **Consulta `DESIGN_SYSTEM.md`** para colores, tamaños táctiles (`min-h-[48px]`), modo claro y modo oscuro (`html.dark`).
4. **Implementa únicamente el alcance de la tarea actual.** No adelantes tareas futuras ni refactorices archivos no relacionados.
5. **Verifica obligatoriamente antes de terminar:**
   ```bash
   npm run build
   npm test
   ```
   *(A partir de la Tarea 01, ambos comandos deben terminar con código de salida `0` sin errores de TypeScript ni tests rotos).*
6. **Actualiza el progreso:** marca la tarea como completada `[x]` en `TASKS_INDEX.md`.
7. **Commit limpio en `main`:**
   ```bash
   git add -A
   git commit -m "feat(task-XX): <resumen breve en español>"
   ```

---

## 2. Reglas Técnicas Obligatorias (Stack `moneyz`)

### Next.js 15 & TypeScript
- Usar **App Router** (`src/app/...`).
- En rutas dinámicas de Next.js 15 (`src/app/api/.../[id]/route.ts`), recuerda que `params` es una `Promise`:
  ```ts
  export async function PATCH(
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) {
    const { id } = await context.params;
    ...
  }
  ```
- Configurar `next.config.ts` con `output: "standalone"` y `serverExternalPackages: ["better-sqlite3"]`.
- No usar `any` innecesarios; mantener TypeScript estricto limpio para que `npm run build` pase siempre.

### Base de Datos (SQLite + Drizzle ORM)
- La base de datos se inicializa en `src/db/index.ts` usando un singleton en `globalThis` (igual que `moneyz`), con:
  - `PRAGMA journal_mode = WAL;`
  - `PRAGMA busy_timeout = 5000;`
  - `PRAGMA foreign_keys = ON;`
- **NUNCA** borrar la base de datos existente. Toda tabla nueva se crea con `CREATE TABLE IF NOT EXISTS ...` y cualquier columna añadida posteriormente con `ALTER TABLE ...` dentro de un `try/catch`.
- Todas las consultas de escritura/lectura deben pasar por `src/lib/repos/*.ts` usando Drizzle ORM o sentencias parametrizadas. Nunca concatenar input de usuario en SQL.
- Para tests unitarios que usen SQLite, usar una base de datos en memoria (`":memory:"`) o un archivo temporal en `/tmp/casahub-test-*.db` limpiado al finalizar.

### UI & Ergonomía iPad
- **Táctil primero:** todo botón, checkbox o elemento clicable debe tener un área mínima de `48px × 48px` (`min-h-[48px] min-w-[48px]`).
- **Sin acciones exclusivas de `:hover`:** en un iPad no hay ratón. Acciones como editar o borrar deben ser siempre visibles o accesibles mediante un toque/modal.
- **Modo Claro y Modo Oscuro:** usar las clases base de `stone-*` / `white` / `slate-*` compatibles con el sistema `html.dark` de `src/app/globals.css` (heredado de `moneyz`). Evitar colores pastel sin contraste en modo oscuro.
- **Idioma de la interfaz:** 100% en **español** claro y natural.

### Seguridad y Red Privada
- La aplicación está pensada para ejecutarse exclusivamente en red privada doméstica (`192.168.1.100:3070`). No requiere pantalla de login para el uso diario en la cocina.
- Opcionalmente soporta un PIN numérico de 4 dígitos para proteger `/settings` (implementado en la Tarea 14).
- Las llamadas a servicios externos (Open-Meteo para el tiempo, feeds iCal `.ics`, importador de recetas por URL) se hacen **siempre desde Route Handlers del servidor** (`/api/...`), nunca directamente desde el navegador (evitando problemas de CORS) y validando que la URL sea `http://` o `https://`.

---

## 3. Qué NO Hacer

- **NO** añadas librerías externas pesadas sin que la tarea lo pida explícitamente. El stack está deliberadamente acotado.
- **NO** modifiques ni toques archivos fuera de `/home/gon/casa-hub` (especialmente nunca tocar `/GonData`, `/home/gon/moneyz`, ni otros servicios del NAS).
- **NO** dejes `TODO` críticos ni datos hardcodeados en la UI cuando la tarea especifica conexión con `/api/...` y SQLite.
- **NO** hagas commit si `npm run build` o `npm test` fallan.
