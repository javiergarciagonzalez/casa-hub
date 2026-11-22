# Tarea 16: Dockerización y Despliegue en NAS (Red Privada + iPad)

## Objetivo
Empaquetar CasaHub en Docker replicando exactamente el patrón multi-stage standalone de `moneyz`, dejar listo `docker-compose.yml` para el NAS (`192.168.1.100:3070`) con persistencia en `/GonData/casa-hub/db/casahub.db` y documentar la guía rápida de acceso desde el iPad.

## Dependencias
- Tarea 15 completada.

## Archivos a crear / modificar
- `Dockerfile`
- `.dockerignore`
- `docker-compose.yml`
- `.env.example`
- `DEPLOY.md`

## Especificación detallada

### 1. `Dockerfile` (Patrón idéntico a `moneyz`)
- 4 etapas sobre `node:22-alpine`:
  1. `base`: `apk add --no-cache libc6-compat python3 make g++` (necesario para `better-sqlite3`).
  2. `deps`: `COPY package.json package-lock.json* ./` + `RUN npm install`.
  3. `builder`: copia `node_modules` y código, `NEXT_TELEMETRY_DISABLED=1`, `RUN npm run build`.
  4. `runner`:
     - `ENV NODE_ENV=production PORT=3000 HOSTNAME="0.0.0.0" DATABASE_PATH=/app/data/casahub.db`
     - Usuario no-root `nextjs:nodejs` (UID/GID `1001`).
     - `mkdir -p /app/data && chown -R nextjs:nodejs /app/data`
     - Copia `public`, `.next/standalone` y `.next/static`.
     - `EXPOSE 3000`, `VOLUME ["/app/data"]`, `CMD ["node", "server.js"]`.

### 2. `.dockerignore`
Ignorar `node_modules`, `.next`, `.git`, `data`, `*.db*`, `.env*`, `coverage`.

### 3. `docker-compose.yml`
```yaml
services:
  casa-hub:
    build:
      context: .
      dockerfile: Dockerfile
    image: casa-hub:latest
    container_name: casa-hub
    restart: unless-stopped
    ports:
      - "${CASAHUB_HOST_PORT:-3070}:3000"
    environment:
      - NODE_ENV=production
      - PORT=3000
      - HOSTNAME=0.0.0.0
      - DATABASE_PATH=/app/data/casahub.db
      - TZ=Europe/Madrid
    volumes:
      - ${CASAHUB_DATA_PATH:-./data}:/app/data
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:3000/api/health"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 10s
    networks:
      - default

networks:
  default:
    name: services_network
    external: true
```

### 4. `.env.example`
```env
CASAHUB_HOST_PORT=3070
CASAHUB_DATA_PATH=/GonData/casa-hub/db
```

### 5. `DEPLOY.md`
Documentar brevemente:
- Cómo desplegar en `/home/gon/services/casa-hub` (creando `/GonData/casa-hub/db` con propietario `1001:1001` para el usuario `nextjs` del contenedor).
- Verificación: `wget -qO- http://127.0.0.1:3070/api/health`.
- Configuración en iPad:
  1. Abrir Safari en `http://192.168.1.100:3070`.
  2. **Compartir → Añadir a pantalla de inicio**.
  3. Opcional: activar **Acceso Guiado** en iPadOS si se va a dejar fijado en la cocina.

## Criterios de aceptación
- [ ] `docker build -t casa-hub:test .` termina correctamente sin errores (si Docker está disponible en el entorno).
- [ ] `Dockerfile`, `docker-compose.yml`, `.env.example` y `DEPLOY.md` siguen exactamente las convenciones del NAS.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test && docker build -t casa-hub:test .
```
