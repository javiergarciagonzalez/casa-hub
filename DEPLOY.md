# Guía de Despliegue de CasaHub en NAS y Configuración en iPad

## 1. Preparación de Directorios en el NAS

El contenedor se ejecuta con el usuario no-root `nextjs` (`UID 1001`, `GID 1001`). Crea el directorio persistente de SQLite en `/GonData`:

```bash
sudo mkdir -p /GonData/casa-hub/db
sudo chown -R 1001:1001 /GonData/casa-hub/db
```

## 2. Despliegue con Docker Compose

En `/home/gon/services/casa-hub`:

```bash
cp .env.example .env
docker compose up -d --build
```

## 3. Verificación

Comprueba que el servidor responde y la base de datos SQLite está conectada:

```bash
wget -qO- http://127.0.0.1:3070/api/health
```

Respuesta esperada: `{"status":"ok","app":"casa-hub","db":"connected",...}`

## 4. Instalación en el iPad de la Cocina (PWA)

1. Abre **Safari** en el iPad y entra en: `http://192.168.1.100:3070`
2. Pulsa el icono **Compartir** y selecciona **"Añadir a pantalla de inicio"**.
3. Abre CasaHub desde el icono del escritorio para disfrutarlo a pantalla completa sin barras de Safari.
4. *(Opcional)* Activa **Acceso Guiado** en Ajustes de iPadOS si vas a dejar el iPad fijado en la cocina.
