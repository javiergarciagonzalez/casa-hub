# Task 07: Shopping List Module (`/shopping`, Bring! / AnyList Style)

## Objective
Implement the complete shopping list grouped by supermarket aisles, with 1-tap quick-add from staple item chips, full-screen touch check-off, and clearing purchased items.

## Dependencies
- Tasks 02 and 03 completed.

## Files to Create / Modify
- `src/lib/aisles.ts` *(constant aisle catalog with Spanish name, icon, and order)*
- `src/lib/repos/shopping.ts`
- `src/app/api/shopping/route.ts`
- `src/app/api/shopping/[id]/route.ts`
- `src/app/api/shopping/clear-checked/route.ts`
- `src/app/shopping/page.tsx`
- `src/lib/repos/__tests__/shopping.test.ts`

## Detailed Specification

### 1. `src/lib/aisles.ts`
Define the 10 fixed aisles in logical supermarket order:
1. `fruta_verdura` — `"Fruta y Verdura"` (`Apple`)
2. `carne_pescado` — `"Carne y Pescado"` (`Beef`)
3. `lacteos` — `"Lácteos y Huevos"` (`Milk`)
4. `panaderia` — `"Panadería"` (`Croissant`)
5. `despensa` — `"Despensa"` (`Package`)
6. `congelados` — `"Congelados"` (`Snowflake`)
7. `bebidas` — `"Bebidas"` (`CupSoda`)
8. `limpieza` — `"Limpieza y Hogar"` (`Sparkles`)
9. `mascota` — `"Mascota (Neo)"` (`PawPrint`)
10. `otros` — `"Otros"` (`ShoppingBag`)

Include helper `guessAisle(itemName: string): AisleKey` (simple Spanish keyword rules: e.g., `"leche"|"yogur"|"queso"|"huevo"` -> `lacteos`, `"manzana"|"tomate"|"lechuga"|"patata"` -> `fruta_verdura`, `"pollo"|"salmón"|"carne"` -> `carne_pescado`, `"pienso"|"neo"` -> `mascota`, etc.).

### 2. Repository and Endpoints
- `GET /api/shopping`: returns `{ items, staples }` (items ordered by `is_checked ASC, aisle ASC, created_at DESC`).
- `POST /api/shopping`: creates item (`name`, `quantity`, `aisle` with autoguess if omitted, `is_staple`, `notes`). If an item with the same name (case-insensitive) already exists marked as `is_checked = 1`, reactivates it (`is_checked = 0`) and updates its quantity to avoid duplicates.
- `PATCH /api/shopping/[id]`: updates `is_checked`, `name`, `quantity`, `aisle`, `is_staple`, `notes`.
- `DELETE /api/shopping/[id]`: deletes the item.
- `POST /api/shopping/clear-checked`: deletes items with `is_checked = 1` and `is_staple = 0` (staples with `is_staple = 1` remain at `is_checked = 1` so they keep appearing as quick-add chips).

### 3. UI in `src/app/shopping/page.tsx` (`"use client"`)
- **Fixed top quick-add bar:** large input (`min-h-[52px]`), optional quantity field (`1`, `500g`...), aisle selector (auto-selected while typing using `guessAisle`), `"Añadir"` button.
- **Horizontal strip of "Habituales (1 toque)":** large chips with `is_staple = 1` items that are currently checked off; tapping one instantly adds it back to the pending list.
- **Aisle-grouped list (2-column grid in iPad landscape, 1 in portrait):**
  - Each row is a large button (`min-h-[56px]`) with visible checkbox, name, quantity badge, star to mark as staple, and delete button.
  - Optimistic UI on check/uncheck for an instant feel on iPad.
- **Collapsible "En el carrito / Comprados (N)" section** at the bottom + **"Limpiar comprados"** button.

### 4. Tests (`src/lib/repos/__tests__/shopping.test.ts`)
- Test `guessAisle`, adding an item, reactivating an already checked duplicate, and `clearChecked` respecting `is_staple`.

## Acceptance Criteria
- [ ] Adding, checking off, reactivating a staple, and clearing checked items work against SQLite.
- [ ] Clear aisle grouping that is comfortable for touch use on iPad.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
