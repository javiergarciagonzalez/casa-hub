export type AisleKey =
  | "fruta_verdura"
  | "carne_pescado"
  | "lacteos"
  | "panaderia"
  | "despensa"
  | "congelados"
  | "bebidas"
  | "limpieza"
  | "mascota"
  | "otros";

export interface AisleDefinition {
  key: AisleKey;
  label: string;
  iconName: string;
  order: number;
}

export const AISLES: AisleDefinition[] = [
  { key: "fruta_verdura", label: "Fruta y Verdura", iconName: "Apple", order: 1 },
  { key: "carne_pescado", label: "Carne y Pescado", iconName: "Beef", order: 2 },
  { key: "lacteos", label: "Lácteos y Huevos", iconName: "Milk", order: 3 },
  { key: "panaderia", label: "Panadería", iconName: "Croissant", order: 4 },
  { key: "despensa", label: "Despensa", iconName: "Package", order: 5 },
  { key: "congelados", label: "Congelados", iconName: "Snowflake", order: 6 },
  { key: "bebidas", label: "Bebidas", iconName: "CupSoda", order: 7 },
  { key: "limpieza", label: "Limpieza y Hogar", iconName: "Sparkles", order: 8 },
  { key: "mascota", label: "Mascota (Neo)", iconName: "PawPrint", order: 9 },
  { key: "otros", label: "Otros", iconName: "ShoppingBag", order: 10 },
];

export const AISLE_MAP: Record<AisleKey, AisleDefinition> = AISLES.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<AisleKey, AisleDefinition>
);

const KEYWORD_RULES: Array<{ aisle: AisleKey; words: string[] }> = [
  {
    aisle: "mascota",
    words: ["neo", "pienso", "perro", "mascota", "snack perro", "arena"],
  },
  {
    aisle: "lacteos",
    words: ["leche", "yogur", "queso", "huevo", "mantequilla", "nata", "kefir"],
  },
  {
    aisle: "fruta_verdura",
    words: [
      "manzana",
      "platano",
      "plátano",
      "tomate",
      "lechuga",
      "patata",
      "cebolla",
      "ajo",
      "zanahoria",
      "calabacin",
      "calabacín",
      "pimiento",
      "naranja",
      "limon",
      "limón",
      "aguacate",
      "espinaca",
      "brocoli",
      "brócoli",
      "fruta",
      "verdura",
    ],
  },
  {
    aisle: "carne_pescado",
    words: [
      "pollo",
      "salmon",
      "salmón",
      "carne",
      "ternera",
      "cerdo",
      "pavo",
      "jamon",
      "jamón",
      "pescado",
      "merluza",
      "atun",
      "atún",
      "gamba",
    ],
  },
  {
    aisle: "panaderia",
    words: ["pan", "barra", "baguette", "croissant", "bollo", "tostada", "galleta"],
  },
  {
    aisle: "congelados",
    words: ["congelad", "helado", "hielo", "guisante"],
  },
  {
    aisle: "bebidas",
    words: ["agua", "zumo", "cerveza", "vino", "refresco", "cafe", "café", "te", "té"],
  },
  {
    aisle: "limpieza",
    words: [
      "detergente",
      "lejia",
      "lejía",
      "lavavajillas",
      "papel",
      "servilleta",
      "jabon",
      "jabón",
      "fregasuelos",
      "bolsa basura",
    ],
  },
  {
    aisle: "despensa",
    words: [
      "arroz",
      "pasta",
      "macarron",
      "espagueti",
      "aceite",
      "sal",
      "azucar",
      "azúcar",
      "harina",
      "lenteja",
      "garbanzo",
      "tomate frito",
      "conserva",
    ],
  },
];

export function guessAisle(itemName: string): AisleKey {
  const normalized = itemName.toLowerCase().trim();
  if (!normalized) return "otros";

  for (const rule of KEYWORD_RULES) {
    if (rule.words.some((w) => normalized.includes(w))) {
      return rule.aisle;
    }
  }
  return "otros";
}
