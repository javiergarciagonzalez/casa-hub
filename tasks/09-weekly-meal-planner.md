# Task 09: Weekly Meal Planner (`/meals`, Mealie + Skylight style)

## Objective
Implement the weekly meal planner (Monday to Sunday × Breakfast, Lunch, Dinner) with assignment of recipes from the recipe book or free text, copying from the previous week, and the hero **1-tap button: "Send week's ingredients to shopping list"**.

## Dependencies
- Tasks 07 and 08 completed.

## Files to create / modify
- `src/lib/repos/meals.ts`
- `src/app/api/meals/route.ts`
- `src/app/api/meals/[id]/route.ts`
- `src/app/api/meals/to-shopping/route.ts`
- `src/app/meals/page.tsx`
- `src/lib/repos/__tests__/meals.test.ts`

## Detailed Specification

### 1. Repository and Endpoints
- `GET /api/meals?start=YYYY-MM-DD&end=YYYY-MM-DD`: returns all `meal_plans` in the range enriched with `recipe` (title, `prep_minutes`, `cook_minutes`, `servings`).
- `POST /api/meals`: creates or updates (upsert by `plan_date + meal_slot`) a meal with `{ plan_date, meal_slot, recipe_id?, custom_title?, servings?, notes? }`.
- `DELETE /api/meals/[id]`: deletes the planned slot.
- `POST /api/meals/to-shopping`: receives `{ start: string, end: string }`:
  - Finds all meals in the range that have a `recipe_id`.
  - Extracts their ingredients (`ingredients_json`), scaling by `meal.servings / recipe.servings`.
  - Aggregates repeated ingredients by name (case-insensitive) or inserts them into `shopping_items` reusing the repository from Task 07 (if an item already exists on the pending list, do not duplicate unnecessarily; if it was checked off, reactivate it).
  - Returns `{ addedCount, items }`.

### 2. UI in `src/app/meals/page.tsx` (`"use client"`)
- **Weekly header:** navigation `< Previous week` | `Week of Nov 16–22` | `Next week >`, `"Today"` button, `"Copy previous week"` button, and prominent **`🛒 Send ingredients to shopping list`** button.
- **Weekly grid:**
  - On iPad landscape: 7 columns (Mon–Sun) visually highlighting today, with 3 touch-friendly rows per day (`Breakfast`, `Lunch`, `Dinner`).
  - On portrait/mobile: vertical day-by-day list so columns aren't cramped.
- **When tapping a slot:** opens a touch-friendly modal allowing you to:
  1. Pick a recipe from the recipe book (with quick search and favorites filter) + adjust servings.
  2. Or enter free text (e.g., `"Leftovers"`, `"Eating out"`, `"Sandwich"`).
  3. If a recipe is already assigned: quick **"Open Cooking Mode"** (`/recipes?cook=<id>`) or **"Remove"** button.
- Confirmation toast after sending ingredients to the shopping list (e.g., `"Added 14 ingredients to the shopping list"`).

### 3. Tests (`src/lib/repos/__tests__/meals.test.ts`)
- Test upserting a meal in a slot, querying by weekly range, and `sendMealsToShopping` verifying that ingredients arrive in `shopping_items`.

## Acceptance Criteria
- [ ] Planning meals with a recipe or free text persists in SQLite and is reflected on `/` (`TodayMealsCard`).
- [ ] The "Send ingredients to shopping list" button adds the actual ingredients from the week's recipes to `/shopping`.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
