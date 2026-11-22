import { guessAisle } from "@/lib/aisles";

interface SearchHit {
  product_name?: string;
  product_name_es?: string;
  brands?: string | string[];
  image_small_url?: string;
  image_front_small_url?: string;
  image_url?: string;
}

export interface FoodSearchResult {
  name: string;
  brand: string | null;
  image_url: string | null;
  aisle: string;
}

const searchCache = new Map<string, { ts: number; items: FoodSearchResult[] }>();
const CACHE_TTL_MS = 1000 * 60 * 15;

export async function searchFoodProducts(
  query: string,
  timeoutMs = 5000
): Promise<FoodSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const cacheKey = q.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.items;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const apiUrl = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(
      q
    )}&page_size=12&langs=es`;
    const res = await fetch(apiUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "CasaHub/1.0 (local NAS kitchen app)" },
    });
    if (!res.ok) return [];

    const data = (await res.json()) as { hits?: SearchHit[] };
    const items: FoodSearchResult[] = [];
    const seen = new Set<string>();

    for (const h of data.hits ?? []) {
      const rawName = (h.product_name_es || h.product_name || "").trim();
      if (!rawName || seen.has(rawName.toLowerCase())) continue;
      seen.add(rawName.toLowerCase());

      const brandStr = Array.isArray(h.brands)
        ? h.brands[0] || null
        : typeof h.brands === "string" && h.brands.trim()
          ? h.brands.split(",")[0].trim()
          : null;

      items.push({
        name: rawName,
        brand: brandStr,
        image_url: h.image_small_url || h.image_front_small_url || h.image_url || null,
        aisle: guessAisle(rawName),
      });
      if (items.length >= 6) break;
    }

    searchCache.set(cacheKey, { ts: Date.now(), items });
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
