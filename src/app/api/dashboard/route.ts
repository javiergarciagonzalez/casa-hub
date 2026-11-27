import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { mealPlans, pantryItems, recipes, shoppingItems } from "@/db/schema";
import { getDaysDifference, getTodayIsoDate } from "@/lib/formatters";
import { listUnifiedCalendarEvents } from "@/lib/repos/calendar";
import { listGoogleTasks } from "@/lib/google-tasks";

export async function GET() {
  try {
    const db = getDb();
    const now = new Date();
    const today = getTodayIsoDate(now);
    const tomorrowDate = new Date(now);
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = getTodayIsoDate(tomorrowDate);

    // 1. Today meals
    const mealRows = db
      .select({
        id: mealPlans.id,
        meal_slot: mealPlans.meal_slot,
        recipe_id: mealPlans.recipe_id,
        custom_title: mealPlans.custom_title,
        servings: mealPlans.servings,
        recipe_title: recipes.title,
        recipe_image: recipes.image_url,
      })
      .from(mealPlans)
      .leftJoin(recipes, eq(mealPlans.recipe_id, recipes.id))
      .where(eq(mealPlans.plan_date, today))
      .all();

    const todayMeals = mealRows.map((m) => ({
      id: m.id,
      meal_slot: m.meal_slot,
      title: m.recipe_title || m.custom_title || "Comida planificada",
      recipe_id: m.recipe_id,
      image_url: m.recipe_image ?? null,
      servings: m.servings,
    }));

    // 2. Upcoming events (Local + Google Calendar iCal feeds!)
    const unifiedEvents = await listUnifiedCalendarEvents(today, tomorrow, null, db);
    const upcomingEvents = unifiedEvents.slice(0, 6).map((ev) => ({
      id: ev.id,
      title: ev.title,
      start_at: ev.start_at,
      all_day: ev.all_day ? 1 : 0,
      member_name: ev.member_name || ev.source_name,
      member_color: ev.color,
    }));

    // 3. Google Tasks (if connected)
    const googleTasksData = await listGoogleTasks();

    // 4. Shopping summary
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
      previewItems: pendingShopping.slice(0, 8),
    };

    // 5. Expiring soon pantry items (<= 3 days)
    const pantryRows = db.select().from(pantryItems).all();
    const expiringSoon = pantryRows
      .filter((p) => p.expiry_date)
      .map((p) => ({
        id: p.id,
        name: p.name,
        location: p.location,
        image_url: p.image_url,
        expiry_date: p.expiry_date as string,
        days_left: getDaysDifference(p.expiry_date as string, now),
      }))
      .filter((p) => p.days_left <= 3)
      .sort((a, b) => a.days_left - b.days_left);

    return NextResponse.json({
      today,
      todayMeals,
      upcomingEvents,
      googleTasks: {
        connected: googleTasksData.connected,
        tasks: googleTasksData.tasks.filter((t) => t.status === "needsAction").slice(0, 6),
      },
      shopping,
      expiringSoon,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error cargando dashboard" },
      { status: 500 }
    );
  }
}
