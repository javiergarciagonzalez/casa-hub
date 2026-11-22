# Tarea 01: Scaffold del Proyecto (Stack `moneyz`)

## Objetivo
Inicializar el proyecto Next.js 15 + React 19 + TypeScript + Tailwind CSS 3.4 + Drizzle ORM + `better-sqlite3` + Vitest replicando exactamente el stack y sistema de temas de `moneyz`, con endpoint `/api/health` y configuración PWA para iPad.

## Dependencias
Ninguna (primera tarea del repositorio).

## Archivos a crear / modificar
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

## Especificación detallada

### 1. `package.json`
Usar versiones compatibles con `moneyz`:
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
  - `happy-dom`: `^17.0.0` (o `^20.0.0`)
  - `@testing-library/react`: `^16.3.0`
  - `@testing-library/jest-dom`: `^6.6.3`
- `scripts`:
  - `"dev": "next dev"`
  - `"build": "next build"`
  - `"start": "next start"`
  - `"test": "vitest run"`
  - `"test:watch": "vitest"`

Ejecutar `npm install` tras crear `package.json`.

### 2. Configuraciones
- `next.config.ts`:
  ```ts
  import type { NextConfig } from "next";
  const nextConfig: NextConfig = {
    output: "standalone",
    serverExternalPackages: ["better-sqlite3"],
  };
  export default nextConfig;
  ```
- `tailwind.config.ts`: `darkMode: "class"`, `content` apuntando a `./src/**/*.{js,ts,jsx,tsx,mdx}`.
- `tsconfig.json`: configuración estándar Next.js 15 con path alias `"@/*": ["./src/*"]`.
- `vitest.config.ts`: entorno `node` por defecto (con alias `@` -> `./src`).
- `.gitignore`: ignorar `node_modules/`, `.next/`, `data/`, `*.db`, `*.db-wal`, `*.db-shm`, `.env`, `.env.local`.

### 3. `src/app/globals.css`
Implementar el sistema visual de `DESIGN_SYSTEM.md`:
- Variables `:root` (`--background: #fafaf9`, `--foreground: #1c1917`).
- Clases utilitarias `.num-tabular` y `.no-scrollbar`.
- `button, a { touch-action: manipulation; }`.
- Bloque completo `html.dark` con la paleta azul marino profundo de `moneyz`:
  - Fondo `#060b19`, tarjetas `#0f1b33`, secundarias `#0a1326`, pills `#162647`, bordes `#1e3358`, CTA `#B6EADA` con texto `#060b19`.

### 4. `public/manifest.json` y `src/app/layout.tsx`
- `manifest.json` con `name: "CasaHub"`, `short_name: "CasaHub"`, `display: "standalone"`, `start_url: "/"`, `background_color: "#060b19"`, `theme_color: "#060b19"`.
- `layout.tsx` con `lang="es"`, metadatos `appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "CasaHub" }` y `viewport: { width: "device-width", initialScale: 1, viewportFit: "cover" }`.

### 5. `src/app/api/health/route.ts`
- `GET` devuelve `200` con `{ status: "ok", app: "casa-hub", timestamp: new Date().toISOString() }`.
- Crear un test básico en `src/app/api/health/__tests__/health.test.ts` que invoque `GET()` y verifique `status === 200` y `body.status === "ok"`.

## Criterios de aceptación
- [ ] `npm install` instala todas las dependencias sin errores.
- [ ] `npm run build` compila en modo `standalone` sin errores de TypeScript.
- [ ] `npm test` ejecuta y pasa el test de `/api/health`.
- [ ] `public/manifest.json` es JSON válido.

## Verificación
```bash
npm install && npm run build && npm test
```
