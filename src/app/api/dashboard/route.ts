import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { notes, pantryItems, shoppingItems } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getDaysDifference, getTodayIsoDate } from "@/lib/formatters";
import { listMealsByRange } from "@/lib/repos/meals";
import { listUnifiedCalendarEvents } from "@/lib/repos/calendar";
import { listGoogleTasks } from "@/lib/google-tasks";
import { listChores } from "@/lib/repos/chores";

function getWeekBoundsIso(now: Date): { start: string; end: string } {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  const start = getTodayIsoDate(d);
  const endD = new Date(d);
  endD.setDate(endD.getDate() + 6);
  const end = getTodayIsoDate(endD);
  return { start, end };
}

export async function GET() {
  try {
    const db = getDb();
    const now = new Date();
    const today = getTodayIsoDate(now);
    const tomorrowDate = new Date(now);
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = getTodayIsoDate(tomorrowDate);
    const dayAfterDate = new Date(now);
    dayAfterDate.setDate(dayAfterDate.getDate() + 2);
    const dayAfterTomorrow = getTodayIsoDate(dayAfterDate);
    const { start: weekStart, end: weekEnd } = getWeekBoundsIso(now);

    // 1. Weekly meals (Lunes - Domingo)
    const weekMeals = listMealsByRange(weekStart, weekEnd, db);
    const todayMeals = weekMeals
      .filter((m) => m.plan_date === today)
      .map((m) => ({
        id: m.id,
        meal_slot: m.meal_slot,
        title: m.recipe?.title || m.custom_title || "Comida planificada",
        recipe_id: m.recipe_id,
        servings: m.servings,
      }));

    // 2. Upcoming events (3 days: today + next 2 days, Local + Google Calendar iCal feeds)
    const unifiedEvents = await listUnifiedCalendarEvents(
      today,
      dayAfterTomorrow,
      null,
      db
    );
    const upcomingEvents = unifiedEvents.map((ev) => ({
      id: ev.id,
      title: ev.title,
      start_at: ev.start_at,
      end_at: ev.end_at,
      all_day: ev.all_day ? 1 : 0,
      source: ev.source,
      member_name: ev.member_name || ev.source_name,
      member_color: ev.color,
    }));

    // 3. Google Tasks (if connected)
    const googleTasksData = await listGoogleTasks();

    // 4. Shopping summary (up to 12 items for 2-column wall view)
    const pendingShopping = db
      .select({
        id: shoppingItems.id,
        name: shoppingItems.name,
        quantity: shoppingItems.quantity,
        aisle: shoppingItems.aisle,
        image_url: shoppingItems.image_url,
      })
      .from(shoppingItems)
      .where(eq(shoppingItems.is_checked, 0))
      .all();

    const shopping = {
      pendingCount: pendingShopping.length,
      previewItems: pendingShopping.slice(0, 12),
    };

    // 5. Pantry summary & expiring soon items
    const pantryRows = db.select().from(pantryItems).all();
    const pantryMapped = pantryRows.map((p) => ({
      id: p.id,
      name: p.name,
      location: p.location,
      quantity: p.quantity,
      unit: p.unit,
      aisle: p.aisle,
      image_url: p.image_url,
      expiry_date: p.expiry_date,
      days_left: p.expiry_date ? getDaysDifference(p.expiry_date, now) : null,
    }));

    const expiringSoon = pantryMapped
      .filter((p) => p.days_left !== null && p.days_left <= 3)
      .sort((a, b) => (a.days_left ?? 99) - (b.days_left ?? 99));

    const pantryPreview = [...pantryMapped]
      .sort((a, b) => {
        if (a.days_left !== null && b.days_left !== null) return a.days_left - b.days_left;
        if (a.days_left !== null) return -1;
        if (b.days_left !== null) return 1;
        return a.name.localeCompare(b.name);
      })
      .slice(0, 8);

    // 6. Pinned notes & local chores
    const pinnedNotes = db
      .select()
      .from(notes)
      .where(eq(notes.is_pinned, 1))
      .orderBy(desc(notes.updated_at))
      .all();

    const { chores: allChores } = listChores(db, now);
    const pendingChores = allChores.filter((c) => !c.completed_today).slice(0, 4);

    const freezerItems = pantryMapped
      .filter((p) => p.location === "freezer" && p.quantity > 0)
      .map((p) => p.name);

    return NextResponse.json({
      today,
      threeDayDates: [today, tomorrow, dayAfterTomorrow],
      weekStart,
      weekEnd,
      weekMeals,
      todayMeals,
      upcomingEvents,
      googleTasks: {
        connected: googleTasksData.connected,
        tasks: googleTasksData.tasks.filter((t) => t.status === "needsAction").slice(0, 6),
      },
      shopping,
      pantryTotal: pantryMapped.length,
      pantryPreview,
      expiringSoon,
      pinnedNotes,
      pendingChores,
      freezerItems,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error cargando dashboard" },
      { status: 500 }
    );
  }
}
