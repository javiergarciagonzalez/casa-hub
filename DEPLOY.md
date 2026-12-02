# CasaHub NAS Deployment & iPad Setup Guide

## 1. Prepare Directories on the NAS

The container runs as the non-root user `nextjs` (`UID 1001`, `GID 1001`). Create the persistent SQLite directory under `/GonData`:

```bash
sudo mkdir -p /GonData/casa-hub/db
sudo chown -R 1001:1001 /GonData/casa-hub/db
```

## 2. Deploy with Docker Compose

In `/home/gon/services/casa-hub`:

```bash
cp .env.example .env
docker compose up -d --build
```

## 3. Verification

Verify that the server responds and the SQLite database is connected:

```bash
wget -qO- http://127.0.0.1:3070/api/health
```

Expected response: `{"status":"ok","app":"casa-hub","db":"connected",...}`

## 4. Kitchen iPad Installation (PWA)

1. Open **Safari** on the iPad and navigate to: `http://192.168.1.100:3070`
2. Tap the **Share** icon and select **"Add to Home Screen"**.
3. Open CasaHub from the home screen icon to run it full-screen without Safari toolbars.
4. *(Optional)* Enable **Guided Access** in iPadOS Settings if the iPad stays mounted in the kitchen.
