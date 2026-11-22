# Tarea 04: Widget de Tiempo (Open-Meteo) y Reloj de Cocina

## Objetivo
Implementar el endpoint `/api/weather` conectado a Open-Meteo (gratuito, sin API key, con caché en servidor de 15 minutos) y el componente `WeatherClockCard` con reloj grande legible a distancia, fecha en español, temperatura actual y previsión de 5 días.

## Dependencias
- Tareas 02 y 03 completadas.

## Archivos a crear / modificar
- `src/lib/weather.ts`
- `src/lib/formatters.ts`
- `src/app/api/weather/route.ts`
- `src/components/WeatherClockCard.tsx`
- `src/lib/__tests__/weather.test.ts`

## Especificación detallada

### 1. `src/lib/weather.ts`
- Función `getWeatherForecast(lat: number, lon: number, locationName: string)`:
  - Caché en memoria (`Map` o variable de módulo) válida durante **15 minutos** por clave `${lat.toFixed(2)},${lon.toFixed(2)}`.
  - Consulta a Open-Meteo:
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`
  - Timeout de `8000ms` con `AbortController`.
  - Mapeo completo de códigos WMO (`mapWmoCode(code: number)`): devuelve `{ label: string (en español), iconName: string }` (ej. `0` -> `"Despejado"` / `"Sun"`, `1-3` -> `"Nublado"` / `"CloudSun"`, `45-48` -> `"Niebla"` / `"CloudFog"`, `51-67` -> `"Lluvia"` / `"CloudRain"`, `71-77` -> `"Nieve"` / `"Snowflake"`, `80-82` -> `"Chubascos"` / `"CloudDrizzle"`, `95-99` -> `"Tormenta"` / `"CloudLightning"`).
  - Si Open-Meteo falla y existe caché anterior (aunque caducada), devolverla con `stale: true`; si no, devolver `{ unavailable: true }` con status 200 degradado para no romper el dashboard.

### 2. `src/app/api/weather/route.ts`
- `GET`: lee `location_lat`, `location_lon`, `location_name` de `settings` (fallback Madrid `40.4168, -3.7038`) y devuelve el JSON de `getWeatherForecast(...)`.

### 3. `src/lib/formatters.ts`
Helpers reutilizables en español (`es-ES`):
- `formatKitchenTime(date: Date)` → `"14:35"`
- `formatKitchenDate(date: Date)` → `"Domingo, 22 de noviembre"` (primera letra en mayúscula)
- `formatShortWeekday(isoDate: string)` → `"Lun"`, `"Mar"`, etc.
- `getTodayIsoDate()` → `"YYYY-MM-DD"` en hora local.

### 4. `src/components/WeatherClockCard.tsx` (`"use client"`)
- Reloj en vivo que se actualiza cada segundo (mostrando `HH:mm` grande `text-5xl lg:text-6xl font-bold num-tabular` + segundos discretos).
- Fecha completa en español debajo.
- Bloque de tiempo actual: icono Lucide grande, temperatura actual (`°C`), sensación térmica, humedad y nombre de la localidad.
- Tira horizontal con previsión de 5 días: día corto, icono, máx/mín y % de lluvia si > 20%.
- Botón discreto de refresco manual.

### 5. Tests (`src/lib/__tests__/weather.test.ts`)
- Test unitario de `mapWmoCode` para sol, lluvia, tormenta y código desconocido.
- Test de caché (mocking `global.fetch` para confirmar que 2 llamadas seguidas solo hacen 1 `fetch`).

## Criterios de aceptación
- [ ] `GET /api/weather` devuelve JSON estructurado y tolera fallos de red sin devolver 500.
- [ ] `WeatherClockCard` muestra reloj en vivo sin warnings de hidratación (`useEffect` para inicializar hora en cliente).
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
