# Task 04: Weather Widget (Open-Meteo) and Kitchen Clock

## Objective
Implement the `/api/weather` endpoint connected to Open-Meteo (free, no API key, with 15-minute server-side caching) and the `WeatherClockCard` component with a large clock readable from a distance, Spanish date, current temperature, and 5-day forecast.

## Dependencies
- Tasks 02 and 03 completed.

## Files to Create / Modify
- `src/lib/weather.ts`
- `src/lib/formatters.ts`
- `src/app/api/weather/route.ts`
- `src/components/WeatherClockCard.tsx`
- `src/lib/__tests__/weather.test.ts`

## Detailed Specification

### 1. `src/lib/weather.ts`
- Function `getWeatherForecast(lat: number, lon: number, locationName: string)`:
  - In-memory cache (`Map` or module variable) valid for **15 minutes** keyed by `${lat.toFixed(2)},${lon.toFixed(2)}`.
  - Request to Open-Meteo:
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`
  - `8000ms` timeout using `AbortController`.
  - Complete WMO code mapping (`mapWmoCode(code: number)`): returns `{ label: string (in Spanish), iconName: string }` (e.g., `0` -> `"Despejado"` / `"Sun"`, `1-3` -> `"Nublado"` / `"CloudSun"`, `45-48` -> `"Niebla"` / `"CloudFog"`, `51-67` -> `"Lluvia"` / `"CloudRain"`, `71-77` -> `"Nieve"` / `"Snowflake"`, `80-82` -> `"Chubascos"` / `"CloudDrizzle"`, `95-99` -> `"Tormenta"` / `"CloudLightning"`).
  - If Open-Meteo fails and a previous cache entry exists (even if expired), return it with `stale: true`; otherwise, return `{ unavailable: true }` with a graceful 200 status so the dashboard does not break.

### 2. `src/app/api/weather/route.ts`
- `GET`: reads `location_lat`, `location_lon`, `location_name` from `settings` (fallback Madrid `40.4168, -3.7038`) and returns the JSON from `getWeatherForecast(...)`.

### 3. `src/lib/formatters.ts`
Reusable helpers in Spanish (`es-ES`):
- `formatKitchenTime(date: Date)` → `"14:35"`
- `formatKitchenDate(date: Date)` → `"Domingo, 22 de noviembre"` (first letter capitalized)
- `formatShortWeekday(isoDate: string)` → `"Lun"`, `"Mar"`, etc.
- `getTodayIsoDate()` → `"YYYY-MM-DD"` in local time.

### 4. `src/components/WeatherClockCard.tsx` (`"use client"`)
- Live clock updating every second (displaying large `HH:mm` `text-5xl lg:text-6xl font-bold num-tabular` + subtle seconds).
- Full date in Spanish underneath.
- Current weather block: large Lucide icon, current temperature (`°C`), feels-like temperature, humidity, and location name.
- Horizontal 5-day forecast strip: short day, icon, high/low, and rain % if > 20%.
- Subtle manual refresh button.

### 5. Tests (`src/lib/__tests__/weather.test.ts`)
- Unit test for `mapWmoCode` covering sun, rain, storm, and unknown code.
- Cache test (mocking `global.fetch` to confirm 2 consecutive calls only perform 1 `fetch`).

## Acceptance Criteria
- [ ] `GET /api/weather` returns structured JSON and tolerates network failures without returning 500.
- [ ] `WeatherClockCard` shows a live clock without hydration warnings (`useEffect` to initialize client time).
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
