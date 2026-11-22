# Tarea 15: Pulido PWA para iPad, Responsive Audit y Tests de Integración

## Objetivo
Añadir iconos reales para la PWA de iPadOS ("Añadir a pantalla de inicio"), auditar y pulir todos los estados vacíos/carga/error, contraste en Modo Oscuro, ergonomía táctil iPad (landscape y portrait) y escribir una suite de tests de integración end-to-end sobre la capa API/DB.

## Dependencias
- Tareas 01 a 14 completadas.

## Archivos a crear / modificar
- `public/icons/icon-192.png` (y/o `icon.svg` + `apple-touch-icon.png`, `icon-512.png`)
- `public/manifest.json` *(verificar rutas de iconos)*
- `src/app/layout.tsx` *(verificar `icons`, `appleWebApp`, `themeColor`)*
- `src/components/ui/EmptyState.tsx` *(si ayuda a unificar estados vacíos)*
- `src/__tests__/integration-flow.test.ts`
- Ajustes puntuales en páginas/componentes que presenten problemas de contraste o layout en iPad.

## Especificación detallada

### 1. Iconos PWA para iPad
- Generar iconos limpios y nítidos en `public/icons/` (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png` 180×180) con un pequeño script Node/SVG o imagen minimalista sobre fondo `#0f1b33` con icono de casa/cocina en `#B6EADA`.
- Referenciarlos en `public/manifest.json` y en `metadata.icons` de `src/app/layout.tsx`.

### 2. Auditoría de Calidad (Checklist obligatorio)
Revisar todas las páginas (`/`, `/shopping`, `/recipes`, `/meals`, `/pantry`, `/calendar`, `/chores`, `/notes`, `/settings`):
- [ ] **Modo Oscuro (`html.dark`):** ningún texto negro sobre fondo oscuro ni fondos pastel sin regla `dark:`.
- [ ] **Touch targets:** todos los botones principales tienen `min-h-[48px]`.
- [ ] **Sin scroll horizontal accidental:** verificar `overflow-x-clip` y tablas/grids en `768px` (iPad portrait) y `1024px–1366px` (iPad landscape).
- [ ] **Feedback visual:** cada acción de guardar/borrar muestra estado de carga o confirmación clara (sin silencios ante error).

### 3. Tests de Integración (`src/__tests__/integration-flow.test.ts`)
Usando una base de datos SQLite temporal/en memoria, verificar el flujo completo de usuario:
1. Inicializar DB + seed.
2. Crear receta -> planificarla en `meal_plans` para hoy -> enviar sus ingredientes a `shopping_items`.
3. Verificar que los ingredientes aparecen en `shopping_items` pendientes.
4. Añadir un producto a `pantry_items` con caducidad en 1 día -> comprobar que aparece como alerta de caducidad próxima.
5. Completar una tarea de `chores` (ej. Neo) -> comprobar `completed_today === true` y `streak_count >= 1`.
6. Crear y fijar una nota -> comprobar que aparece primera al listar notas.

## Criterios de aceptación
- [ ] Iconos PWA presentes y referenciados en `manifest.json` y `layout.tsx`.
- [ ] Suite completa `npm test` pasa al 100%.
- [ ] `npm run build` compila limpio sin warnings graves ni errores de tipos.

## Verificación
```bash
npm run build && npm test
```
