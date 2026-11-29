import type { AisleKey } from "@/lib/aisles";

export interface FoodVisual {
  emoji: string;
  gradient: string;
}

const AISLE_VISUALS: Record<string, FoodVisual> = {
  fruta_verdura: {
    emoji: "🥬",
    gradient: "from-emerald-400/25 to-lime-500/20 border-emerald-500/30",
  },
  carne_pescado: {
    emoji: "🥩",
    gradient: "from-rose-400/25 to-orange-500/20 border-rose-500/30",
  },
  lacteos: {
    emoji: "🥛",
    gradient: "from-sky-400/25 to-indigo-400/20 border-sky-500/30",
  },
  panaderia: {
    emoji: "🥖",
    gradient: "from-amber-400/30 to-orange-400/20 border-amber-500/30",
  },
  despensa: {
    emoji: "🫙",
    gradient: "from-amber-500/20 to-yellow-500/15 border-amber-500/25",
  },
  congelados: {
    emoji: "🧊",
    gradient: "from-cyan-400/25 to-sky-500/20 border-cyan-500/30",
  },
  bebidas: {
    emoji: "🧃",
    gradient: "from-violet-400/25 to-fuchsia-400/20 border-violet-500/30",
  },
  snacks: {
    emoji: "🥨",
    gradient: "from-amber-400/25 to-yellow-500/20 border-amber-500/30",
  },
  dulces: {
    emoji: "🍫",
    gradient: "from-pink-400/25 to-rose-400/20 border-pink-500/30",
  },
  limpieza: {
    emoji: "🧽",
    gradient: "from-teal-400/25 to-cyan-400/20 border-teal-500/30",
  },
  mascota: {
    emoji: "🐶",
    gradient: "from-amber-400/30 to-yellow-500/25 border-amber-500/35",
  },
  otros: {
    emoji: "🛒",
    gradient: "from-slate-400/25 to-stone-400/20 border-slate-400/30",
  },
};

const FOOD_KEYWORD_EMOJIS: Array<{ words: string[]; emoji: string }> = [
  { words: ["leche", "brik", "nata", "batido"], emoji: "🥛" },
  { words: ["huevo", "huevos", "tortilla"], emoji: "🥚" },
  { words: ["queso", "mozzarella", "parmesano", "cheddar"], emoji: "🧀" },
  { words: ["mantequilla", "margarina"], emoji: "🧈" },
  { words: ["yogur", "yogures", "kefir"], emoji: "🥣" },
  { words: ["pan", "barra", "baguette", "hogaza", "molde"], emoji: "🥖" },
  { words: ["croissant", "bollo", "magdalena"], emoji: "🥐" },
  { words: ["galleta", "galletas"], emoji: "🍪" },
  { words: ["pollo", "pechuga", "muslo", "pavo"], emoji: "🍗" },
  { words: ["ternera", "filete", "entrecot", "carne", "cerdo", "hamburguesa", "lomo"], emoji: "🥩" },
  { words: ["jamon", "jamón", "bacon", "chorizo", "embutido", "fuet"], emoji: "🥓" },
  { words: ["salmon", "salmón", "merluza", "pescado", "bacalao", "lubina", "dorada", "atun", "atún"], emoji: "🐟" },
  { words: ["gamba", "gambas", "langostino", "calamar", "pulpo"], emoji: "🦐" },
  { words: ["tomate", "tomates"], emoji: "🍅" },
  { words: ["aguacate", "aguacates", "guacamole"], emoji: "🥑" },
  { words: ["platano", "plátano", "platanos", "plátanos", "banana"], emoji: "🍌" },
  { words: ["manzana", "manzanas"], emoji: "🍎" },
  { words: ["naranja", "naranjas", "mandarina"], emoji: "🍊" },
  { words: ["limon", "limón", "lima"], emoji: "🍋" },
  { words: ["fresa", "fresas", "cereza"], emoji: "🍓" },
  { words: ["uva", "uvas", "arandano", "arándano"], emoji: "🍇" },
  { words: ["sandia", "sandía", "melon", "melón"], emoji: "🍉" },
  { words: ["patata", "patatas", "boniato"], emoji: "🥔" },
  { words: ["cebolla", "cebollas"], emoji: "🧅" },
  { words: ["ajo", "ajos"], emoji: "🧄" },
  { words: ["zanahoria", "zanahorias"], emoji: "🥕" },
  { words: ["lechuga", "espinaca", "ensalada", "rucula", "rúcula", "canónigos"], emoji: "🥬" },
  { words: ["brocoli", "brócoli", "coliflor"], emoji: "🥦" },
  { words: ["pepino", "calabacin", "calabacín"], emoji: "🥒" },
  { words: ["pimiento", "pimientos"], emoji: "🫑" },
  { words: ["champiñon", "champiñón", "seta", "setas"], emoji: "🍄" },
  { words: ["arroz"], emoji: "🍚" },
  { words: ["pasta", "espagueti", "macarron", "macarrón", "tallarin", "fideo", "lasaña"], emoji: "🍝" },
  { words: ["pizza"], emoji: "🍕" },
  { words: ["lenteja", "garbanzo", "alubia", "legumbre", "caldo", "sopa"], emoji: "🍲" },
  { words: ["aceite", "oliva", "vinagre"], emoji: "🫒" },
  { words: ["sal", "especia", "pimienta", "oregano", "orégano"], emoji: "🧂" },
  { words: ["cafe", "café", "capsula", "cápsulas"], emoji: "☕" },
  { words: ["agua"], emoji: "💧" },
  { words: ["cerveza", "cervezas"], emoji: "🍺" },
  { words: ["vino"], emoji: "🍷" },
  { words: ["zumo", "refresco", "cola"], emoji: "🧃" },
  { words: ["chocolate", "cacao", "nocilla", "nutella"], emoji: "🍫" },
  { words: ["helado", "hielo"], emoji: "🍨" },
  { words: ["papel", "rollo", "servilleta"], emoji: "🧻" },
  { words: ["detergente", "jabon", "jabón", "lavavajillas", "limpia", "lejia", "lejía", "fregasuelos"], emoji: "🧴" },
  { words: ["neo", "pienso", "perro", "mascota", "chuche"], emoji: "🐶" },
];

export interface QuickVisualBasic {
  name: string;
  quantity: string;
  aisle: AisleKey;
  emoji: string;
}

export const QUICK_WALL_BASICS: QuickVisualBasic[] = [
  { name: "Leche", quantity: "2 briks", aisle: "lacteos", emoji: "🥛" },
  { name: "Huevos", quantity: "1 docena", aisle: "lacteos", emoji: "🥚" },
  { name: "Pan", quantity: "1 barra", aisle: "panaderia", emoji: "🥖" },
  { name: "Pechuga de pollo", quantity: "1 bandeja", aisle: "carne_pescado", emoji: "🍗" },
  { name: "Tomates", quantity: "1 kg", aisle: "fruta_verdura", emoji: "🍅" },
  { name: "Aguacates", quantity: "3 ud", aisle: "fruta_verdura", emoji: "🥑" },
  { name: "Plátanos", quantity: "1 manojo", aisle: "fruta_verdura", emoji: "🍌" },
  { name: "Queso", quantity: "1 cuña", aisle: "lacteos", emoji: "🧀" },
  { name: "Yogures", quantity: "1 pack", aisle: "lacteos", emoji: "🥣" },
  { name: "Aceite de oliva", quantity: "1 botella", aisle: "despensa", emoji: "🫒" },
  { name: "Café", quantity: "1 paquete", aisle: "bebidas", emoji: "☕" },
  { name: "Papel de cocina", quantity: "1 pack", aisle: "limpieza", emoji: "🧻" },
];

export function resolveFoodVisual(name: string, aisle?: string | null): FoodVisual {
  const norm = name.toLowerCase().trim();
  const base = AISLE_VISUALS[aisle || "otros"] || AISLE_VISUALS.otros;

  for (const entry of FOOD_KEYWORD_EMOJIS) {
    if (entry.words.some((w) => norm.includes(w))) {
      return {
        emoji: entry.emoji,
        gradient: base.gradient,
      };
    }
  }
  return base;
}
