import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { callAgyAnalyze } from "@/lib/agy-client";
import { listPantryItems } from "@/lib/repos/pantry";
import { recommendRecipes } from "@/lib/recipe-recommender";
import { listUnifiedCalendarEvents } from "@/lib/repos/calendar";
import { listMealsByRange, upsertMealPlan } from "@/lib/repos/meals";
import { getAllSettings } from "@/lib/repos/settings";
import { getWeatherForecast } from "@/lib/weather";

interface ProposedSlot {
  plan_date: string;
  meal_slot: "lunch" | "dinner";
  recipe_id: number | null;
  recipe_title: string;
  reason: string;
}

function buildWeekIsoDates(startIso: string): string[] {
  const [y, m, d] = startIso.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(start);
    dt.setDate(dt.getDate() + i);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
      dt.getDate()
    ).padStart(2, "0")}`;
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      start?: string;
      apply?: boolean;
      proposals?: ProposedSlot[];
    };

    const db = getDb();

    if (body.apply && Array.isArray(body.proposals)) {
      let applied = 0;
      for (const item of body.proposals) {
        if (!item.plan_date || !item.meal_slot) continue;
        upsertMealPlan(
          {
            plan_date: item.plan_date,
            meal_slot: item.meal_slot,
            recipe_id: item.recipe_id ?? null,
            custom_title: item.recipe_id ? null : item.recipe_title,
            servings: 2,
            notes: item.reason || null,
          },
          db
        );
        applied++;
      }
      return NextResponse.json({ applied });
    }

    if (!body.start) {
      return NextResponse.json(
        { error: "Falta la fecha de inicio de semana (start)" },
        { status: 400 }
      );
    }

    const dates = buildWeekIsoDates(body.start);
    const endIso = dates[dates.length - 1];
    const existingMeals = listMealsByRange(body.start, endIso, db);
    const existingKeys = new Set(
      existingMeals.map((m) => `${m.plan_date}::${m.meal_slot}`)
    );

    const pantry = listPantryItems("all", db);
    const expiring = pantry
      .filter((p) => p.days_left !== null && p.days_left <= 5)
      .map((p) => `${p.name} (caduca en ${p.days_left}d)`);

    const recipes = recommendRecipes({}, db);
    const events = await listUnifiedCalendarEvents(body.start, endIso, null, db);

    const settings = await getAllSettings();
    const lat = Number(settings.location_lat ?? "40.4168");
    const lon = Number(settings.location_lon ?? "-3.7038");
    const weather = await getWeatherForecast(
      Number.isFinite(lat) ? lat : 40.4168,
      Number.isFinite(lon) ? lon : -3.7038,
      settings.location_name || "Madrid",
      false
    ).catch(() => null);

    const emptySlots: Array<{ plan_date: string; meal_slot: "lunch" | "dinner" }> = [];
    for (const dt of dates) {
      for (const slot of ["lunch", "dinner"] as const) {
        if (!existingKeys.has(`${dt}::${slot}`)) {
          emptySlots.push({ plan_date: dt, meal_slot: slot });
        }
      }
    }

    if (emptySlots.length === 0) {
      return NextResponse.json({
        source: "rules",
        summary: "La semana ya está completa en comidas y cenas.",
        proposals: [],
      });
    }

    const compactRecipes = recipes.slice(0, 45).map((r) => ({
      id: r.id,
      title: r.title,
      minutes: r.prep_minutes + r.cook_minutes,
      meal_type: r.meal_type,
      mood: r.mood,
      expiring: r.expiringMatches.map((e) => e.name),
      coverage: r.coveragePercent,
    }));

    const eventsByDay = dates.map((d) => ({
      date: d,
      events: events
        .filter((e) => e.start_at.startsWith(d))
        .map((e) => `${e.title} (${e.all_day ? "todo el día" : e.start_at.slice(11, 16)})`),
    }));

    const weatherSummary = weather?.daily
      ?.slice(0, 7)
      .map((d) => `${d.date}: ${d.tempMin}-${d.tempMax}°C (${d.label})`)
      .join(", ");

    const prompt = `Eres el planificador culinario de una pareja en España.
Rellena SOLO los huecos vacíos del menú semanal eligiendo recetas reales de la lista proporcionada (usa su "id" exacto y "title" exacto).
Criterios:
1. Prioriza recetas que aprovechen ingredientes que caducan pronto en nevera/despensa.
2. Si un día tiene eventos por la tarde/noche, pon una cena rápida (<= 25 min).
3. Evita repetir recetas en la misma semana y equilibra comida y cena (cenas más ligeras).
4. Adapta al clima si hace frío o calor.

Huecos a rellenar: ${JSON.stringify(emptySlots)}
Caduca pronto en casa: ${JSON.stringify(expiring)}
Agenda semanal: ${JSON.stringify(eventsByDay)}
Clima: ${weatherSummary || "templado"}
Recetas disponibles: ${JSON.stringify(compactRecipes)}`;

    const schema = {
      type: "object",
      properties: {
        summary: { type: "string" },
        proposals: {
          type: "array",
          items: {
            type: "object",
            properties: {
              plan_date: { type: "string" },
              meal_slot: { type: "string", enum: ["lunch", "dinner"] },
              recipe_id: { type: "number" },
              recipe_title: { type: "string" },
              reason: { type: "string" },
            },
            required: ["plan_date", "meal_slot", "recipe_id", "recipe_title", "reason"],
          },
        },
      },
      required: ["summary", "proposals"],
    };

    const agyRes = await callAgyAnalyze<{ summary: string; proposals: ProposedSlot[] }>({
      prompt,
      jsonSchema: schema,
      timeoutMs: 45_000,
    });

    const recipeMap = new Map(recipes.map((r) => [r.id, r]));

    if (agyRes.ok && Array.isArray(agyRes.data?.proposals) && agyRes.data.proposals.length > 0) {
      const valid = agyRes.data.proposals
        .filter((p) => emptySlots.some((s) => s.plan_date === p.plan_date && s.meal_slot === p.meal_slot))
        .map((p) => {
          const matched = p.recipe_id ? recipeMap.get(p.recipe_id) : undefined;
          return {
            plan_date: p.plan_date,
            meal_slot: p.meal_slot,
            recipe_id: matched ? matched.id : recipes[0]?.id ?? null,
            recipe_title: matched ? matched.title : p.recipe_title,
            reason: p.reason || "Sugerencia equilibrada de AGY",
          };
        });

      if (valid.length > 0) {
        return NextResponse.json({
          source: "agy",
          summary: agyRes.data.summary || "Menú semanal propuesto por AGY según tu nevera y agenda.",
          proposals: valid,
        });
      }
    }

    // Deterministic smart fallback using recipe recommender score
    const usedIds = new Set<number>();
    const fallbackProposals: ProposedSlot[] = emptySlots.map((slot) => {
      const dayEvents = events.filter((e) => e.start_at.startsWith(slot.plan_date));
      const busyEvening = slot.meal_slot === "dinner" && dayEvents.length > 0;
      const pool = recipes.filter((r) => {
        if (usedIds.has(r.id)) return false;
        if (busyEvening && r.prep_minutes + r.cook_minutes > 25) return false;
        if (slot.meal_slot === "dinner" && r.meal_type === "comida") return false;
        return true;
      });
      const pick = pool[0] || recipes.find((r) => !usedIds.has(r.id)) || recipes[0];
      if (pick) usedIds.add(pick.id);

      const reason =
        pick?.expiringMatches.length > 0
          ? `Aprovecha ${pick.expiringMatches[0].name}`
          : busyEvening
            ? "Cena rápida (día con agenda)"
            : pick?.coveragePercent >= 50
              ? `${pick.coveragePercent}% ya en despensa`
              : "Equilibrado para la semana";

      return {
        plan_date: slot.plan_date,
        meal_slot: slot.meal_slot,
        recipe_id: pick?.id ?? null,
        recipe_title: pick?.title ?? "Comida casera",
        reason,
      };
    });

    return NextResponse.json({
      source: "rules",
      summary: "Propuesta generada según ingredientes que caducan, despensa y agenda.",
      proposals: fallbackProposals,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error proponiendo menú" },
      { status: 500 }
    );
  }
}
