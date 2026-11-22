# Tarea 14: Ajustes (`/settings`) y Modo Ambiente / Salvapantallas iPad

## Objetivo
Construir la página completa de configuración de CasaHub (miembros del hogar, ubicación del tiempo, feeds iCal, horario de modo noche automático, Wi-Fi y PIN opcional de 4 dígitos) e implementar el **Modo Ambiente / Salvapantallas** que tras X minutos de inactividad atenúa la pantalla del iPad mostrando un reloj nocturno elegante, temperatura y próximo evento.

## Dependencias
- Tareas 03, 04 y 11 completadas.

## Archivos a crear / modificar
- `src/components/AmbientScreensaver.tsx`
- `src/components/AppShell.tsx` *(montar `AmbientScreensaver` y detector de inactividad)*
- `src/app/settings/page.tsx`

## Especificación detallada

### 1. `src/components/AmbientScreensaver.tsx` (`"use client"`)
Inspirado en **DAKboard / StandBy de Apple**:
- Se activa manualmente al pulsar el botón "Modo Ambiente" en la cabecera de `AppShell`, o automáticamente tras `ambient_idle_minutes` minutos sin interacción (`pointerdown`, `keydown`, `touchstart`) si `ambient_idle_minutes > 0`.
- Overlay `fixed inset-0 z-[100] bg-[#03060f] text-white`:
  - Reloj gigante centrado (`text-7xl md:text-9xl font-bold num-tabular`) con brillo suave por la noche.
  - Fecha en español + temperatura actual e icono del tiempo.
  - Próxima comida de hoy o próximo evento en una línea discreta inferior.
  - Desplazamiento sutil cada 2 minutos (±8px) para evitar quemado de pantalla en OLED/iPad.
  - **Tocar en cualquier punto** sale inmediatamente del modo ambiente.

### 2. Página `src/app/settings/page.tsx` (`"use client"`)
Si existe `settings_pin` configurado (4 dígitos), mostrar un teclado numérico táctil grande antes de desbloquear la edición en `/settings`.

Secciones en tarjetas limpias:
1. **Miembros del hogar:** listar, añadir, editar nombre/emoji/color/es-mascota y eliminar miembros (`/api/members`).
2. **Ubicación y Tiempo (Open-Meteo):** nombre de ciudad, latitud, longitud y botón **"Buscar ciudad"** (usa `https://geocoding-api.open-meteo.com/v1/search?name=...&count=5&language=es` desde un pequeño helper o fetch controlado para rellenar lat/lon sin escribir coordenadas a mano).
3. **Calendarios Externos (iCal `.ics`):** añadir/activar/desactivar/eliminar URLs `.ics` de Google Calendar o Apple iCloud (`/api/calendar/ical-feeds`), mostrando estado de última sincronización o error.
4. **Pantalla del iPad y Apariencia:**
   - Selector de tema (`Claro` / `Oscuro`).
   - Toggle **"Modo oscuro automático por horario"** + horas `auto_dark_start` y `auto_dark_end`.
   - Selector **"Activar Modo Ambiente tras inactividad"**: `Desactivado`, `5 min`, `10 min`, `15 min`, `30 min`.
5. **Wi-Fi de invitados:** `wifi_ssid`, `wifi_password`, `wifi_security` (`WPA`, `WEP`, `nopass`).
6. **Seguridad (PIN opcional para Ajustes):** activar/cambiar/quitar PIN de 4 dígitos (se guarda solo para evitar cambios accidentales en la cocina).

## Criterios de aceptación
- [ ] Todos los ajustes persisten en SQLite (`settings`, `members`, `ical_feeds`) y actualizan `AppContext`.
- [ ] El Modo Ambiente se activa manualmente y por inactividad, y se cierra con un solo toque.
- [ ] El PIN opcional bloquea `/settings` con teclado numérico táctil cuando está definido.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
