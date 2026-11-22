# Tarea 08: Recetario, Importador URL y Modo Cocina (`/recipes`, estilo Mealie)

## Objetivo
Construir el recetario doméstico con creación/edición manual, importación automática de recetas desde cualquier URL web mediante `JSON-LD (schema.org/Recipe)`, escalador de raciones y un **Modo Cocina** a pantalla completa para el iPad con texto grande, pasos tachables, Wake Lock y disparo de temporizadores en 1 toque.

## Dependencias
- Tareas 02, 03 y 05 completadas.

## Archivos a crear / modificar
- `src/lib/recipe-importer.ts`
- `src/lib/repos/recipes.ts`
- `src/app/api/recipes/route.ts`
- `src/app/api/recipes/[id]/route.ts`
- `src/app/api/recipes/import/route.ts`
- `src/components/CookingModeModal.tsx`
- `src/app/recipes/page.tsx`
- `src/lib/__tests__/recipe-importer.test.ts`

## Especificación detallada

### 1. `src/lib/recipe-importer.ts`
- Función pura `extractRecipeFromHtml(html: string, sourceUrl: string)`:
  - Busca etiquetas `<script type="application/ld+json">...</script>` en el HTML.
  - Parsea el JSON soportando objeto directo, array o `@graph`.
  - Encuentra el nodo con `@type === "Recipe"` (o array que incluya `"Recipe"`).
  - Extrae: `title` (`name`), `description`, `image_url`, `prep_minutes` y `cook_minutes` (parser de duración ISO 8601 tipo `PT15M`, `PT1H30M`), `servings` (`recipeYield`), `ingredients` (`recipeIngredient` parseado a `{ name, quantity, unit, aisle }` usando `guessAisle` si existe), y `steps` (`recipeInstructions` soportando strings o `HowToStep[]`, detectando automáticamente menciones como `"15 minutos"` o `"20 min"` para rellenar `timerMinutes`).
- En `POST /api/recipes/import`: valida que `url` sea `http://` o `https://` (rechaza IPs privadas/localhost por seguridad), hace `fetch` con timeout de 10s y `User-Agent` estándar, y devuelve el borrador parseado para que el usuario lo revise y guarde.

### 2. Repositorio y Endpoints
- `GET /api/recipes`: soporta filtros `?q=texto`, `?tag=cena`, `?favorite=1`.
- `POST /api/recipes`: crea receta validando `title`.
- `GET / PATCH / DELETE /api/recipes/[id]`: detalle, edición, toggle favorito y borrado.

### 3. `src/components/CookingModeModal.tsx` (`"use client"`)
Vista a pantalla completa (`fixed inset-0 z-50`) pensada para cocinar con las manos ocupadas en el iPad:
- Solicita `navigator.wakeLock?.request("screen")` al abrirse (y lo libera al cerrar), mostrando un indicador `"Pantalla encendida"`.
- **Layout 2 columnas en iPad landscape:**
  - Izquierda (1/3): **Ingredientes** con selector de raciones (`-` / `2 raciones` / `+`) que recalcula cantidades automáticamente, checkboxes táctiles para ir marcando lo ya usado y botón **"Enviar ingredientes a la compra"** (llama a `POST /api/shopping`).
  - Derecha (2/3): **Pasos** en tipografía grande (`text-xl lg:text-2xl`), cada paso se puede tocar para marcarlo como completado; si el paso tiene `timerMinutes`, muestra un botón destacado **`⏱️ Poner timer 15 min`** que llama directamente a `addTimer(step.timerMinutes, ...)` de `TimerContext`.

### 4. Página `src/app/recipes/page.tsx` (`"use client"`)
- Buscador grande, filtro de favoritos y chips de etiquetas.
- Botones destacados: **"+ Nueva receta"** y **"Importar desde URL"** (modal que pega URL -> pre-rellena el formulario de creación).
- Tarjetas de recetas con tiempo total, raciones, etiquetas, estrella de favorito y botón directo **"Cocinar"**.
- Si la URL incluye `?cook=<id>`, abrir automáticamente el `CookingModeModal` de esa receta.

### 5. Tests (`src/lib/__tests__/recipe-importer.test.ts`)
- Testear `extractRecipeFromHtml` con un HTML de prueba que contenga un bloque `JSON-LD` de receta (incluyendo `@graph`, duración `PT1H15M`, ingredientes y detección de `timerMinutes` en pasos).

## Criterios de aceptación
- [ ] Crear, editar, buscar, marcar favorita y borrar recetas funciona con SQLite.
- [ ] `extractRecipeFromHtml` pasa los tests unitarios con `JSON-LD`.
- [ ] El Modo Cocina escala cantidades, marca pasos y lanza temporizadores reales en `TimerContext`.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
