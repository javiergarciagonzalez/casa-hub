import {
  detectTimerMinutes,
  extractOpenGraphFallback,
  extractRecipeFromHtml,
  extractVisibleTextForLlm,
  isSafePublicHttpUrl,
  parseIngredientLine,
  type ImportedRecipeDraft,
} from "@/lib/recipe-importer";
import { getMealieConfig, importUrlViaMealie } from "@/lib/mealie";
import {
  createRecipe,
  findRecipeBySourceUrl,
  type RecipeDTO,
} from "@/lib/repos/recipes";
import { emitWallEvent } from "@/lib/wall-events";

export type ImportDraftResult =
  | { ok: true; draft: ImportedRecipeDraft; source: "mealie" | "jsonld" | "ollama" | "opengraph" }
  | { ok: false; error: string; status: number };

export type ImportAndSaveResult =
  | {
      ok: true;
      recipe: RecipeDTO;
      alreadyExisted: boolean;
      source?: "mealie" | "jsonld" | "ollama" | "opengraph";
    }
  | { ok: false; error: string; status: number };

async function tryExtractWithOllama(
  html: string,
  url: string,
  ogFallback: ImportedRecipeDraft | null
): Promise<ImportedRecipeDraft | null> {
  const ollamaUrl = (process.env.OLLAMA_URL || "http://ollama:11434").replace(/\/$/, "");
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b";
  const text = extractVisibleTextForLlm(html, 5000);
  if (!text || text.length < 80) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const prompt = `Extrae la receta de este texto web en español y responde SOLO con un JSON válido con esta estructura exacta (sin markdown):
{"title":"nombre","description":"breve descripción","prep_minutes":15,"cook_minutes":20,"servings":2,"tags":["tag1"],"ingredients":["200 g harina","2 huevos"],"steps":["Paso 1...","Paso 2..."]}
Si no hay una receta clara en el texto, responde {"not_recipe":true}.

URL: ${url}
TEXTO:
${text}`;

    const res = await fetch(`${ollamaUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        format: "json",
        options: { temperature: 0.1 },
      }),
    });
    if (!res.ok) return null;

    const data = (await res.json()) as { response?: string };
    if (!data.response) return null;

    const parsed = JSON.parse(data.response) as {
      not_recipe?: boolean;
      title?: string;
      description?: string;
      prep_minutes?: number;
      cook_minutes?: number;
      servings?: number;
      tags?: string[];
      ingredients?: string[];
      steps?: string[];
    };

    if (parsed.not_recipe || !parsed.title) return null;

    const ingredients = Array.isArray(parsed.ingredients)
      ? parsed.ingredients
          .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
          .map(parseIngredientLine)
      : [];

    const steps = Array.isArray(parsed.steps)
      ? parsed.steps
          .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
          .map((t) => ({ text: t.trim(), timerMinutes: detectTimerMinutes(t) }))
      : [];

    if (ingredients.length === 0 && steps.length === 0) {
      return null;
    }

    return {
      title: parsed.title.trim(),
      description:
        typeof parsed.description === "string"
          ? parsed.description.trim()
          : ogFallback?.description || "",
      image_url: ogFallback?.image_url || "",
      source_url: url,
      prep_minutes:
        typeof parsed.prep_minutes === "number" && parsed.prep_minutes > 0
          ? Math.round(parsed.prep_minutes)
          : 15,
      cook_minutes:
        typeof parsed.cook_minutes === "number" && parsed.cook_minutes > 0
          ? Math.round(parsed.cook_minutes)
          : 20,
      servings:
        typeof parsed.servings === "number" && parsed.servings > 0
          ? Math.round(parsed.servings)
          : 2,
      tags: Array.isArray(parsed.tags)
        ? parsed.tags
            .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
            .map((t) => t.trim().toLowerCase())
        : ["importada"],
      ingredients,
      steps,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function importRecipeDraftFromUrl(
  rawUrl: string
): Promise<ImportDraftResult> {
  const url = rawUrl.trim();
  if (!url || !isSafePublicHttpUrl(url)) {
    return {
      ok: false,
      error: "URL inválida. Debe empezar por http:// o https:// pública.",
      status: 400,
    };
  }

  // 1. Mealie recipe-scrapers in the background if configured
  const mealieCfg = await getMealieConfig();
  if (mealieCfg) {
    const viaMealie = await importUrlViaMealie(url);
    if (viaMealie.ok && viaMealie.recipe) {
      return {
        ok: true,
        source: "mealie",
        draft: {
          title: viaMealie.recipe.name,
          description: viaMealie.recipe.description,
          image_url: viaMealie.recipe.image_url,
          source_url: viaMealie.recipe.org_url || url,
          prep_minutes: viaMealie.recipe.prep_minutes,
          cook_minutes: viaMealie.recipe.cook_minutes,
          servings: viaMealie.recipe.servings,
          tags: viaMealie.recipe.tags,
          ingredients: viaMealie.recipe.ingredients,
          steps: viaMealie.recipe.steps,
        },
      };
    }
  }

  // 2. Direct HTML fetch -> JSON-LD -> Ollama -> OpenGraph fallback
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
      },
    });

    if (!res.ok) {
      return {
        ok: false,
        error: `No se pudo descargar la página (HTTP ${res.status})`,
        status: 400,
      };
    }

    const html = await res.text();
    const jsonLdDraft = extractRecipeFromHtml(html, url);
    if (jsonLdDraft) {
      return { ok: true, draft: jsonLdDraft, source: "jsonld" };
    }

    const ogFallback = extractOpenGraphFallback(html, url);
    const ollamaDraft = await tryExtractWithOllama(html, url, ogFallback);
    if (ollamaDraft) {
      return { ok: true, draft: ollamaDraft, source: "ollama" };
    }

    if (ogFallback) {
      return { ok: true, draft: ogFallback, source: "opengraph" };
    }

    return {
      ok: false,
      error: "No se pudo extraer ninguna receta ni título válido de esa URL.",
      status: 404,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Error de red al descargar la receta",
      status: 500,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function importAndSaveRecipeFromUrl(
  rawUrl: string
): Promise<ImportAndSaveResult> {
  const url = rawUrl.trim();
  if (!url || !isSafePublicHttpUrl(url)) {
    return {
      ok: false,
      error: "URL inválida. Debe empezar por http:// o https:// pública.",
      status: 400,
    };
  }

  const existing = findRecipeBySourceUrl(url);
  if (existing) {
    return { ok: true, recipe: existing, alreadyExisted: true };
  }

  const imported = await importRecipeDraftFromUrl(url);
  if (!imported.ok) {
    return imported;
  }

  const saved = createRecipe({
    title: imported.draft.title,
    description: imported.draft.description || null,
    image_url: imported.draft.image_url || null,
    source_url: imported.draft.source_url || url,
    prep_minutes: imported.draft.prep_minutes,
    cook_minutes: imported.draft.cook_minutes,
    servings: imported.draft.servings,
    tags: imported.draft.tags,
    ingredients: imported.draft.ingredients,
    steps: imported.draft.steps,
  });

  emitWallEvent({
    type: "data_updated",
    scope: "all",
    title: "Receta añadida al recetario",
    subtitle: saved.title,
    imageUrl: saved.image_url,
  });

  return {
    ok: true,
    recipe: saved,
    alreadyExisted: false,
    source: imported.source,
  };
}
