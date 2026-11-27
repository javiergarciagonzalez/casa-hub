import { guessAisle } from "@/lib/aisles";
import { listFavoriteProducts } from "@/lib/repos/favorites";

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

const COMMON_SPANISH_GROCERIES: Array<{ name: string; aisle: string }> = [
  { name: "Leche entera", aisle: "lacteos" },
  { name: "Leche semidesnatada", aisle: "lacteos" },
  { name: "Leche sin lactosa", aisle: "lacteos" },
  { name: "Huevos", aisle: "lacteos" },
  { name: "Yogures naturales", aisle: "lacteos" },
  { name: "Queso rallado", aisle: "lacteos" },
  { name: "Queso fresco", aisle: "lacteos" },
  { name: "Mantequilla", aisle: "lacteos" },
  { name: "Pan de molde", aisle: "panaderia" },
  { name: "Barra de pan", aisle: "panaderia" },
  { name: "Tomates", aisle: "fruta_verdura" },
  { name: "Tomate triturado", aisle: "despensa" },
  { name: "Tomate frito", aisle: "despensa" },
  { name: "Patatas", aisle: "fruta_verdura" },
  { name: "Cebollas", aisle: "fruta_verdura" },
  { name: "Ajos", aisle: "fruta_verdura" },
  { name: "Zanahorias", aisle: "fruta_verdura" },
  { name: "Calabacín", aisle: "fruta_verdura" },
  { name: "Pimiento rojo", aisle: "fruta_verdura" },
  { name: "Pimiento verde", aisle: "fruta_verdura" },
  { name: "Aguacates", aisle: "fruta_verdura" },
  { name: "Plátanos", aisle: "fruta_verdura" },
  { name: "Manzanas", aisle: "fruta_verdura" },
  { name: "Naranjas", aisle: "fruta_verdura" },
  { name: "Limones", aisle: "fruta_verdura" },
  { name: "Lechuga", aisle: "fruta_verdura" },
  { name: "Pechuga de pollo", aisle: "carne_pescado" },
  { name: "Muslos de pollo", aisle: "carne_pescado" },
  { name: "Carne picada", aisle: "carne_pescado" },
  { name: "Filetes de ternera", aisle: "carne_pescado" },
  { name: "Lomo de cerdo", aisle: "carne_pescado" },
  { name: "Salmón", aisle: "carne_pescado" },
  { name: "Merluza", aisle: "carne_pescado" },
  { name: "Atún en lata", aisle: "despensa" },
  { name: "Jamón cocido", aisle: "carne_pescado" },
  { name: "Jamón serrano", aisle: "carne_pescado" },
  { name: "Arroz", aisle: "despensa" },
  { name: "Pasta / Macarrones", aisle: "despensa" },
  { name: "Espaguetis", aisle: "despensa" },
  { name: "Lentejas", aisle: "despensa" },
  { name: "Garbanzos", aisle: "despensa" },
  { name: "Aceite de oliva", aisle: "despensa" },
  { name: "Harina", aisle: "despensa" },
  { name: "Sal", aisle: "despensa" },
  { name: "Azúcar", aisle: "despensa" },
  { name: "Café", aisle: "bebidas" },
  { name: "Agua mineral", aisle: "bebidas" },
  { name: "Cerveza", aisle: "bebidas" },
  { name: "Papel higiénico", aisle: "limpieza" },
  { name: "Papel de cocina", aisle: "limpieza" },
  { name: "Detergente lavadora", aisle: "limpieza" },
  { name: "Pastillas lavavajillas", aisle: "limpieza" },
  { name: "Bolsas de basura", aisle: "limpieza" },
  { name: "Pienso Neo", aisle: "mascota" },
];

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

const searchCache = new Map<string, { ts: number; items: FoodSearchResult[] }>();
const CACHE_TTL_MS = 1000 * 60 * 15;

export async function searchFoodProducts(
  query: string,
  timeoutMs = 3500
): Promise<FoodSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const qNorm = norm(q);
  const items: FoodSearchResult[] = [];
  const seen = new Set<string>();

  const pushUnique = (entry: FoodSearchResult) => {
    const key = norm(entry.name);
    if (!key || seen.has(key)) return;
    seen.add(key);
    items.push(entry);
  };

  // 1. User's own Carrefour / favorite products first
  try {
    const favs = listFavoriteProducts();
    for (const f of favs) {
      if (norm(f.name).includes(qNorm)) {
        pushUnique({
          name: f.name,
          brand: f.source === "carrefour" ? "Carrefour / Tuyo" : "Habitual tuyo",
          image_url: f.image_url,
          aisle: f.aisle,
        });
      }
      if (items.length >= 4) break;
    }
  } catch {
    // Ignore DB errors in isolated unit tests
  }

  // 2. Clean everyday Spanish grocery catalog (no random brand clutter)
  for (const g of COMMON_SPANISH_GROCERIES) {
    if (norm(g.name).includes(qNorm)) {
      pushUnique({
        name: g.name,
        brand: null,
        image_url: null,
        aisle: g.aisle,
      });
    }
    if (items.length >= 6) break;
  }

  if (items.length >= 3) {
    return items.slice(0, 5);
  }

  // 3. Fallback to Open Food Facts only if we have fewer than 3 clean matches
  const cached = searchCache.get(qNorm);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    for (const c of cached.items) {
      pushUnique(c);
      if (items.length >= 5) break;
    }
    return items.slice(0, 5);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const apiUrl = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(
      q
    )}&page_size=8&langs=es`;
    const res = await fetch(apiUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "CasaHub/1.0 (local NAS kitchen app)" },
    });
    if (!res.ok) return items.slice(0, 5);

    const data = (await res.json()) as { hits?: SearchHit[] };
    const offItems: FoodSearchResult[] = [];

    for (const h of data.hits ?? []) {
      const rawName = (h.product_name_es || h.product_name || "").trim();
      if (!rawName || rawName.length > 55) continue;
      // Only keep hits that actually relate to the query
      if (!norm(rawName).includes(qNorm.split(" ")[0])) continue;

      const brandStr = Array.isArray(h.brands)
        ? h.brands[0] || null
        : typeof h.brands === "string" && h.brands.trim()
          ? h.brands.split(",")[0].trim()
          : null;

      const result: FoodSearchResult = {
        name: rawName,
        brand: brandStr,
        image_url: h.image_small_url || h.image_front_small_url || h.image_url || null,
        aisle: guessAisle(rawName),
      };
      offItems.push(result);
      pushUnique(result);
      if (items.length >= 5) break;
    }

    searchCache.set(qNorm, { ts: Date.now(), items: offItems });
    return items.slice(0, 5);
  } catch {
    return items.slice(0, 5);
  } finally {
    clearTimeout(timeout);
  }
}
