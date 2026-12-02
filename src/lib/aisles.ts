export type AisleKey =
  | "fruta_verdura"
  | "carne_pescado"
  | "lacteos"
  | "panaderia"
  | "despensa"
  | "congelados"
  | "bebidas"
  | "snacks"
  | "dulces"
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
  { key: "snacks", label: "Snacks", iconName: "Popcorn", order: 8 },
  { key: "dulces", label: "Dulces", iconName: "Candy", order: 9 },
  { key: "limpieza", label: "Limpieza y Hogar", iconName: "Sparkles", order: 10 },
  { key: "mascota", label: "Mascota (Neo)", iconName: "PawPrint", order: 11 },
  { key: "otros", label: "Otros", iconName: "ShoppingBag", order: 12 },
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
    aisle: "snacks",
    words: [
      "snack",
      "patatas fritas",
      "chips",
      "doritos",
      "nachos",
      "palomitas",
      "frutos secos",
      "almendra",
      "nuez",
      "nueces",
      "cacahuete",
      "pistacho",
      "anacardo",
      "aceituna",
      "gusanito",
      "picos",
      "regañá",
    ],
  },
  {
    aisle: "dulces",
    words: [
      "chocolate",
      "cacao",
      "bombon",
      "bombón",
      "caramelo",
      "chuche",
      "gominola",
      "golosina",
      "galleta",
      "cookie",
      "bizcocho",
      "magdalena",
      "tarta",
      "pastel",
      "donut",
      "nocilla",
      "nutella",
      "mermelada",
      "miel",
      "turron",
      "turrón",
    ],
  },
  {
    aisle: "despensa",
    words: [
      "tomate frito",
      "tomate triturado",
      "atún en lata",
      "atun en lata",
      "caldo",
    ],
  },
  {
    aisle: "lacteos",
    words: [
      "leche",
      "yogur",
      "queso",
      "mozzarella",
      "parmesano",
      "cheddar",
      "burrata",
      "requesón",
      "requeson",
      "huevo",
      "mantequilla",
      "nata",
      "kefir",
      "cuajada",
    ],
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
      "calabaza",
      "pimiento",
      "naranja",
      "limon",
      "limón",
      "lima",
      "aguacate",
      "espinaca",
      "brocoli",
      "brócoli",
      "puerro",
      "berenjena",
      "pepino",
      "champiñ",
      "champin",
      "seta",
      "perejil",
      "cilantro",
      "albahaca",
      "romero",
      "tomillo",
      "laurel",
      "fresa",
      "pera",
      "uva",
      "melón",
      "melon",
      "sandía",
      "sandia",
      "piña",
      "mango",
      "coliflor",
      "repollo",
      "acelga",
      "alcachofa",
      "espárrago",
      "esparrago",
      "apio",
      "rúcula",
      "rucula",
      "fruta",
      "verdura",
    ],
  },
  {
    aisle: "carne_pescado",
    words: [
      "pollo",
      "pechuga",
      "muslo",
      "alita",
      "salmon",
      "salmón",
      "carne",
      "ternera",
      "cerdo",
      "lomo",
      "solomillo",
      "costilla",
      "cordero",
      "conejo",
      "pavo",
      "jamon",
      "jamón",
      "chorizo",
      "morcilla",
      "bacon",
      "beicon",
      "salchicha",
      "pescado",
      "merluza",
      "bacalao",
      "dorada",
      "lubina",
      "rape",
      "atun",
      "atún",
      "bonito",
      "sardina",
      "boquerón",
      "boqueron",
      "gamba",
      "langostino",
      "calamar",
      "pulpo",
      "sepia",
      "mejill",
      "almeja",
    ],
  },
  {
    aisle: "panaderia",
    words: [
      "pan",
      "barra",
      "baguette",
      "croissant",
      "bollo",
      "tostada",
      "hojaldre",
      "tortilla de trigo",
      "tortita",
      "brioche",
      "masa",
    ],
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
      "fideo",
      "tallarin",
      "tallarín",
      "lasaña",
      "lasana",
      "quinoa",
      "cuscus",
      "cuscús",
      "aceite",
      "vinagre",
      "sal",
      "pimienta",
      "pimenton",
      "pimentón",
      "comino",
      "oregano",
      "orégano",
      "curcuma",
      "cúrcuma",
      "curry",
      "canela",
      "azucar",
      "azúcar",
      "harina",
      "maicena",
      "levadura",
      "pan rallado",
      "lenteja",
      "garbanzo",
      "alubia",
      "judia",
      "judía",
      "maiz",
      "maíz",
      "mostaza",
      "ketchup",
      "mayonesa",
      "salsa",
      "soja",
      "conserva",
    ],
  },
];

export function guessAisle(itemName: string): AisleKey {
  const normalized = itemName.toLowerCase().trim();
  if (!normalized) return "otros";

  for (const rule of KEYWORD_RULES) {
    if (
      rule.words.some((w) => {
        if (w.length <= 3) {
          const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          return new RegExp(`(?:^|[^a-záéíóúüñ])${escaped}s?(?:$|[^a-záéíóúüñ])`, "i").test(
            normalized
          );
        }
        return normalized.includes(w);
      })
    ) {
      return rule.aisle;
    }
  }
  return "otros";
}
