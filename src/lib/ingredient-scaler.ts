import type { RecipeIngredient } from "@/lib/recipe-importer";

const UNICODE_FRACTIONS: Record<string, number> = {
  "½": 0.5,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
  "¼": 0.25,
  "¾": 0.75,
  "⅕": 0.2,
  "⅖": 0.4,
  "⅗": 0.6,
  "⅘": 0.8,
  "⅙": 1 / 6,
  "⅚": 5 / 6,
  "⅛": 0.125,
};

function parseSimpleNumber(raw: string): number | null {
  const s = raw.trim().replace(",", ".");
  if (s in UNICODE_FRACTIONS) {
    return UNICODE_FRACTIONS[s];
  }
  const mixedMatch = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den > 0) return whole + num / den;
  }
  const fracMatch = s.match(/^(\d+)\/(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den > 0) return num / den;
  }
  const num = Number(s);
  return Number.isFinite(num) ? num : null;
}

export function formatScaledNumber(value: number): string {
  if (!Number.isFinite(value)) return "";
  const rounded = value >= 10 ? Math.round(value * 10) / 10 : Math.round(value * 100) / 100;
  if (Math.abs(rounded - Math.round(rounded)) < 0.01) {
    return String(Math.round(rounded));
  }
  return String(Number(rounded.toFixed(1)));
}

/**
 * Scales an ingredient's displayed name and quantity string according to `scaleFactor`.
 * Works both when `ing.quantity` is structured and when the quantity is embedded at the
 * start of `ing.name` (e.g. "200 gr de queso", "1/2 taza de leche", "2-3 dientes de ajo").
 */
export function scaleIngredient(
  ing: RecipeIngredient,
  scaleFactor: number
): { name: string; qtyText: string; shoppingQty: string } {
  if (ing.quantity !== null && Number.isFinite(ing.quantity)) {
    const scaled = formatScaledNumber(ing.quantity * scaleFactor);
    const qtyText = `${scaled} ${ing.unit || ""}`.trim();
    return {
      name: ing.name,
      qtyText,
      shoppingQty: qtyText || "1",
    };
  }

  if (Math.abs(scaleFactor - 1) < 0.001) {
    return {
      name: ing.name,
      qtyText: ing.unit || "",
      shoppingQty: ing.unit || "1",
    };
  }

  const trimmed = ing.name.trim();

  // Match leading range: "2-3 tomates", "2 - 3 tomates", "2 a 3 tomates"
  const rangeMatch = trimmed.match(
    /^(\d+(?:[.,]\d+)?|\d+\s+\d+\/\d+|\d+\/\d+|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛])\s*(-|–|a)\s*(\d+(?:[.,]\d+)?|\d+\s+\d+\/\d+|\d+\/\d+|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛])(\b|\s)(.*)$/i
  );
  if (rangeMatch) {
    const n1 = parseSimpleNumber(rangeMatch[1]);
    const n2 = parseSimpleNumber(rangeMatch[3]);
    if (n1 !== null && n2 !== null) {
      const s1 = formatScaledNumber(n1 * scaleFactor);
      const s2 = formatScaledNumber(n2 * scaleFactor);
      const sep = rangeMatch[2].toLowerCase() === "a" ? " a " : "-";
      const rest = `${rangeMatch[4]}${rangeMatch[5]}`;
      return {
        name: `${s1}${sep}${s2}${rest}`,
        qtyText: ing.unit || "",
        shoppingQty: ing.unit || "1",
      };
    }
  }

  // Match leading number/fraction: "1 1/2 tazas", "1/2 cdta", "200 gr", "1,5 l", "½ cebolla"
  const singleMatch = trimmed.match(
    /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛])(\b|\s)(.*)$/
  );
  if (singleMatch) {
    const n = parseSimpleNumber(singleMatch[1]);
    if (n !== null) {
      const scaled = formatScaledNumber(n * scaleFactor);
      const rest = `${singleMatch[2]}${singleMatch[3]}`;
      return {
        name: `${scaled}${rest}`,
        qtyText: ing.unit || "",
        shoppingQty: ing.unit || "1",
      };
    }
  }

  return {
    name: ing.name,
    qtyText: ing.unit || "",
    shoppingQty: ing.unit || "1",
  };
}
