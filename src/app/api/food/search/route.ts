import { NextResponse } from "next/server";
import { guessAisle } from "@/lib/aisles";

interface OffProduct {
  product_name?: string;
  product_name_es?: string;
  brands?: string;
  image_front_small_url?: string;
  image_front_url?: string;
}

export interface FoodSearchResult {
  name: string;
  brand: string | null;
  image_url: string | null;
  aisle: string;
}

const searchCache = new Map<string, { ts: number; items: FoodSearchResult[] }>();
const CACHE_TTL_MS = 1000 * 60 * 15;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim();
    if (q.length < 2) {
      return NextResponse.json([]);
    }

    const cacheKey = q.toLowerCase();
    const cached = searchCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return NextResponse.json(cached.items);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    try {
      const apiUrl = `https://es.openfoodfacts.org/api/v2/search?q=${encodeURIComponent(
        q
      )}&fields=product_name,product_name_es,brands,image_front_small_url,image_front_url&page_size=10`;
      const res = await fetch(apiUrl, {
        signal: controller.signal,
        headers: { "User-Agent": "CasaHub/1.0 (local NAS kitchen app)" },
      });
      if (!res.ok) {
        return NextResponse.json([]);
      }
      const data = (await res.json()) as { products?: OffProduct[] };
      const items: FoodSearchResult[] = [];
      const seen = new Set<string>();

      for (const p of data.products ?? []) {
        const rawName = (p.product_name_es || p.product_name || "").trim();
        if (!rawName || seen.has(rawName.toLowerCase())) continue;
        seen.add(rawName.toLowerCase());
        items.push({
          name: rawName,
          brand: p.brands ? p.brands.split(",")[0].trim() : null,
          image_url: p.image_front_small_url || p.image_front_url || null,
          aisle: guessAisle(rawName),
        });
        if (items.length >= 6) break;
      }

      searchCache.set(cacheKey, { ts: Date.now(), items });
      return NextResponse.json(items);
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return NextResponse.json([]);
  }
}
