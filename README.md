# CasaHub (`casa-hub`) — Home & Kitchen Dashboard for iPad

**CasaHub** is a self-hosted web application designed specifically for an **iPad in the kitchen** (and accessible from any device on your private home network, e.g. `http://192.168.1.100:3070`).

## Preview

![CasaHub Dashboard Preview](docs/images/dashboard-preview.jpg)

It centralizes daily household management, inspired by the best home-dashboard apps:

| Inspiration | What CasaHub Implements |
| :--- | :--- |
| **Skylight Calendar** | Color-coded family calendar, touch-friendly weekly/daily views, meal planning, and shared lists. |
| **Hearth Display** | Daily routines (morning/night), frictionless one-tap household chores, and reduced mental load. |
| **DAKboard** | At-a-glance home screen (large clock, local weather, today's menu, upcoming events) + ambient/screensaver mode. |
| **Mealie** | Recipe book with URL importer (`JSON-LD`), serving scaler, weekly planner with one-tap shopping list export, and **Cooking Mode** (large text, screen wake lock). |
| **Bring! / AnyList** | Shopping list grouped by supermarket aisles, frequent-item chips, and quick check-off. |
| **Grocy (Lite)** | Lightweight pantry/fridge/freezer tracker with visual expiry alerts and one-tap move to shopping list. |

---

## Self-Hosting Requirements

### Core Requirements (Minimal Setup)
- **Host:** Linux / NAS / Raspberry Pi / macOS / Windows with **Docker** and **Docker Compose v2** (or **Node.js 22+** with native C/C++ build tools for `better-sqlite3` if running without Docker).
- **Storage:** Persistent host directory for the SQLite database (`CASAHUB_DATA_PATH`, defaults to `./data`), writable by `UID 1001` / `GID 1001` (`nextjs` container user).
- **Network & Ports:**
  - Port **`3070`** (configurable via `CASAHUB_HOST_PORT`) exposed on your private home LAN (CasaHub has no login screen by design; `/settings` supports an optional 4-digit PIN).
  - External Docker network `services_network` (`docker network create services_network`) when using the default `docker-compose.yml`, or remove the `external: true` network block for standalone deployments.
- **Browser / Client:** Modern browser; optimized for **iPadOS Safari** (Add to Home Screen PWA).

### Optional Integrations (No API Keys Required for Core Features)
- **Weather:** Uses Open-Meteo (free, no API key required).
- **Mealie (Recipe Sync):** Optional `mealie` container included in `docker-compose.yml` (port `9925`, `./mealie-data`), configured via `/settings` or `MEALIE_URL` / `MEALIE_API_TOKEN`.
- **Ollama (AI Shopping Optimizer & Smart Recipe Import):** Optional `OLLAMA_URL` and `OLLAMA_MODEL` (defaults to `http://ollama:11434` and `qwen2.5:3b`).
- **Google Calendar & Tasks:** Optional OAuth2 `client_id` and `client_secret` configured in `/settings`.
- **iCal Feeds:** Any private read-only `.ics` URL (Google Calendar, Apple iCloud).

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, `output: "standalone"`) + React 19 + TypeScript 5.7
- **Styling:** Tailwind CSS 3.4 (`darkMode: "class"`) + `lucide-react`
- **Database:** Embedded SQLite (`better-sqlite3`, WAL mode) + Drizzle ORM (`drizzle-orm`)
- **Tests:** Vitest + `@testing-library/react` + `happy-dom`
- **Deployment:** Docker (`node:22-alpine` multi-stage) on NAS (`192.168.1.100:3070`) with persistent volume at `/GonData/casa-hub/db/casahub.db`

---

## How to Execute This Plan with Lightweight Models

This repository is structured so smaller/cost-efficient models can implement the entire application **task by task** without losing context:

1. **Read the 3 core documents first** (read-only, single source of truth):
   - [`AGENTS.md`](./AGENTS.md) — Mandatory execution rules, commands, and constraints.
   - [`ARCHITECTURE.md`](./ARCHITECTURE.md) — Folder structure, exact SQLite/Drizzle schema, and API contracts.
   - [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) — iPad-first design system, Light/Dark themes, and touch ergonomics.
2. **Check [`TASKS_INDEX.md`](./TASKS_INDEX.md)** to find the next pending `[ ]` task.
3. **Execute ONE task at a time** by reading its spec in `tasks/XX-name.md`.
4. **Validate** with `npm run build` and `npm test`, mark `[x]` in `TASKS_INDEX.md`, and commit.

---

## Private Network Access (iPad)

Once Phase 5 (Task 16) is complete:
1. Open Safari on the iPad and navigate to `http://192.168.1.100:3070` (or your local Caddy domain).
2. Tap **Share → Add to Home Screen**.
3. Launching the icon from the iPad home screen opens CasaHub full-screen (PWA without Safari chrome).
