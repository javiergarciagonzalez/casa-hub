# Task 16: Dockerization and NAS Deployment (Private Network + iPad)

## Objective
Package CasaHub in Docker replicating the exact multi-stage standalone pattern of `moneyz`, prepare `docker-compose.yml` for the NAS (`192.168.1.100:3070`) with persistence in `/GonData/casa-hub/db/casahub.db`, and document the quick access guide from the iPad.

## Dependencies
- Task 15 completed.

## Files to create / modify
- `Dockerfile`
- `.dockerignore`
- `docker-compose.yml`
- `.env.example`
- `DEPLOY.md`

## Detailed Specification

### 1. `Dockerfile` (Pattern identical to `moneyz`)
- 4 stages on `node:22-alpine`:
  1. `base`: `apk add --no-cache libc6-compat python3 make g++` (required for `better-sqlite3`).
  2. `deps`: `COPY package.json package-lock.json* ./` + `RUN npm install`.
  3. `builder`: copies `node_modules` and source code, `NEXT_TELEMETRY_DISABLED=1`, `RUN npm run build`.
  4. `runner`:
     - `ENV NODE_ENV=production PORT=3000 HOSTNAME="0.0.0.0" DATABASE_PATH=/app/data/casahub.db`
     - Non-root user `nextjs:nodejs` (UID/GID `1001`).
     - `mkdir -p /app/data && chown -R nextjs:nodejs /app/data`
     - Copies `public`, `.next/standalone`, and `.next/static`.
     - `EXPOSE 3000`, `VOLUME ["/app/data"]`, `CMD ["node", "server.js"]`.

### 2. `.dockerignore`
Ignore `node_modules`, `.next`, `.git`, `data`, `*.db*`, `.env*`, `coverage`.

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
Briefly document:
- How to deploy in `/home/gon/services/casa-hub` (creating `/GonData/casa-hub/db` owned by `1001:1001` for the container's `nextjs` user).
- Verification: `wget -qO- http://127.0.0.1:3070/api/health`.
- iPad setup:
  1. Open Safari at `http://192.168.1.100:3070`.
  2. **Share → Add to Home Screen**.
  3. Optional: enable **Guided Access** in iPadOS if leaving it mounted in the kitchen.

## Acceptance Criteria
- [ ] `docker build -t casa-hub:test .` completes successfully without errors (if Docker is available in the environment).
- [ ] `Dockerfile`, `docker-compose.yml`, `.env.example`, and `DEPLOY.md` follow the exact NAS conventions.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test && docker build -t casa-hub:test .
```
