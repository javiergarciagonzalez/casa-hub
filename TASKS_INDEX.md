# TASKS_INDEX.md — Plan Maestro de Tareas (`casa-hub`)

Lista ordenada de **16 tareas atómicas** diseñadas para ser ejecutadas secuencialmente por modelos más sencillos. Cada tarea tiene su especificación completa en `tasks/XX-*.md`.

> **Regla:** No marques `[x]` hasta que `npm run build` y `npm test` pasen con código `0` y todos los criterios de aceptación de la tarea estén verificados.

---

## Fase 1: Base, Stack y Layout iPad

- [x] **Tarea 01** — [`tasks/01-project-scaffold.md`](./tasks/01-project-scaffold.md)
  - Scaffold Next.js 15 + React 19 + TS + Tailwind 3.4 + Drizzle + `better-sqlite3` + Vitest + `globals.css` (Light/Dark) + `/api/health` + PWA manifest.
  - *Dependencias:* Ninguna | *Complejidad:* Baja
- [x] **Tarea 02** — [`tasks/02-database-schema-and-seed.md`](./tasks/02-database-schema-and-seed.md)
  - Esquema completo en `src/db/schema.ts`, inicialización WAL idempotente + datos semilla en `src/db/index.ts`, repositorios base (`settings`, `members`) y tests unitarios.
  - *Dependencias:* Tarea 01 | *Complejidad:* Media
- [x] **Tarea 03** — [`tasks/03-ipad-shell-and-navigation.md`](./tasks/03-ipad-shell-and-navigation.md)
  - `AppContext` (tema, modo noche automático, miembro activo, modo ambiente), `AppShell` (rail lateral iPad + barra inferior móvil + cabecera) y páginas placeholder.
  - *Dependencias:* Tarea 01, 02 | *Complejidad:* Baja-Media

## Fase 2: Widgets del Dashboard Principal (DAKboard + Skylight)

- [x] **Tarea 04** — [`tasks/04-weather-and-clock-widget.md`](./tasks/04-weather-and-clock-widget.md)
  - Cliente Open-Meteo sin API key con caché en servidor (`/api/weather`) + componente `WeatherClockCard` (reloj grande en vivo, fecha en español, tiempo actual y previsión 5 días).
  - *Dependencias:* Tarea 02, 03 | *Complejidad:* Baja-Media
- [x] **Tarea 05** — [`tasks/05-kitchen-timers-engine.md`](./tasks/05-kitchen-timers-engine.md)
  - Motor global de temporizadores de cocina (`TimerContext` con persistencia `localStorage`, alarma sonora Web Audio API, Screen Wake Lock) + barra/drawer accesible desde cualquier pantalla.
  - *Dependencias:* Tarea 03 | *Complejidad:* Media
- [x] **Tarea 06** — [`tasks/06-home-dashboard-overview.md`](./tasks/06-home-dashboard-overview.md)
  - Endpoint agregado `GET /api/dashboard` y Bento Grid principal (`/`) con reloj/tiempo, menú de hoy, agenda 48h, tareas del día, resumen compra, alertas de caducidad y notas fijadas.
  - *Dependencias:* Tarea 02, 03, 04, 05 | *Complejidad:* Media

## Fase 3: Cocina Inteligente (Mealie + Bring! + Grocy Lite)

- [x] **Tarea 07** — [`tasks/07-shopping-list-module.md`](./tasks/07-shopping-list-module.md)
  - Lista de la compra (`/shopping`) agrupada por pasillos, chips de habituales en 1 toque, tachado rápido, limpiar comprados, API completa y tests.
  - *Dependencias:* Tarea 02, 03 | *Complejidad:* Baja-Media
- [x] **Tarea 08** — [`tasks/08-recipes-and-cooking-mode.md`](./tasks/08-recipes-and-cooking-mode.md)
  - Recetario (`/recipes`), importador de recetas desde URL (`JSON-LD` en `/api/recipes/import`), escalador de raciones y **Modo Cocina** a pantalla completa con Wake Lock y timers integrados.
  - *Dependencias:* Tarea 02, 03, 05 | *Complejidad:* Media-Alta
- [x] **Tarea 09** — [`tasks/09-weekly-meal-planner.md`](./tasks/09-weekly-meal-planner.md)
  - Planificador semanal (`/meals`) Lunes–Domingo (Desayuno/Comida/Cena), asignación de receta o texto libre, copiar semana anterior y botón **"Enviar ingredientes a la lista de compra"**.
  - *Dependencias:* Tarea 07, 08 | *Complejidad:* Media
- [x] **Tarea 10** — [`tasks/10-pantry-and-expiry-tracker.md`](./tasks/10-pantry-and-expiry-tracker.md)
  - Despensa, Nevera y Congelador (`/pantry`) con badges de caducidad próxima, ajuste rápido `+/-` y botón en 1 toque para enviar a la lista de la compra.
  - *Dependencias:* Tarea 07 | *Complejidad:* Baja-Media

## Fase 4: Organización del Hogar y Familia (Skylight + Hearth)

- [ ] **Tarea 11** — [`tasks/11-family-calendar-and-ical.md`](./tasks/11-family-calendar-and-ical.md)
  - Calendario familiar (`/calendar`) con vistas Día/Semana/Mes, eventos por miembro y sincronización de feeds externos `.ics` (Google/Apple iCloud) cacheados en servidor.
  - *Dependencias:* Tarea 02, 03 | *Complejidad:* Media-Alta
- [ ] **Tarea 12** — [`tasks/12-chores-and-routines.md`](./tasks/12-chores-and-routines.md)
  - Tareas y rutinas (`/chores`) estilo Hearth Display (Mañana/Noche/Semanal/Mascota Neo 🐶), rachas, historial y completado en 1 toque.
  - *Dependencias:* Tarea 02, 03 | *Complejidad:* Baja-Media
- [ ] **Tarea 13** — [`tasks/13-noticeboard-and-home-info.md`](./tasks/13-noticeboard-and-home-info.md)
  - Tablón de notas adhesivas (`/notes`) con fijado al inicio + panel "Datos útiles de casa" (Wi-Fi con QR SVG puro, teléfonos útiles/veterinario, calendario de basuras).
  - *Dependencias:* Tarea 02, 03 | *Complejidad:* Baja-Media

## Fase 5: Pulido iPad, Ajustes y Despliegue NAS

- [ ] **Tarea 14** — [`tasks/14-ambient-screensaver-and-settings.md`](./tasks/14-ambient-screensaver-and-settings.md)
  - Página de Ajustes (`/settings`: miembros, ubicación tiempo, feeds iCal, horario modo oscuro automático, PIN opcional) + **Modo Ambiente/Salvapantallas** por inactividad.
  - *Dependencias:* Tarea 03, 04, 11 | *Complejidad:* Media
- [ ] **Tarea 15** — [`tasks/15-ipad-pwa-offline-and-polish.md`](./tasks/15-ipad-pwa-offline-and-polish.md)
  - Iconos PWA, pulido responsive iPad landscape/portrait, manejo de estados vacíos/carga/error y suite de tests de integración en Vitest.
  - *Dependencias:* Tareas 01–14 | *Complejidad:* Baja-Media
- [ ] **Tarea 16** — [`tasks/16-docker-and-nas-deployment.md`](./tasks/16-docker-and-nas-deployment.md)
  - `Dockerfile` multi-stage standalone (patrón `moneyz`), `docker-compose.yml` (puerto `3070`, volumen `/GonData/casa-hub/db`), `.env.example` y verificación de build Docker + guía de instalación en iPad.
  - *Dependencias:* Tarea 15 | *Complejidad:* Baja
