# Tarea 07: Módulo Lista de la Compra (`/shopping`, estilo Bring! / AnyList)

## Objetivo
Implementar la lista de la compra completa agrupada por pasillos del supermercado, con añadido rápido en 1 toque desde chips de productos habituales, tachado táctil a pantalla completa y limpieza de comprados.

## Dependencias
- Tareas 02 y 03 completadas.

## Archivos a crear / modificar
- `src/lib/aisles.ts` *(catálogo constante de pasillos con nombre en español, icono y orden)*
- `src/lib/repos/shopping.ts`
- `src/app/api/shopping/route.ts`
- `src/app/api/shopping/[id]/route.ts`
- `src/app/api/shopping/clear-checked/route.ts`
- `src/app/shopping/page.tsx`
- `src/lib/repos/__tests__/shopping.test.ts`

## Especificación detallada

### 1. `src/lib/aisles.ts`
Definir los 10 pasillos fijos en orden lógico de supermercado:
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

Incluir helper `guessAisle(itemName: string): AisleKey` (reglas simples por palabras clave en español: ej. `"leche"|"yogur"|"queso"|"huevo"` -> `lacteos`, `"manzana"|"tomate"|"lechuga"|"patata"` -> `fruta_verdura`, `"pollo"|"salmón"|"carne"` -> `carne_pescado`, `"pienso"|"neo"` -> `mascota`, etc.).

### 2. Repositorio y Endpoints
- `GET /api/shopping`: devuelve `{ items, staples }` (items ordenados por `is_checked ASC, aisle ASC, created_at DESC`).
- `POST /api/shopping`: crea item (`name`, `quantity`, `aisle` con autoguess si no se envía, `is_staple`, `notes`). Si ya existe un item con el mismo nombre (case-insensitive) marcado como `is_checked = 1`, lo reactiva (`is_checked = 0`) y actualiza su cantidad para evitar duplicados.
- `PATCH /api/shopping/[id]`: actualiza `is_checked`, `name`, `quantity`, `aisle`, `is_staple`, `notes`.
- `DELETE /api/shopping/[id]`: elimina el item.
- `POST /api/shopping/clear-checked`: borra los items con `is_checked = 1` y `is_staple = 0` (los habituales `is_staple = 1` se mantienen en `is_checked = 1` para seguir saliendo como chips de añadido rápido).

### 3. UI en `src/app/shopping/page.tsx` (`"use client"`)
- **Barra de añadido rápido fija arriba:** input grande (`min-h-[52px]`), campo opcional de cantidad (`1`, `500g`...), selector de pasillo (se autoselecciona al escribir usando `guessAisle`), botón `"Añadir"`.
- **Tira horizontal de "Habituales (1 toque)":** chips grandes con productos `is_staple = 1` que están actualmente tachados; al pulsar uno se vuelve a añadir al instante a la lista pendiente.
- **Lista agrupada por pasillos (grid de 2 columnas en iPad landscape, 1 en portrait):**
  - Cada fila es un botón grande (`min-h-[56px]`) con checkbox visible, nombre, badge de cantidad, estrella para marcar como habitual y botón de borrar.
  - Optimistic UI al marcar/desmarcar para sensación instantánea en iPad.
- **Sección colapsable "En el carrito / Comprados (N)"** al final + botón **"Limpiar comprados"**.

### 4. Tests (`src/lib/repos/__tests__/shopping.test.ts`)
- Testear `guessAisle`, añadir producto, reactivar duplicado ya tachado y `clearChecked` respetando `is_staple`.

## Criterios de aceptación
- [ ] Añadir, tachar, reactivar habitual y limpiar comprados funcionan contra SQLite.
- [ ] Agrupación por pasillos clara y usable con el dedo en iPad.
- [ ] `npm run build` y `npm test` pasan.

## Verificación
```bash
npm run build && npm test
```
