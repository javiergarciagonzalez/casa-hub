# Task 01: Project Scaffold (`moneyz` Stack)

## Objective
Initialize the Next.js 15 + React 19 + TypeScript + Tailwind CSS 3.4 + Drizzle ORM + `better-sqlite3` + Vitest project replicating the exact stack and theme system of `moneyz`, with a `/api/health` endpoint and PWA configuration for iPad.

## Dependencies
None (first task in the repository).

## Files to Create / Modify
- `package.json`
- `tsconfig.json`
- `next.config.ts`
- `tailwind.config.ts`
- `postcss.config.mjs`
- `vitest.config.ts`
- `.gitignore`
- `public/manifest.json`
- `src/app/globals.css`
- `src/app/layout.tsx`
- `src/app/page.tsx`
- `src/app/api/health/route.ts`
- `src/app/api/health/__tests__/health.test.ts`

## Detailed Specification

### 1. `package.json`
Use versions compatible with `moneyz`:
- `dependencies`:
  - `next`: `^15.1.7`
  - `react`: `^19.0.0`
  - `react-dom`: `^19.0.0`
  - `better-sqlite3`: `^13.0.3`
  - `drizzle-orm`: `^0.39.3`
  - `lucide-react`: `^0.475.0`
  - `clsx`: `^2.1.1`
  - `tailwind-merge`: `^3.0.1`
- `devDependencies`:
  - `typescript`: `^5.7.3`
  - `@types/node`: `^22.13.4`
  - `@types/react`: `^19.0.8`
  - `@types/react-dom`: `^19.0.3`
  - `@types/better-sqlite3`: `^7.6.12`
  - `tailwindcss`: `^3.4.17`
  - `postcss`: `^8.4.49`
  - `autoprefixer`: `^10.4.20`
  - `vitest`: `^3.0.5`
  - `happy-dom`: `^17.0.0` (or `^20.0.0`)
  - `@testing-library/react`: `^16.3.0`
  - `@testing-library/jest-dom`: `^6.6.3`
- `scripts`:
  - `"dev": "next dev"`
  - `"build": "next build"`
  - `"start": "next start"`
  - `"test": "vitest run"`
  - `"test:watch": "vitest"`

Run `npm install` after creating `package.json`.

### 2. Configurations
- `next.config.ts`:
  ```ts
  import type { NextConfig } from "next";
  const nextConfig: NextConfig = {
    output: "standalone",
    serverExternalPackages: ["better-sqlite3"],
  };
  export default nextConfig;
  ```
- `tailwind.config.ts`: `darkMode: "class"`, `content` pointing to `./src/**/*.{js,ts,jsx,tsx,mdx}`.
- `tsconfig.json`: standard Next.js 15 configuration with path alias `"@/*": ["./src/*"]`.
- `vitest.config.ts`: `node` environment by default (with alias `@` -> `./src`).
- `.gitignore`: ignore `node_modules/`, `.next/`, `data/`, `*.db`, `*.db-wal`, `*.db-shm`, `.env`, `.env.local`.

### 3. `src/app/globals.css`
Implement the visual system from `DESIGN_SYSTEM.md`:
- `:root` variables (`--background: #fafaf9`, `--foreground: #1c1917`).
- Utility classes `.num-tabular` and `.no-scrollbar`.
- `button, a { touch-action: manipulation; }`.
- Full `html.dark` block with the deep navy-blue palette from `moneyz`:
  - Background `#060b19`, cards `#0f1b33`, secondary surfaces `#0a1326`, pills `#162647`, borders `#1e3358`, CTA `#B6EADA` with text `#060b19`.

### 4. `public/manifest.json` and `src/app/layout.tsx`
- `manifest.json` with `name: "CasaHub"`, `short_name: "CasaHub"`, `display: "standalone"`, `start_url: "/"`, `background_color: "#060b19"`, `theme_color: "#060b19"`.
- `layout.tsx` with `lang="es"`, metadata `appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "CasaHub" }` and `viewport: { width: "device-width", initialScale: 1, viewportFit: "cover" }`.

### 5. `src/app/api/health/route.ts`
- `GET` returns `200` with `{ status: "ok", app: "casa-hub", timestamp: new Date().toISOString() }`.
- Create a basic test in `src/app/api/health/__tests__/health.test.ts` that invokes `GET()` and verifies `status === 200` and `body.status === "ok"`.

## Acceptance Criteria
- [ ] `npm install` installs all dependencies without errors.
- [ ] `npm run build` compiles in `standalone` mode without TypeScript errors.
- [ ] `npm test` runs and passes the `/api/health` test.
- [ ] `public/manifest.json` is valid JSON.

## Verification
```bash
npm install && npm run build && npm test
```
