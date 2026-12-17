import { NextResponse } from "next/server";
import { callAgyAnalyze } from "@/lib/agy-client";
import { guessAisle } from "@/lib/aisles";
import { createRecipe } from "@/lib/repos/recipes";
import { isSafePublicHttpUrl } from "@/lib/recipe-importer";

interface AgyRecipePayload {
  title: string;
  description?: string;
  prep_minutes?: number;
  cook_minutes?: number;
  servings?: number;
  tags?: string[];
  ingredients: Array<{
    name: string;
    quantity: number | null;
    unit: string;
  }>;
  steps: Array<{
    text: string;
    timerMinutes?: number | null;
  }>;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      input?: string;
      save?: boolean;
    };

    const rawInput = (body.input || "").trim();
    if (!rawInput) {
      return NextResponse.json(
        { error: "Escribe una idea de plato o pega un enlace" },
        { status: 400 }
      );
    }

    let extraPageText = "";
    const urlMatch = rawInput.match(/https?:\/\/[^\s]+/i);
    const sourceUrl = urlMatch?.[0] && isSafePublicHttpUrl(urlMatch[0]) ? urlMatch[0] : null;

    if (sourceUrl) {
      try {
        const res = await fetch(sourceUrl, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; CasaHub/1.0)" },
          signal: AbortSignal.timeout(7000),
        });
        if (res.ok) {
          const html = await res.text();
          // Extract title and meta description for Reels/TikTok/YouTube/pages without JSON-LD
          const titleM = html.match(/<title[^>]*>([^<]+)<\/title>/i);
          const ogDescM = html.match(
            /<meta[^>]+(?:property="og:description"|name="description")[^>]+content="([^"]+)"/i
          );
          const ogTitleM = html.match(
            /<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i
          );
          const textBody = html
            .replace(/<script[\s\S]*?<\/script>/gi, " ")
            .replace(/<style[\s\S]*?<\/style>/gi, " ")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .slice(0, 3500);
          extraPageText = `Título web: ${ogTitleM?.[1] || titleM?.[1] || ""}\nDescripción: ${ogDescM?.[1] || ""}\nExtracto: ${textBody}`;
        }
      } catch {
        // Proceed with URL string only
      }
    }

    const prompt = `Convierte esta petición o enlace en una receta práctica en ESPAÑOL para cocinar en casa (2 personas por defecto).
Si el usuario ha pegado un enlace (por ejemplo de Instagram, TikTok, YouTube o blog) y hay texto extraído, extrae la receta real; si es una idea ("cena rápida con calabacín en airfryer"), créala clara y deliciosa.
Incluye timerMinutes en los pasos que tengan cocción/horno/airfryer.

Entrada del usuario: ${rawInput}
${extraPageText ? `\nContenido obtenido de la URL:\n${extraPageText}` : ""}`;

    const schema = {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        prep_minutes: { type: "number" },
        cook_minutes: { type: "number" },
        servings: { type: "number" },
        tags: { type: "array", items: { type: "string" } },
        ingredients: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              quantity: { type: ["number", "null"] },
              unit: { type: "string" },
            },
            required: ["name", "quantity", "unit"],
          },
        },
        steps: {
          type: "array",
          items: {
            type: "object",
            properties: {
              text: { type: "string" },
              timerMinutes: { type: ["number", "null"] },
            },
            required: ["text"],
          },
        },
      },
      required: ["title", "ingredients", "steps"],
    };

    const agyRes = await callAgyAnalyze<AgyRecipePayload>({
      prompt,
      jsonSchema: schema,
      timeoutMs: 45_000,
    });

    if (!agyRes.ok || !agyRes.data?.title) {
      return NextResponse.json(
        { error: agyRes.ok ? "No se pudo estructurar la receta" : agyRes.error },
        { status: 502 }
      );
    }

    const draft = {
      title: agyRes.data.title.trim(),
      description: agyRes.data.description?.trim() || "Receta generada con AGY",
      source_url: sourceUrl,
      prep_minutes: agyRes.data.prep_minutes ?? 10,
      cook_minutes: agyRes.data.cook_minutes ?? 15,
      servings: agyRes.data.servings ?? 2,
      tags: Array.isArray(agyRes.data.tags) ? agyRes.data.tags : ["rápida"],
      ingredients: (agyRes.data.ingredients || []).map((i) => ({
        name: i.name,
        quantity: i.quantity ?? null,
        unit: i.unit || "",
        aisle: guessAisle(i.name),
      })),
      steps: (agyRes.data.steps || []).map((s) =>
        s.timerMinutes && s.timerMinutes > 0
          ? { text: s.text, timerMinutes: Math.round(s.timerMinutes) }
          : { text: s.text }
      ),
    };

    if (body.save) {
      const saved = createRecipe(draft);
      return NextResponse.json({ recipe: saved }, { status: 201 });
    }

    return NextResponse.json({ draft });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error generando receta" },
      { status: 500 }
    );
  }
}
