# Tarea 09: Planificador Semanal de Comidas (`/meals`, estilo Mealie + Skylight)

## Objetivo
Implementar el planificador semanal de comidas (Lunes a Domingo × Desayuno, Comida, Cena) con asignación de recetas del recetario o texto libre, copiado de la semana anterior y el botón estrella de **1 toque: "Enviar ingredientes de la semana a la lista de la compra"**.

## Dependencias
- Tareas 07 y 08 completadas.

## Archivos a crear / modificar
- `src/lib/repos/meals.ts`
- `src/app/api/meals/route.ts`
- `src/app/api/meals/[id]/route.ts`
- `src/app/api/meals/to-shopping/route.ts`
- `src/app/meals/page.tsx`
- `src/lib/repos/__tests__/meals.test.ts`

## Especificación detallada

### 1. Repositorio y Endpoints
- `GET /api/meals?start=YYYY-MM-DD&end=YYYY-MM-DD`: devuelve todos los `meal_plans` del rango enriquecidos con `recipe` (título, `prep_minutes`, `cook_minutes`, `servings`).
- `POST /api/meals`: crea o actualiza (upsert por `plan_date + meal_slot`) una comida con `{ plan_date, meal_slot, recipe_id?, custom_title?, servings?, notes? }`.
- `DELETE /api/meals/[id]`: elimina el hueco planificado.
- `POST /api/meals/to-shopping`: recibe `{ start: string, end: string }`:
  - Busca todas las comidas del rango que tengan `recipe_id`.
  - Extrae sus ingredientes (`ingredients_json`), escala según `meal.servings / recipe.servings`.
  - Agrega ingredientes repetidos por nombre (case-insensitive) o los inserta en `shopping_items` reutilizando el repositorio de la Tarea 07 (si ya existe un item en la lista pendiente no duplica innecesariamente; si estaba tachado, lo reactiva).
  - Devuelve `{ addedCount, items }`.

### 2. UI en `src/app/meals/page.tsx` (`"use client"`)
- **Cabecera semanal:** navegación `< Semana anterior` | `Semana del 16–22 nov` | `Semana siguiente >`, botón `"Hoy"`, botón `"Copiar semana anterior"` y botón destacado **`🛒 Enviar ingredientes a la compra`**.
- **Cuadrícula semanal:**
  - En iPad landscape: 7 columnas (Lun–Dom) destacando visualmente el día de hoy, con 3 filas táctiles por día (`Desayuno`, `Comida`, `Cena`).
  - En portrait/móvil: lista vertical día por día para no apretar columnas.
- **Al tocar un hueco:** abre un modal táctil que permite:
  1. Elegir una receta del recetario (con buscador rápido y filtro de favoritas) + ajustar raciones.
  2. O escribir un texto libre (ej. `"Sobras"`, `"Cena fuera"`, `"Bocadillo"`).
  3. Si ya tiene receta asignada: botón rápido **"Abrir Modo Cocina"** (`/recipes?cook=<id>`) o **"Quitar"**.
- Toast de confirmación tras enviar ingredientes a la lista de compra (ej. `"Se añadieron 14 ingredientes a la lista de la compra"`).

### 3. Tests (`src/lib/repos/__tests__/meals.test.ts`)
- Testear upsert de comida en un slot, consulta por rango semanal y `sendMealsToShopping` verificando que los ingredientes llegan a `shopping_items`.

## Criterios de aceptación
- [ ] Planificar comidas con receta o texto libre persiste en SQLite y se refleja en `/` (`TodayMealsCard`).
- [ ] El botón "Enviar ingredientes a la compra" añade los ingredientes reales de las recetas de la semana a `/shopping`.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
