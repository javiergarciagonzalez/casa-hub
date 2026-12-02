# Task 14: Settings (`/settings`) and iPad Ambient Mode / Screensaver

## Objective
Build the full CasaHub configuration page (household members, weather location, iCal feeds, automatic night mode schedule, Wi-Fi, and optional 4-digit PIN) and implement the **Ambient Mode / Screensaver**, which dims the iPad screen after X minutes of inactivity to display an elegant night clock, temperature, and upcoming event.

## Dependencies
- Tasks 03, 04, and 11 completed.

## Files to create / modify
- `src/components/AmbientScreensaver.tsx`
- `src/components/AppShell.tsx` *(mount `AmbientScreensaver` and inactivity detector)*
- `src/app/settings/page.tsx`

## Detailed Specification

### 1. `src/components/AmbientScreensaver.tsx` (`"use client"`)
Inspired by **DAKboard / Apple StandBy**:
- Activates manually when pressing the "Ambient Mode" button in the `AppShell` header, or automatically after `ambient_idle_minutes` minutes without interaction (`pointerdown`, `keydown`, `touchstart`) if `ambient_idle_minutes > 0`.
- Overlay `fixed inset-0 z-[100] bg-[#03060f] text-white`:
  - Giant centered clock (`text-7xl md:text-9xl font-bold num-tabular`) with soft brightness at night.
  - Date in Spanish + current temperature and weather icon.
  - Today's next meal or next event on a subtle bottom line.
  - Subtle pixel shift every 2 minutes (±8px) to prevent screen burn-in on OLED/iPad.
  - **Tapping anywhere** immediately exits ambient mode.

### 2. Page `src/app/settings/page.tsx` (`"use client"`)
If a `settings_pin` is configured (4 digits), display a large touch numeric keypad before unlocking editing in `/settings`.

Sections in clean cards:
1. **Household members:** list, add, edit name/emoji/color/is-pet, and delete members (`/api/members`).
2. **Location & Weather (Open-Meteo):** city name, latitude, longitude, and **"Search city"** button (uses `https://geocoding-api.open-meteo.com/v1/search?name=...&count=5&language=es` from a small helper or controlled fetch to populate lat/lon without typing coordinates manually).
3. **External Calendars (iCal `.ics`):** add/enable/disable/delete `.ics` URLs from Google Calendar or Apple iCloud (`/api/calendar/ical-feeds`), showing last sync status or error.
4. **iPad Display & Appearance:**
   - Theme selector (`Light` / `Dark`).
   - Toggle **"Automatic dark mode by schedule"** + `auto_dark_start` and `auto_dark_end` times.
   - Selector **"Activate Ambient Mode after inactivity"**: `Off`, `5 min`, `10 min`, `15 min`, `30 min`.
5. **Guest Wi-Fi:** `wifi_ssid`, `wifi_password`, `wifi_security` (`WPA`, `WEP`, `nopass`).
6. **Security (optional PIN for Settings):** enable/change/remove 4-digit PIN (stored solely to prevent accidental changes in the kitchen).

## Acceptance Criteria
- [ ] All settings persist in SQLite (`settings`, `members`, `ical_feeds`) and update `AppContext`.
- [ ] Ambient Mode activates manually and on inactivity, and closes with a single tap.
- [ ] The optional PIN locks `/settings` with a touch numeric keypad when set.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
