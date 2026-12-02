# Task 10: Pantry, Fridge, and Expiry Alerts (`/pantry`, Grocy Lite style)

## Objective
Create a lightweight, frictionless home inventory manager (Fridge, Freezer, and Pantry) focused on **preventing food waste**: visual alerts for items nearing expiry, quick quantity adjustments with `+/-`, and 1-tap sending to the shopping list when something runs out.

## Dependencies
- Task 07 completed.

## Files to create / modify
- `src/lib/repos/pantry.ts`
- `src/app/api/pantry/route.ts`
- `src/app/api/pantry/[id]/route.ts`
- `src/app/pantry/page.tsx`
- `src/lib/repos/__tests__/pantry.test.ts`

## Detailed Specification

### 1. Repository and Endpoints
- `GET /api/pantry?location=all|fridge|freezer|pantry`: returns items ordered with those expiring soonest first (`expiry_date IS NULL, expiry_date ASC, name ASC`), computing `days_left: number | null`.
- `POST /api/pantry`: adds an item (`name`, `location`, `quantity`, `unit`, `expiry_date?`, `aisle?`, `notes?`).
- `PATCH /api/pantry/[id]`: updates quantity, expiry date, location, or notes.
- `DELETE /api/pantry/[id]`: deletes the item.

### 2. UI in `src/app/pantry/page.tsx` (`"use client"`)
- **Large touch tabs:** `All`, `❄️ Fridge`, `🧊 Freezer`, `🥫 Pantry`, plus a quick filter **`⚠️ Expiring soon`** (≤ 5 days).
- **"+ Add item" button:** clean modal with quick fields and fast expiry buttons (`+3 days`, `+7 days`, `+14 days`, `+1 month`, `No date`) so you don't have to fight the iPad datepicker.
- **Item cards:**
  - Expiry status badge (red if expired/today, amber if 1–3 days, green if > 3 days).
  - Large touch controls **`-`** and **`+`** (`w-12 h-12`) to subtract/add quantity instantly.
  - **`🛒 To shopping list`** button: calls `POST /api/shopping` with the item's name and aisle and shows confirmation (ideal when 0 or 1 unit remains).
  - Edit button and delete button.

### 3. Tests (`src/lib/repos/__tests__/pantry.test.ts`)
- Test `days_left` calculation, ordering by expiry, and `pantry_items` CRUD.

## Acceptance Criteria
- [ ] Filtering by Fridge/Freezer/Pantry and by expiring soon works properly.
- [ ] The `+/-` buttons persist updates to SQLite.
- [ ] The "To shopping list" button inserts the item into `/shopping` and ≤3-day alerts appear in the `/` banner.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
