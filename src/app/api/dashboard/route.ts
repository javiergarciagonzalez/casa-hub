import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  calendarEvents,
  chores,
  mealPlans,
  members,
  notes,
  pantryItems,
  recipes,
  shoppingItems,
} from "@/db/schema";
import { getDaysDifference, getTodayIsoDate } from "@/lib/formatters";
import { asc } from "drizzle-orm";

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

    // 2. Upcoming events (today and tomorrow)
    const allEvents = db
      .select({
        id: calendarEvents.id,
        title: calendarEvents.title,
        start_at: calendarEvents.start_at,
        all_day: calendarEvents.all_day,
        member_name: members.name,
        member_color: members.color,
      })
      .from(calendarEvents)
      .leftJoin(members, eq(calendarEvents.member_id, members.id))
      .orderBy(asc(calendarEvents.start_at))
      .all();

    const upcomingEvents = allEvents
      .filter((ev) => {
        const dayPart = ev.start_at.slice(0, 10);
        return dayPart >= today && dayPart <= tomorrow;
      })
      .slice(0, 6);

    // 3. Today chores
    const choreRows = db
      .select({
        id: chores.id,
        title: chores.title,
        category: chores.category,
        icon: chores.icon,
        last_completed_at: chores.last_completed_at,
        assigned_member_name: members.name,
        assigned_member_color: members.color,
      })
      .from(chores)
      .leftJoin(members, eq(chores.assigned_member_id, members.id))
      .where(eq(chores.is_active, 1))
      .orderBy(asc(chores.sort_order), asc(chores.id))
      .all();

    const todayChores = choreRows.map((c) => ({
      id: c.id,
      title: c.title,
      category: c.category,
      icon: c.icon,
      completed_today: Boolean(
        c.last_completed_at && c.last_completed_at.startsWith(today)
      ),
      assigned_member_name: c.assigned_member_name,
      assigned_member_color: c.assigned_member_color,
    }));

    // 4. Shopping summary (with image_url and up to 8 items for Wall Mode)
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

    // 6. Pinned notes
    const pinnedNotes = db
      .select({
        id: notes.id,
        title: notes.title,
        content: notes.content,
        color: notes.color,
      })
      .from(notes)
      .where(eq(notes.is_pinned, 1))
      .all();

    return NextResponse.json({
      today,
      todayMeals,
      upcomingEvents,
      todayChores,
      shopping,
      expiringSoon,
      pinnedNotes,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error cargando dashboard" },
      { status: 500 }
    );
  }
}
