import { AISLES, guessAisle, type AisleKey } from "@/lib/aisles";
import { normalizeSearchText } from "@/lib/recipe-picker";
import {
  findMatchingPantryItem,
  parseQuantityAndUnit,
} from "@/lib/pantry-quick-add";
import { callAgyAnalyze } from "@/lib/agy-client";
import type { PantryItemDTO } from "@/lib/repos/pantry";

export interface RawShoppingItem {
  id: number;
  name: string;
  quantity: string;
  aisle: string;
  image_url?: string | null;
}

export interface OptimizedShoppingItem {
  name: string;
  quantity: string;
  aisle: AisleKey;
  image_url?: string | null;
  in_pantry?: string | null;
}

export interface OptimizeShoppingResult {
  originalCount: number;
  optimizedCount: number;
  summary: string;
  source: "ai" | "rules";
  items: OptimizedShoppingItem[];
}

const VALID_AISLES = new Set<string>(AISLES.map((a) => a.key));

function sanitizeAisle(aisle: string | undefined, fallbackName: string): AisleKey {
  const guessed = guessAisle(fallbackName);
  if (aisle && aisle !== "otros" && VALID_AISLES.has(aisle)) {
    return aisle as AisleKey;
  }
  return guessed;
}

/**
 * Normalizes an ingredient/product name to detect duplicates like:
 * "Sal", "Sal fina", "Sal al gusto", "Dientes de ajo" -> "ajo"
 */
export function normalizeIngredientKey(name: string): string {
  let s = normalizeSearchText(name);
  s = s
    .replace(/^(dientes?|cabezas?|pizca|chorrito|chorro|cucharadas?|ramitas?|hojas?|tazas?|vasos?)\s+de\s+/i, "")
    .replace(/\b(al gusto|para decorar|opcional|fresco|fresca|picado|picada|rallado|rallada|troceado|troceada|fina|gorda|marina|molida|negra|virgen extra|suave)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s === "aove") s = "aceite de oliva";
  return s;
}

export function findEquivalentShoppingIds(
  targetName: string,
  items: Array<{ id: number; name: string }>
): number[] {
  const targetKey = normalizeIngredientKey(targetName);
  const targetNorm = normalizeSearchText(targetName);
  if (!targetKey && !targetNorm) return [];

  return items
    .filter((item) => {
      const itemNorm = normalizeSearchText(item.name);
      const itemKey = normalizeIngredientKey(item.name);
      if (itemNorm === targetNorm || itemKey === targetKey) return true;
      // Singular/plural simple match (e.g. "ajo" vs "ajos", "tomate" vs "tomates")
      if (
        (itemKey && targetKey && (itemKey === `${targetKey}s` || `${itemKey}s` === targetKey)) ||
        (itemKey && targetKey && (itemKey === `${targetKey}es` || `${itemKey}es` === targetKey))
      ) {
        return true;
      }
      return false;
    })
    .map((item) => item.id);
}

function formatMergedQuantity(
  entries: Array<{ quantity: number; unit: string }>
): string {
  if (entries.length === 0) return "1 ud";

  // Group by compatible unit
  const byUnit = new Map<string, number>();
  for (const e of entries) {
    let qty = e.quantity;
    let unit = e.unit.toLowerCase();

    if (unit === "kg") {
      qty *= 1000;
      unit = "g";
    } else if (unit === "l") {
      qty *= 1000;
      unit = "ml";
    }

    byUnit.set(unit, (byUnit.get(unit) ?? 0) + qty);
  }

  // Prefer the main unit with largest value or first unit
  const parts: string[] = [];
  for (const [unit, total] of byUnit.entries()) {
    if (unit === "g" && total >= 1000) {
      parts.push(`${Number((total / 1000).toFixed(2))} kg`);
    } else if (unit === "ml" && total >= 1000) {
      parts.push(`${Number((total / 1000).toFixed(2))} l`);
    } else if (unit === "cda" || unit === "manojo") {
      parts.push(`1 ${unit === "cda" ? "bote/botella" : unit}`);
    } else {
      parts.push(`${Number(total.toFixed(1))} ${unit}`);
    }
  }

  return parts.join(" + ");
}

function capitalizeFirst(str: string): string {
  const s = str.trim();
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function optimizeShoppingListDeterministic(
  items: RawShoppingItem[],
  pantryItems: PantryItemDTO[] = []
): OptimizeShoppingResult {
  const groups = new Map<
    string,
    {
      displayName: string;
      aisle: AisleKey;
      image_url: string | null;
      quantities: Array<{ quantity: number; unit: string }>;
    }
  >();

  for (const item of items) {
    const baseKey = normalizeIngredientKey(item.name) || normalizeSearchText(item.name);
    // Merge simple plural key into singular if it already exists
    let groupKey = baseKey;
    if (!groups.has(groupKey)) {
      if (groupKey.endsWith("s") && groups.has(groupKey.slice(0, -1))) {
        groupKey = groupKey.slice(0, -1);
      } else if (groups.has(`${groupKey}s`)) {
        // Rename existing plural key to singular or reuse it
        groupKey = `${groupKey}s`;
      }
    }

    const parsed = parseQuantityAndUnit(item.quantity);
    const existing = groups.get(groupKey);
    if (existing) {
      existing.quantities.push(parsed);
      if (!existing.image_url && item.image_url) {
        existing.image_url = item.image_url;
      }
    } else {
      groups.set(groupKey, {
        displayName: capitalizeFirst(baseKey || item.name),
        aisle: sanitizeAisle(item.aisle, item.name),
        image_url: item.image_url ?? null,
        quantities: [parsed],
      });
    }
  }

  const optimized: OptimizedShoppingItem[] = Array.from(groups.values()).map(
    (g) => {
      const pantryMatch = findMatchingPantryItem(g.displayName, pantryItems);
      return {
        name: g.displayName,
        quantity: formatMergedQuantity(g.quantities),
        aisle: g.aisle,
        image_url: g.image_url,
        in_pantry: pantryMatch
          ? `${pantryMatch.quantity} ${pantryMatch.unit}`
          : null,
      };
    }
  );

  optimized.sort((a, b) => a.aisle.localeCompare(b.aisle) || a.name.localeCompare(b.name, "es"));

  const mergedCount = items.length - optimized.length;
  const summary =
    mergedCount > 0
      ? `Se han agrupado ${mergedCount} elementos repetidos (${items.length} → ${optimized.length}).`
      : `Lista revisada (${optimized.length} productos ordenados por pasillo).`;

  return {
    originalCount: items.length,
    optimizedCount: optimized.length,
    summary,
    source: "rules",
    items: optimized,
  };
}

export async function optimizeShoppingListWithAI(
  items: RawShoppingItem[],
  pantryItems: PantryItemDTO[] = []
): Promise<OptimizeShoppingResult> {
  if (items.length <= 1) {
    return optimizeShoppingListDeterministic(items, pantryItems);
  }

  const ollamaUrl = (process.env.OLLAMA_URL || "http://ollama:11434").replace(
    /\/$/,
    ""
  );
  // Check available model or use configured one
  const configuredModel = process.env.OLLAMA_MODEL || "qwen2.5:3b";

  const compactList = items.map((i) => ({
    name: i.name,
    quantity: i.quantity,
    aisle: i.aisle,
  }));

  const pantryNames = pantryItems
    .slice(0, 40)
    .map((p) => `${p.name} (${p.quantity} ${p.unit})`);

  const validAisleKeys = AISLES.map((a) => a.key).join(", ");
  const prompt = `Eres un asistente doméstico experto en compras de supermercado en España.
Analiza esta lista de la compra generada desde recetas y devuélvela limpia, unificada y práctica para ir al súper:
1. Une ingredientes repetidos o equivalentes (ej. "sal", "sal fina", "1 pizca de sal" -> un único ítem "Sal", "1 paquete" o "1 ud"; "diente de ajo" + "ajos" -> "Ajos", "1 malla").
2. Suma las cantidades cuando tenga sentido (ej. 200 g + 300 g = 500 g) y convierte medidas de receta ("2 cucharadas", "1 chorrito", "al gusto") a unidades prácticas de supermercado ("1 botella", "1 bote", "1 ud").
3. Corrige el pasillo usando SOLO una de estas claves: ${validAisleKeys}.
4. Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "summary": "Frase breve en español explicando qué se ha agrupado o simplificado",
  "items": [
    { "name": "Nombre limpio en español", "quantity": "Cantidad práctica", "aisle": "clave_pasillo" }
  ]
}

Lista actual (${items.length} ítems):
${JSON.stringify(compactList)}

En tu despensa ya hay:
${JSON.stringify(pantryNames)}`;

  try {
    // 1. Try AGY first (fast, high quality Spanish culinary grouping)
    const agySchema = {
      type: "object",
      properties: {
        summary: { type: "string" },
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              quantity: { type: "string" },
              aisle: { type: "string" },
            },
            required: ["name", "quantity", "aisle"],
          },
        },
      },
      required: ["summary", "items"],
    };

    const imageByNorm = new Map<string, string>();
    for (const orig of items) {
      if (orig.image_url) {
        imageByNorm.set(normalizeIngredientKey(orig.name), orig.image_url);
      }
    }

    const agyRes = await callAgyAnalyze<{
      summary?: string;
      items?: Array<{ name?: string; quantity?: string; aisle?: string }>;
    }>({
      prompt,
      jsonSchema: agySchema,
      timeoutMs: 25_000,
    });

    if (agyRes.ok && Array.isArray(agyRes.data?.items) && agyRes.data.items.length > 0) {
      const cleanedAgy: OptimizedShoppingItem[] = agyRes.data.items
        .filter((it) => typeof it?.name === "string" && it.name.trim().length > 0)
        .map((it) => {
          const cleanName = it.name!.trim();
          const key = normalizeIngredientKey(cleanName);
          const pantryMatch = findMatchingPantryItem(cleanName, pantryItems);
          return {
            name: cleanName,
            quantity:
              typeof it.quantity === "string" && it.quantity.trim()
                ? it.quantity.trim()
                : "1 ud",
            aisle: sanitizeAisle(it.aisle, cleanName),
            image_url: imageByNorm.get(key) ?? null,
            in_pantry: pantryMatch
              ? `${pantryMatch.quantity} ${pantryMatch.unit}`
              : null,
          };
        });
      if (cleanedAgy.length > 0) {
        return {
          originalCount: items.length,
          optimizedCount: cleanedAgy.length,
          summary:
            typeof agyRes.data.summary === "string" && agyRes.data.summary.trim()
              ? agyRes.data.summary.trim()
              : `Lista optimizada con AGY (${items.length} → ${cleanedAgy.length} productos).`,
          source: "ai",
          items: cleanedAgy,
        };
      }
    }

    // 2. Fallback to local Ollama if AGY is unavailable
    let model = configuredModel;
    try {
      const tagsRes = await fetch(`${ollamaUrl}/api/tags`, {
        signal: AbortSignal.timeout(2000),
      });
      if (tagsRes.ok) {
        const tagsJson = (await tagsRes.json()) as {
          models?: Array<{ name: string }>;
        };
        const installed = tagsJson.models?.map((m) => m.name) ?? [];
        if (installed.length > 0 && !installed.includes(model)) {
          model = installed[0];
        }
      }
    } catch {
      // Proceed with configuredModel or let chat timeout fast
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 22_000);

    try {
      const res = await fetch(`${ollamaUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: false,
          format: "json",
          messages: [{ role: "user", content: prompt }],
          options: { temperature: 0.1 },
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        return optimizeShoppingListDeterministic(items, pantryItems);
      }

      const data = (await res.json()) as {
        message?: { content?: string };
      };
      const rawText = data?.message?.content?.trim();
      if (!rawText) {
        return optimizeShoppingListDeterministic(items, pantryItems);
      }

      const parsed = JSON.parse(rawText) as {
        summary?: string;
        items?: Array<{ name?: string; quantity?: string; aisle?: string }>;
      };

      if (!Array.isArray(parsed.items) || parsed.items.length === 0) {
        return optimizeShoppingListDeterministic(items, pantryItems);
      }

      const imageByNorm = new Map<string, string>();
      for (const orig of items) {
        if (orig.image_url) {
          imageByNorm.set(normalizeIngredientKey(orig.name), orig.image_url);
        }
      }

      const cleaned: OptimizedShoppingItem[] = parsed.items
        .filter((it) => typeof it?.name === "string" && it.name.trim().length > 0)
        .map((it) => {
          const cleanName = it.name!.trim();
          const key = normalizeIngredientKey(cleanName);
          const pantryMatch = findMatchingPantryItem(cleanName, pantryItems);
          return {
            name: cleanName,
            quantity:
              typeof it.quantity === "string" && it.quantity.trim()
                ? it.quantity.trim()
                : "1 ud",
            aisle: sanitizeAisle(it.aisle, cleanName),
            image_url: imageByNorm.get(key) ?? null,
            in_pantry: pantryMatch
              ? `${pantryMatch.quantity} ${pantryMatch.unit}`
              : null,
          };
        });

      if (cleaned.length === 0) {
        return optimizeShoppingListDeterministic(items, pantryItems);
      }

      return {
        originalCount: items.length,
        optimizedCount: cleaned.length,
        summary:
          typeof parsed.summary === "string" && parsed.summary.trim()
            ? parsed.summary.trim()
            : `Lista optimizada con IA (${items.length} → ${cleaned.length} productos).`,
        source: "ai",
        items: cleaned,
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return optimizeShoppingListDeterministic(items, pantryItems);
  }
}
