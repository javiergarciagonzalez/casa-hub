# AGENTS.md — Implementation Agent Guidelines (`casa-hub`)

This document defines the **strict rules** that any agent or model (especially fast/lightweight models) must follow when executing tasks in [`tasks/`](./tasks/).

---

## 1. Task Execution Protocol

Before writing a single line of code:

1. **Read your task file** in `tasks/XX-*.md`.
2. **Check `ARCHITECTURE.md`** to confirm exact table names, column names, API routes, and file paths. **DO NOT invent different column names or routes.**
3. **Check `DESIGN_SYSTEM.md`** for colors, touch target sizes (`min-h-[48px]`), light mode, and dark mode (`html.dark`).
4. **Implement only the scope of the current task.** Do not jump ahead to future tasks or refactor unrelated files.
5. **Always verify before finishing:**
   ```bash
   npm run build
   npm test
   ```
   *(Starting from Task 01, both commands must exit with code `0` with no TypeScript errors or failing tests).*
6. **Update progress:** mark the task as completed `[x]` in `TASKS_INDEX.md`.
7. **Clean commit on `main`:**
   ```bash
   git add -A
   git commit -m "feat(task-XX): <brief summary in English>"
   ```

---

## 2. Mandatory Technical Rules (`moneyz` Stack)

### Next.js 15 & TypeScript
- Use **App Router** (`src/app/...`).
- In Next.js 15 dynamic routes (`src/app/api/.../[id]/route.ts`), remember that `params` is a `Promise`:
  ```ts
  export async function PATCH(
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) {
    const { id } = await context.params;
    ...
  }
  ```
- Configure `next.config.ts` with `output: "standalone"` and `serverExternalPackages: ["better-sqlite3"]`.
- Avoid unnecessary `any`; keep strict TypeScript clean so `npm run build` always passes.

### Database (SQLite + Drizzle ORM)
- The database is initialized in `src/db/index.ts` using a `globalThis` singleton (same as `moneyz`), with:
  - `PRAGMA journal_mode = WAL;`
  - `PRAGMA busy_timeout = 5000;`
  - `PRAGMA foreign_keys = ON;`
- **NEVER** delete the existing database. Any new table is created with `CREATE TABLE IF NOT EXISTS ...` and any later column addition uses `ALTER TABLE ...` inside a `try/catch`.
- All read/write queries must go through `src/lib/repos/*.ts` using Drizzle ORM or parameterized statements. Never concatenate user input into SQL.
- For unit tests using SQLite, use an in-memory database (`":memory:"`) or a temporary file under `/tmp/casahub-test-*.db` cleaned up on teardown.

### UI & iPad Ergonomics
- **Touch-first:** every button, checkbox, or clickable element must have a minimum hit area of `48px × 48px` (`min-h-[48px] min-w-[48px]`).
- **No `:hover`-only actions:** there is no mouse on an iPad. Actions like edit or delete must always be visible or accessible via tap/modal.
- **Light & Dark Mode:** use base `stone-*` / `white` / `slate-*` classes compatible with the `html.dark` system in `src/app/globals.css` (inherited from `moneyz`). Avoid low-contrast pastel colors in dark mode.
- **UI Language:** 100% clear, natural **Spanish** (for household users).

### Security & Private Network
- The app is designed to run exclusively on a private home network (`192.168.1.100:3070`). It does not require a login screen for daily kitchen use.
- Optionally supports a 4-digit numeric PIN to protect `/settings` (implemented in Task 14).
- Calls to external services (Open-Meteo for weather, `.ics` iCal feeds, recipe URL importer) are **always made from server Route Handlers** (`/api/...`), never directly from the browser (avoiding CORS issues) and validating that the URL uses `http://` or `https://`.

---

## 3. What NOT to Do

- **DO NOT** add heavy external libraries unless explicitly requested by the task. The stack is intentionally lean.
- **DO NOT** modify or touch files outside `/home/gon/casa-hub` (especially never touch `/GonData`, `/home/gon/moneyz`, or other NAS services).
- **DO NOT** leave critical `TODO`s or hardcoded UI data when the task specifies `/api/...` and SQLite integration.
- **DO NOT** commit if `npm run build` or `npm test` fails.
