# Tarea 13: Tablón de Notas y Datos Útiles de Casa (`/notes`)

## Objetivo
Implementar el tablón familiar de notas adhesivas (con soporte de fijado en el dashboard principal) junto con una tarjeta fija de **"Datos útiles de casa"**: acceso rápido al Wi-Fi con código QR SVG local (sin servicios externos), teléfonos importantes (veterinario, urgencias, mantenimiento) y recordatorio de recogida de basuras/reciclaje.

## Dependencias
- Tareas 02 y 03 completadas.

## Archivos a crear / modificar
- `src/lib/repos/notes.ts`
- `src/app/api/notes/route.ts`
- `src/app/api/notes/[id]/route.ts`
- `src/components/WifiQrCard.tsx`
- `src/app/notes/page.tsx`

## Especificación detallada

### 1. Repositorio y Endpoints
- `GET /api/notes`: devuelve todas las notas ordenadas por `is_pinned DESC, updated_at DESC`.
- `POST /api/notes`: crea nota (`title`, `content`, `color`, `is_pinned`, `author_member_id`).
- `PATCH /api/notes/[id]`: actualiza nota o alterna `is_pinned`.
- `DELETE /api/notes/[id]`: elimina nota.

### 2. `src/components/WifiQrCard.tsx` (`"use client"`)
- Lee `wifi_ssid`, `wifi_password`, `wifi_security` desde `AppContext.settings`.
- Muestra el nombre de la red Wi-Fi, botón táctil para mostrar/ocultar la contraseña y botón para abrir un modal grande **"Wi-Fi para invitados"** (texto enorme legible desde lejos + cadena `WIFI:T:<sec>;S:<ssid>;P:<pass>;;`).
- Si deseas renderizar un código QR real sin dependencias externas pesadas, puedes instalar una librería diminuta y sin dependencias como `qrcode` (`npm install qrcode @types/qrcode`) para generar el `<svg>` o data-URL 100% en cliente/local (nunca enviar la contraseña del Wi-Fi a APIs externas de QR!).

### 3. Datos Útiles de Casa (persistidos en `settings`)
- **Teléfonos / Contactos útiles (`home_contacts_json`):** array editable de `{ name, role, phone, notes }` (ej. Veterinario Neo, Urgencias 112, Administrador finca, Fontanero). Edición inline limpia que guarda en `PATCH /api/settings`.
- **Reciclaje / Basura (`trash_schedule_json`):** lista breve editable de días/contenedores o notas rápidas del edificio.

### 4. UI en `src/app/notes/page.tsx` (`"use client"`)
- Layout de 2 zonas en iPad landscape:
  - **Izquierda (2/3):** Tablón de notas adhesivas en cuadrícula (`amber`, `sky`, `emerald`, `rose`, `slate` con soporte completo para `html.dark`!). Botón grande `"+ Nueva nota"`, botón de chincheta (`Pin`) para fijar/desfijar en el dashboard `/`, editar y borrar.
  - **Derecha (1/3):** Panel "Información de casa" con `WifiQrCard`, tarjeta de Contactos útiles y tarjeta de Basura/Reciclaje.

## Criterios de aceptación
- [ ] Crear, editar, fijar/desfijar y borrar notas funciona y las notas fijadas aparecen en `/` (`PinnedNotesCard`).
- [ ] El Wi-Fi QR funciona 100% offline/local sin llamar a ningún servidor externo.
- [ ] Los contactos útiles se guardan y recuperan de `settings`.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
