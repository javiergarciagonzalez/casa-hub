import { desc, eq } from "drizzle-orm";
import { getDb, type CasaHubDb } from "@/db";
import { favoriteProducts, type FavoriteProduct } from "@/db/schema";
import { guessAisle } from "@/lib/aisles";
import { normalizeText } from "@/lib/voice-commands";

export interface UpsertFavoriteInput {
  name: string;
  aisle?: string;
  image_url?: string | null;
  source?: string;
  incrementBy?: number;
}

export function listFavoriteProducts(db: CasaHubDb = getDb()): FavoriteProduct[] {
  return db
    .select()
    .from(favoriteProducts)
    .orderBy(desc(favoriteProducts.purchase_count), desc(favoriteProducts.last_purchased_at))
    .all();
}

export function upsertFavoriteProduct(
  input: UpsertFavoriteInput,
  db: CasaHubDb = getDb()
): FavoriteProduct {
  const cleanName = input.name.trim();
  const norm = normalizeText(cleanName);
  const now = new Date().toISOString();

  const existing = db
    .select()
    .from(favoriteProducts)
    .where(eq(favoriteProducts.normalized_name, norm))
    .get();

  if (existing) {
    return db
      .update(favoriteProducts)
      .set({
        purchase_count: existing.purchase_count + (input.incrementBy ?? 1),
        image_url: input.image_url ?? existing.image_url,
        aisle: input.aisle || existing.aisle,
        last_purchased_at: now,
      })
      .where(eq(favoriteProducts.id, existing.id))
      .returning()
      .get();
  }

  return db
    .insert(favoriteProducts)
    .values({
      name: cleanName,
      normalized_name: norm,
      aisle: input.aisle?.trim() || guessAisle(cleanName),
      image_url: input.image_url ?? null,
      source: input.source || "manual",
      purchase_count: input.incrementBy ?? 1,
      last_purchased_at: now,
      created_at: now,
    })
    .returning()
    .get();
}

export function updateFavoriteProductAisle(
  id: number,
  aisle: string,
  db: CasaHubDb = getDb()
): FavoriteProduct | null {
  const existing = db
    .select()
    .from(favoriteProducts)
    .where(eq(favoriteProducts.id, id))
    .get();
  if (!existing) return null;
  return db
    .update(favoriteProducts)
    .set({ aisle: aisle.trim() || "otros" })
    .where(eq(favoriteProducts.id, id))
    .returning()
    .get();
}

export function deleteFavoriteProduct(id: number, db: CasaHubDb = getDb()): boolean {
  const existing = db
    .select()
    .from(favoriteProducts)
    .where(eq(favoriteProducts.id, id))
    .get();
  if (!existing) return false;
  db.delete(favoriteProducts).where(eq(favoriteProducts.id, id)).run();
  return true;
}

const NOISE_LINE_REGEX =
  /^(total|subtotal|iva|descuento|ahorro|envio|envío|gastos|pedido|fecha|entrega|direccion|dirección|tarjeta|pago|importe|unidades|cantidad|precio|carrefour|club|cheque|resumen|gracias|hola)/i;

export function parseOrderLinesFallback(rawText: string): string[] {
  const lines = rawText
    .split(/\r?\n|;+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3);

  const products: string[] = [];
  for (const line of lines) {
    if (NOISE_LINE_REGEX.test(line)) continue;
    // Strip prices (12,95 €), leading counts (2 x ), and weight/ean noise
    const cleaned = line
      .replace(/^\d+\s*[xX×]\s*/g, "")
      .replace(/\d+[.,]\d{2}\s*€?/g, "")
      .replace(/€/g, "")
      .replace(/\b\d+\s*(ud|uds|unidades)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();

    if (cleaned.length >= 3 && !/^\d+$/.test(cleaned)) {
      products.push(cleaned);
    }
  }
  return Array.from(new Set(products));
}

export async function extractProductsFromOrderText(rawText: string): Promise<string[]> {
  const ollamaUrl = process.env.OLLAMA_URL || "http://ollama:11434";
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const truncated = rawText.slice(0, 6000);
    const res = await fetch(`${ollamaUrl.replace(/\/$/, "")}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        format: "json",
        keep_alive: "30m",
        options: { temperature: 0, num_predict: 500 },
        messages: [
          {
            role: "system",
            content:
              'Extrae los productos de supermercado (comida, bebida, hogar) del texto de un pedido o ticket de Carrefour. Ignora precios, totales, fechas, direcciones y gastos de envío. Devuelve JSON: {"products": ["Leche entera", "Pechuga de pollo", ...]} con nombres limpios en español.',
          },
          { role: "user", content: truncated },
        ],
      }),
    });

    if (!res.ok) return parseOrderLinesFallback(rawText);
    const json = (await res.json()) as { message?: { content?: string } };
    const content = json?.message?.content;
    if (!content) return parseOrderLinesFallback(rawText);

    const parsed = JSON.parse(content) as { products?: unknown[] };
    if (!Array.isArray(parsed?.products)) return parseOrderLinesFallback(rawText);

    const clean = parsed.products
      .filter((p): p is string => typeof p === "string" && p.trim().length >= 2)
      .map((p) => p.trim());
    return clean.length > 0 ? Array.from(new Set(clean)) : parseOrderLinesFallback(rawText);
  } catch {
    return parseOrderLinesFallback(rawText);
  } finally {
    clearTimeout(timeout);
  }
}
