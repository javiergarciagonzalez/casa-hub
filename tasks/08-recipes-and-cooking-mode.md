# Task 08: Recipe Book, URL Importer, and Cooking Mode (`/recipes`, Mealie Style)

## Objective
Build the household recipe book with manual creation/editing, automatic recipe importing from any web URL via `JSON-LD (schema.org/Recipe)`, servings scaler, and a full-screen **Cooking Mode** for iPad with large text, checkable steps, Wake Lock, and 1-tap timer triggers.

## Dependencies
- Tasks 02, 03, and 05 completed.

## Files to Create / Modify
- `src/lib/recipe-importer.ts`
- `src/lib/repos/recipes.ts`
- `src/app/api/recipes/route.ts`
- `src/app/api/recipes/[id]/route.ts`
- `src/app/api/recipes/import/route.ts`
- `src/components/CookingModeModal.tsx`
- `src/app/recipes/page.tsx`
- `src/lib/__tests__/recipe-importer.test.ts`

## Detailed Specification

### 1. `src/lib/recipe-importer.ts`
- Pure function `extractRecipeFromHtml(html: string, sourceUrl: string)`:
  - Searches for `<script type="application/ld+json">...</script>` tags in the HTML.
  - Parses JSON supporting direct object, array, or `@graph`.
  - Finds the node with `@type === "Recipe"` (or an array including `"Recipe"`).
  - Extracts: `title` (`name`), `description`, `image_url`, `prep_minutes` and `cook_minutes` (ISO 8601 duration parser for formats like `PT15M`, `PT1H30M`), `servings` (`recipeYield`), `ingredients` (`recipeIngredient` parsed into `{ name, quantity, unit, aisle }` using `guessAisle` if available), and `steps` (`recipeInstructions` supporting strings or `HowToStep[]`, automatically detecting mentions like `"15 minutos"` or `"20 min"` to populate `timerMinutes`).
- In `POST /api/recipes/import`: validates that `url` is `http://` or `https://` (rejects private IPs/localhost for security), fetches with a 10s timeout and standard `User-Agent`, and returns the parsed draft for the user to review and save.

### 2. Repository and Endpoints
- `GET /api/recipes`: supports filters `?q=texto`, `?tag=cena`, `?favorite=1`.
- `POST /api/recipes`: creates recipe validating `title`.
- `GET / PATCH / DELETE /api/recipes/[id]`: detail, edit, favorite toggle, and delete.

### 3. `src/components/CookingModeModal.tsx` (`"use client"`)
Full-screen view (`fixed inset-0 z-50`) designed for cooking hands-busy on the iPad:
- Requests `navigator.wakeLock?.request("screen")` on open (and releases on close), showing a `"Pantalla encendida"` indicator.
- **2-column layout in iPad landscape:**
  - Left (1/3): **Ingredients** with servings selector (`-` / `2 raciones` / `+`) that recalculates quantities automatically, touch checkboxes to mark items already used, and button **"Enviar ingredientes a la compra"** (calls `POST /api/shopping`).
  - Right (2/3): **Steps** in large typography (`text-xl lg:text-2xl`), each step can be tapped to mark completed; if the step has `timerMinutes`, displays a prominent **`⏱️ Poner timer 15 min`** button that directly calls `addTimer(step.timerMinutes, ...)` from `TimerContext`.

### 4. Page `src/app/recipes/page.tsx` (`"use client"`)
- Large search bar, favorites filter, and tag chips.
- Prominent buttons: **"+ Nueva receta"** and **"Importar desde URL"** (modal to paste URL -> pre-fills creation form).
- Recipe cards with total time, servings, tags, favorite star, and direct **"Cocinar"** button.
- If the URL includes `?cook=<id>`, automatically open `CookingModeModal` for that recipe.

### 5. Tests (`src/lib/__tests__/recipe-importer.test.ts`)
- Test `extractRecipeFromHtml` with sample HTML containing a recipe `JSON-LD` block (including `@graph`, `PT1H15M` duration, ingredients, and `timerMinutes` detection in steps).

## Acceptance Criteria
- [ ] Creating, editing, searching, favoriting, and deleting recipes work with SQLite.
- [ ] `extractRecipeFromHtml` passes unit tests with `JSON-LD`.
- [ ] Cooking Mode scales quantities, checks off steps, and launches real timers in `TimerContext`.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
