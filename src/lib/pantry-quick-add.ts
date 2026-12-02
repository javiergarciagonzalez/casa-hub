import type { PantryItemDTO } from "@/lib/repos/pantry";
import { normalizeSearchText } from "@/lib/recipe-picker";

export interface ParsedQtyUnit {
  quantity: number;
  unit: string;
}

const KNOWN_UNITS = new Map<string, string>([
  ["ud", "ud"],
  ["uds", "ud"],
  ["unidad", "ud"],
  ["unidades", "ud"],
  ["u", "ud"],
  ["g", "g"],
  ["gr", "g"],
  ["gramo", "g"],
  ["gramos", "g"],
  ["kg", "kg"],
  ["kilo", "kg"],
  ["kilos", "kg"],
  ["ml", "ml"],
  ["l", "l"],
  ["litro", "l"],
  ["litros", "l"],
  ["pack", "pack"],
  ["packs", "pack"],
  ["lata", "lata"],
  ["latas", "lata"],
  ["bote", "bote"],
  ["botes", "bote"],
  ["bolsa", "bolsa"],
  ["bolsas", "bolsa"],
  ["manojo", "manojo"],
  ["diente", "ud"],
  ["dientes", "ud"],
  ["cda", "cda"],
  ["cdas", "cda"],
  ["cucharada", "cda"],
  ["cucharadas", "cda"],
]);

function normalizeUnit(raw?: string | null): string {
  if (!raw) return "ud";
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return "ud";
  return KNOWN_UNITS.get(cleaned) || cleaned;
}

export function parseQuantityAndUnit(
  rawQty?: string | number | null,
  fallbackUnit?: string | null
): ParsedQtyUnit {
  if (typeof rawQty === "number") {
    return {
      quantity: Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1,
      unit: normalizeUnit(fallbackUnit),
    };
  }

  const text = (rawQty || "").trim();
  if (!text) {
    return { quantity: 1, unit: normalizeUnit(fallbackUnit) };
  }

  const match = text.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!match) {
    return { quantity: 1, unit: normalizeUnit(fallbackUnit) };
  }

  const num = Number(match[1].replace(",", "."));
  const rest = match[2].trim();
  return {
    quantity: Number.isFinite(num) && num > 0 ? num : 1,
    unit: rest ? normalizeUnit(rest) : normalizeUnit(fallbackUnit),
  };
}

export function findMatchingPantryItem(
  name: string,
  pantryItems: PantryItemDTO[]
): PantryItemDTO | undefined {
  const target = normalizeSearchText(name);
  if (!target) return undefined;

  // Exact normalized match first
  const exact = pantryItems.find((p) => normalizeSearchText(p.name) === target);
  if (exact) return exact;

  // Substring match
  return pantryItems.find((p) => {
    const pNorm = normalizeSearchText(p.name);
    return pNorm.includes(target) || target.includes(pNorm);
  });
}
