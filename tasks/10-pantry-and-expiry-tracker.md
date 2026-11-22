# Tarea 10: Despensa, Nevera y Alertas de Caducidad (`/pantry`, estilo Grocy Lite)

## Objetivo
Crear un gestor ligero y sin fricción de inventario doméstico (Nevera, Congelador y Despensa) enfocado en **evitar desperdicio de comida**: alertas visuales de productos próximos a caducar, ajuste rápido de cantidades con `+/-` y envío en 1 toque a la lista de la compra cuando se acaba algo.

## Dependencias
- Tarea 07 completada.

## Archivos a crear / modificar
- `src/lib/repos/pantry.ts`
- `src/app/api/pantry/route.ts`
- `src/app/api/pantry/[id]/route.ts`
- `src/app/pantry/page.tsx`
- `src/lib/repos/__tests__/pantry.test.ts`

## Especificación detallada

### 1. Repositorio y Endpoints
- `GET /api/pantry?location=all|fridge|freezer|pantry`: devuelve los items ordenados con los que caducan antes primero (`expiry_date IS NULL, expiry_date ASC, name ASC`), calculando `days_left: number | null`.
- `POST /api/pantry`: añade item (`name`, `location`, `quantity`, `unit`, `expiry_date?`, `aisle?`, `notes?`).
- `PATCH /api/pantry/[id]`: actualiza cantidad, fecha de caducidad, ubicación o notas.
- `DELETE /api/pantry/[id]`: elimina el item.

### 2. UI en `src/app/pantry/page.tsx` (`"use client"`)
- **Pestañas grandes táctiles:** `Todos`, `❄️ Nevera`, `🧊 Congelador`, `🥫 Despensa`, más un filtro rápido **`⚠️ Caducan pronto`** (≤ 5 días).
- **Botón "+ Añadir producto":** modal limpio con campos rápidos y botones de caducidad rápida (`+3 días`, `+7 días`, `+14 días`, `+1 mes`, `Sin fecha`) para no pelearte con el datepicker del iPad.
- **Tarjetas de producto:**
  - Badge de estado de caducidad (rojo si caducado/hoy, ámbar si 1–3 días, verde si > 3 días).
  - Controles táctiles grandes **`-`** y **`+`** (`w-12 h-12`) para descontar/sumar cantidad al instante.
  - Botón **`🛒 A la compra`**: llama a `POST /api/shopping` con el nombre y pasillo del producto y muestra confirmación (ideal cuando queda 0 o 1 unidad).
  - Botón de editar y botón de borrar.

### 3. Tests (`src/lib/repos/__tests__/pantry.test.ts`)
- Testear cálculo de `days_left`, orden por caducidad y CRUD de `pantry_items`.

## Criterios de aceptación
- [ ] Filtrar por Nevera/Congelador/Despensa y por caducidad próxima funciona correctamente.
- [ ] Los botones `+/-` actualizan SQLite de forma persistente.
- [ ] El botón "A la compra" inserta el producto en `/shopping` y las alertas ≤3 días aparecen en el banner de `/`.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
