# Task 12: Chores, Household Routines, and Neo Care (`/chores`, Hearth style)

## Objective
Create the daily routines module (Morning, Evening, Weekly, One-off) and a featured **Neo Care 🐶** block (morning/evening food, walks, medication), with 1-tap completion, consecutive day streak, and recent history.

## Dependencies
- Tasks 02 and 03 completed.

## Files to create / modify
- `src/lib/repos/chores.ts`
- `src/app/api/chores/route.ts`
- `src/app/api/chores/[id]/route.ts`
- `src/app/api/chores/[id]/toggle/route.ts`
- `src/app/chores/page.tsx`
- `src/lib/repos/__tests__/chores.test.ts`

## Detailed Specification

### 1. Completion Logic (`src/lib/repos/chores.ts`)
- A task is considered **"completed today"** (`completed_today`) if `last_completed_at` matches today's date (`YYYY-MM-DD`).
- For weekly tasks (`category === 'weekly'`), also consider `completed_this_week` (within the last 7 days or same ISO week).
- `toggleChoreToday(choreId, memberId?)`:
  - If it was **not** completed today:
    - Updates `last_completed_at = nowIso`, `last_completed_by_member_id = memberId`.
    - Increments `streak_count` (+1 if completed yesterday or was 0; resets to 1 if the streak was broken).
    - Inserts a record into `chore_logs`.
  - If it **was** already completed today (undo accidental tap):
    - Deletes today's latest `chore_log` for that task.
    - Restores `last_completed_at` to the previous log (or `NULL`) and decrements `streak_count` (minimum `0`).

### 2. Endpoints
- `GET /api/chores`: lists active tasks ordered by category and `sort_order`, including `completed_today`, `assigned_member`, `last_completed_by_member`, and the last 10 `recent_logs`.
- `POST /api/chores`: creates a new task/routine.
- `PATCH / DELETE /api/chores/[id]`: edits or archives/deletes a task.
- `POST /api/chores/[id]/toggle`: executes `toggleChoreToday` and returns the updated task.

### 3. UI in `src/app/chores/page.tsx` (`"use client"`)
Inspired by **Hearth Display**:
- **Top selector "Who is checking off?"** (large chips with emoji avatar: `Gon`, `Partner`) to quickly attribute who completed the task or who fed Neo.
- **Featured card "🐶 Neo Care":** groups `category === 'pet'` tasks with giant status buttons (`Morning food`, `Evening food`, `Walk`...) showing what time and who did it today (avoids the classic question *"did you already feed Neo?"*!).
- **Routine Columns/Sections:**
  - `🌅 Morning` (`morning`)
  - `🌙 Evening` (`evening`)
  - `🔄 Daily / Weekly` (`daily`, `weekly`)
  - `📌 One-off` (`once`)
- Each task card shows: large touch checkbox, title, streak badge (`🔥 5 days`), last completed time, and edit/delete button.
- **"+ New routine/task" modal** with category, frequency, icon, and assigned member selectors.

### 4. Tests (`src/lib/repos/__tests__/chores.test.ts`)
- Test `toggleChoreToday` (mark completed -> increments streak and creates log; tap again same day -> cleanly undoes).

## Acceptance Criteria
- [ ] Checking and unchecking tasks in 1 tap works both from `/chores` and from `/` (`TodayChoresCard`).
- [ ] Neo's block clearly displays the time and person of today's latest check.
- [ ] `npm run build` and `npm test` pass.

## Verification
```bash
npm run build && npm test
```
