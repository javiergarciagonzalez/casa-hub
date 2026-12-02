# Task 15: iPad PWA Polish, Responsive Audit, and Integration Tests

## Objective
Add real icons for the iPadOS PWA ("Add to Home Screen"), audit and polish all empty/loading/error states, Dark Mode contrast, iPad touch ergonomics (landscape and portrait), and write an end-to-end integration test suite over the API/DB layer.

## Dependencies
- Tasks 01 through 14 completed.

## Files to create / modify
- `public/icons/icon-192.png` (and/or `icon.svg` + `apple-touch-icon.png`, `icon-512.png`)
- `public/manifest.json` *(verify icon paths)*
- `src/app/layout.tsx` *(verify `icons`, `appleWebApp`, `themeColor`)*
- `src/components/ui/EmptyState.tsx` *(if helpful to unify empty states)*
- `src/__tests__/integration-flow.test.ts`
- Targeted fixes in pages/components that have contrast or layout issues on iPad.

## Detailed Specification

### 1. PWA Icons for iPad
- Generate clean, crisp icons in `public/icons/` (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png` 180×180) with a small Node/SVG script or minimalist image on a `#0f1b33` background with a house/kitchen icon in `#B6EADA`.
- Reference them in `public/manifest.json` and in `metadata.icons` in `src/app/layout.tsx`.

### 2. Quality Audit (Mandatory Checklist)
Review all pages (`/`, `/shopping`, `/recipes`, `/meals`, `/pantry`, `/calendar`, `/chores`, `/notes`, `/settings`):
- [ ] **Dark Mode (`html.dark`):** no black text on dark backgrounds and no pastel backgrounds without a `dark:` rule.
- [ ] **Touch targets:** all primary buttons have `min-h-[48px]`.
- [ ] **No accidental horizontal scroll:** verify `overflow-x-clip` and tables/grids at `768px` (iPad portrait) and `1024px–1366px` (iPad landscape).
- [ ] **Visual feedback:** every save/delete action shows a loading state or clear confirmation (no silent errors).

### 3. Integration Tests (`src/__tests__/integration-flow.test.ts`)
Using a temporary/in-memory SQLite database, verify the full user flow:
1. Initialize DB + seed.
2. Create recipe -> schedule it in `meal_plans` for today -> send its ingredients to `shopping_items`.
3. Verify that the ingredients appear in pending `shopping_items`.
4. Add an item to `pantry_items` expiring in 1 day -> verify that it appears as an expiring-soon alert.
5. Complete a task in `chores` (e.g., Neo) -> verify `completed_today === true` and `streak_count >= 1`.
6. Create and pin a note -> verify that it appears first when listing notes.

## Acceptance Criteria
- [ ] PWA icons present and referenced in `manifest.json` and `layout.tsx`.
- [ ] Full `npm test` suite passes 100%.
- [ ] `npm run build` compiles cleanly with no major warnings or type errors.

## Verification
```bash
npm run build && npm test
```
