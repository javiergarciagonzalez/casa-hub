import { guessAisle } from "@/lib/aisles";

export interface RecipeIngredient {
  name: string;
  quantity: number | null;
  unit: string;
  aisle: string;
}

export interface RecipeStep {
  text: string;
  timerMinutes?: number;
}

export interface ImportedRecipeDraft {
  title: string;
  description: string;
  image_url: string;
  source_url: string;
  prep_minutes: number;
  cook_minutes: number;
  servings: number;
  tags: string[];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
}

export function parseIsoDurationMinutes(duration: unknown): number | null {
  if (typeof duration !== "string") return null;
  const match = duration.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!match) return null;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const mins = Number(match[3] ?? 0);
  const secs = Number(match[4] ?? 0);
  const total = days * 1440 + hours * 60 + mins + (secs >= 30 ? 1 : 0);
  return total > 0 ? total : null;
}

export function parseServingsNumber(yieldVal: unknown): number {
  if (typeof yieldVal === "number" && yieldVal > 0) return Math.round(yieldVal);
  if (Array.isArray(yieldVal) && yieldVal.length > 0) {
    return parseServingsNumber(yieldVal[0]);
  }
  if (typeof yieldVal === "string") {
    const match = yieldVal.match(/(\d+)/);
    if (match) {
      const n = Number(match[1]);
      if (n > 0) return n;
    }
  }
  return 2;
}

export function parseIngredientLine(raw: string): RecipeIngredient {
  const clean = raw.replace(/\s+/g, " ").trim();
  const match = clean.match(
    /^(\d+(?:[.,/]\d+)?)\s*(g|gr|gramos|kg|ml|l|litros|cucharadas?|cucharaditas?|cdas?|cdtas?|tazas?|ud|uds|unidades?|dientes?|pizcas?)?\s+(?:de\s+)?(.+)$/i
  );

  if (match) {
    const numStr = match[1].replace(",", ".");
    let qty: number | null = null;
    if (numStr.includes("/")) {
      const [a, b] = numStr.split("/").map(Number);
      if (a && b) qty = Number((a / b).toFixed(2));
    } else {
      const parsed = Number(numStr);
      if (Number.isFinite(parsed)) qty = parsed;
    }
    const unit = match[2] || "ud";
    const name = match[3].trim();
    return {
      name,
      quantity: qty,
      unit,
      aisle: guessAisle(name),
    };
  }

  return {
    name: clean,
    quantity: null,
    unit: "",
    aisle: guessAisle(clean),
  };
}

export function detectTimerMinutes(text: string): number | undefined {
  const match = text.match(/(\d+)\s*(?:minutos|minuto|mins|min)\b/i);
  if (match) {
    const mins = Number(match[1]);
    if (mins > 0 && mins <= 300) return mins;
  }
  return undefined;
}

function findRecipeNode(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== "object") return null;

  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }

  const obj = data as Record<string, unknown>;
  const typeVal = obj["@type"];
  const isRecipe =
    typeVal === "Recipe" ||
    (Array.isArray(typeVal) && typeVal.includes("Recipe"));

  if (isRecipe) return obj;

  if (Array.isArray(obj["@graph"])) {
    const found = findRecipeNode(obj["@graph"]);
    if (found) return found;
  }

  return null;
}

function extractImageUrl(img: unknown): string {
  if (typeof img === "string") return img;
  if (Array.isArray(img) && img.length > 0) return extractImageUrl(img[0]);
  if (img && typeof img === "object" && "url" in img) {
    const u = (img as { url?: unknown }).url;
    if (typeof u === "string") return u;
  }
  return "";
}

function extractSteps(instructions: unknown): RecipeStep[] {
  if (!instructions) return [];
  if (typeof instructions === "string") {
    return instructions
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((text) => ({ text, timerMinutes: detectTimerMinutes(text) }));
  }

  if (Array.isArray(instructions)) {
    const steps: RecipeStep[] = [];
    for (const item of instructions) {
      if (typeof item === "string") {
        const text = item.trim();
        if (text) steps.push({ text, timerMinutes: detectTimerMinutes(text) });
      } else if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        if (typeof obj.text === "string" && obj.text.trim()) {
          const text = obj.text.trim();
          steps.push({ text, timerMinutes: detectTimerMinutes(text) });
        } else if (Array.isArray(obj.itemListElement)) {
          steps.push(...extractSteps(obj.itemListElement));
        }
      }
    }
    return steps;
  }

  return [];
}

export function extractRecipeFromHtml(
  html: string,
  sourceUrl: string
): ImportedRecipeDraft | null {
  const regex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(html)) !== null) {
    const rawJson = match[1].trim();
    if (!rawJson) continue;
    try {
      const parsed = JSON.parse(rawJson);
      const node = findRecipeNode(parsed);
      if (!node) continue;

      const title =
        typeof node.name === "string" && node.name.trim()
          ? node.name.trim()
          : "Receta importada";
      const description =
        typeof node.description === "string" ? node.description.trim() : "";
      const image_url = extractImageUrl(node.image);
      const prep_minutes = parseIsoDurationMinutes(node.prepTime) ?? 15;
      const cook_minutes = parseIsoDurationMinutes(node.cookTime) ?? 20;
      const servings = parseServingsNumber(node.recipeYield);

      const rawIngredients = Array.isArray(node.recipeIngredient)
        ? node.recipeIngredient.filter((x): x is string => typeof x === "string")
        : [];
      const ingredients = rawIngredients.map(parseIngredientLine);
      const steps = extractSteps(node.recipeInstructions);

      const tags: string[] = [];
      if (typeof node.recipeCategory === "string" && node.recipeCategory.trim()) {
        tags.push(node.recipeCategory.trim().toLowerCase());
      } else if (Array.isArray(node.recipeCategory)) {
        for (const c of node.recipeCategory) {
          if (typeof c === "string" && c.trim()) tags.push(c.trim().toLowerCase());
        }
      }

      return {
        title,
        description,
        image_url,
        source_url: sourceUrl,
        prep_minutes,
        cook_minutes,
        servings,
        tags,
        ingredients,
        steps,
      };
    } catch {
      // Try next script block
    }
  }

  return null;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readMetaContent(html: string, attrName: string, attrValue: string): string {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re1 = new RegExp(
    `<meta[^>]*${attrName}=["']${escaped}["'][^>]*content=["']([^"']+)["'][^>]*>`,
    "i"
  );
  const re2 = new RegExp(
    `<meta[^>]*content=["']([^"']+)["'][^>]*${attrName}=["']${escaped}["'][^>]*>`,
    "i"
  );
  const m = html.match(re1) || html.match(re2);
  return m?.[1] ? decodeHtmlEntities(m[1]) : "";
}

export function extractOpenGraphFallback(
  html: string,
  sourceUrl: string
): ImportedRecipeDraft | null {
  const ogTitle = readMetaContent(html, "property", "og:title");
  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = ogTitle || (titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1]) : "");
  const title = rawTitle.replace(/\s*[|\-–—]\s*[^|\-–—]{2,40}$/, "").trim() || rawTitle.trim();

  if (!title) return null;

  const description =
    readMetaContent(html, "property", "og:description") ||
    readMetaContent(html, "name", "description") ||
    "";
  const image_url = readMetaContent(html, "property", "og:image") || "";

  return {
    title,
    description,
    image_url,
    source_url: sourceUrl,
    prep_minutes: 15,
    cook_minutes: 20,
    servings: 2,
    tags: ["importada"],
    ingredients: [],
    steps: [
      {
        text: `Receta guardada desde enlace externo. Consulta la receta original en: ${sourceUrl}`,
      },
    ],
  };
}

export function extractVisibleTextForLlm(html: string, maxChars = 6000): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<\/(p|div|li|h1|h2|h3|h4|br|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, maxChars);
}

export function extractFirstUrlFromText(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s<>"')]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;!?]+$/, "");
}

export function isSafePublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
