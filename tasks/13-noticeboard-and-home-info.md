# Task 13: Noticeboard and Useful Home Info (`/notes`)

## Objective
Implement the family sticky-notes board (with support for pinning to the main dashboard) alongside a fixed **"Useful home info"** card: quick Wi-Fi access with a local SVG QR code (no external services), important phone numbers (vet, emergencies, maintenance), and trash/recycling pickup reminders.

## Dependencies
- Tasks 02 and 03 completed.

## Files to create / modify
- `src/lib/repos/notes.ts`
- `src/app/api/notes/route.ts`
- `src/app/api/notes/[id]/route.ts`
- `src/components/WifiQrCard.tsx`
- `src/app/notes/page.tsx`

## Detailed Specification

### 1. Repository and Endpoints
- `GET /api/notes`: returns all notes ordered by `is_pinned DESC, updated_at DESC`.
- `POST /api/notes`: creates a note (`title`, `content`, `color`, `is_pinned`, `author_member_id`).
- `PATCH /api/notes/[id]`: updates a note or toggles `is_pinned`.
- `DELETE /api/notes/[id]`: deletes a note.

### 2. `src/components/WifiQrCard.tsx` (`"use client"`)
- Reads `wifi_ssid`, `wifi_password`, `wifi_security` from `AppContext.settings`.
- Displays the Wi-Fi network name, a touch button to show/hide the password, and a button to open a large **"Guest Wi-Fi"** modal (huge text readable from a distance + string `WIFI:T:<sec>;S:<ssid>;P:<pass>;;`).
- If you want to render a real QR code without heavy external dependencies, you can install a tiny dependency-free library like `qrcode` (`npm install qrcode @types/qrcode`) to generate the `<svg>` or data URL 100% client-side/locally (never send the Wi-Fi password to external QR APIs!).

### 3. Useful Home Info (persisted in `settings`)
- **Useful phone numbers / contacts (`home_contacts_json`):** editable array of `{ name, role, phone, notes }` (e.g., Neo's Vet, Emergency 112, Building Manager, Plumber). Clean inline editing that saves via `PATCH /api/settings`.
- **Recycling / Trash (`trash_schedule_json`):** brief editable list of days/bins or quick building notes.

### 4. UI in `src/app/notes/page.tsx` (`"use client"`)
- 2-zone layout on iPad landscape:
  - **Left (2/3):** Sticky-notes board in a grid (`amber`, `sky`, `emerald`, `rose`, `slate` with full `html.dark` support!). Large `"+ New note"` button, pushpin (`Pin`) button to pin/unpin on the `/` dashboard, edit, and delete.
  - **Right (1/3):** "Home Info" panel with `WifiQrCard`, Useful Contacts card, and Trash/Recycling card.

## Acceptance Criteria
- [ ] Creating, editing, pinning/unpinning, and deleting notes works, and pinned notes appear on `/` (`PinnedNotesCard`).
- [ ] The Wi-Fi QR works 100% offline/locally without calling any external server.
- [ ] Useful contacts are saved to and loaded from `settings`.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
