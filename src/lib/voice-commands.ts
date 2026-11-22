import type { CasaHubDb } from "@/db";
import { getDb } from "@/db";
import {
  createPantryItem,
  deletePantryItem,
  listPantryItems,
  updatePantryItem,
  type PantryItemDTO,
} from "@/lib/repos/pantry";
import {
  addOrReactivateShoppingItem,
  listShoppingItems,
  updateShoppingItem,
} from "@/lib/repos/shopping";
import type { ShoppingItem } from "@/db/schema";

export type VoiceIntent =
  | "pantry_add"
  | "pantry_consume"
  | "pantry_query"
  | "shopping_add"
  | "shopping_check"
  | "unknown";

export interface ParsedVoiceCommand {
  intent: VoiceIntent;
  itemName: string;
  quantity: number | null;
  unit: string;
  location: "fridge" | "freezer" | "pantry";
  consumeAll: boolean;
  rawText: string;
}

export interface VoiceCommandResult {
  ok: boolean;
  intent: VoiceIntent;
  message: string;
  parsed: ParsedVoiceCommand;
  data?: PantryItemDTO | PantryItemDTO[] | ShoppingItem | null;
}

const NUMBER_WORDS: Record<string, number> = {
  un: 1,
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  docena: 12,
  medio: 0.5,
  media: 0.5,
};

const UNIT_MAP: Record<string, string> = {
  litro: "L",
  litros: "L",
  l: "L",
  mililitro: "ml",
  mililitros: "ml",
  ml: "ml",
  kilo: "kg",
  kilos: "kg",
  kilogramo: "kg",
  kilogramos: "kg",
  kg: "kg",
  gramo: "g",
  gramos: "g",
  g: "g",
  paquete: "paquetes",
  paquetes: "paquetes",
  botella: "botellas",
  botellas: "botellas",
  lata: "latas",
  latas: "latas",
  brik: "briks",
  briks: "briks",
  caja: "cajas",
  cajas: "cajas",
  bolsa: "bolsas",
  bolsas: "bolsas",
  unidad: "ud",
  unidades: "ud",
  ud: "ud",
};

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[¿?¡!.,;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function capitalizeName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function singularizeSimple(word: string): string {
  if (word.endsWith("es") && word.length > 4) {
    return word.slice(0, -2);
  }
  if (word.endsWith("s") && word.length > 3) {
    return word.slice(0, -1);
  }
  return word;
}

function extractLocation(norm: string): {
  location: "fridge" | "freezer" | "pantry";
  cleaned: string;
} {
  let location: "fridge" | "freezer" | "pantry" = "pantry";
  let cleaned = norm;

  const freezerRegex = /\b(en el |del |al )?congelador\b/g;
  const fridgeRegex = /\b(en la |de la |a la |en el |del |al )?(nevera|frigorifico|frigo)\b/g;
  const pantryRegex = /\b(en la |de la |a la |en el |del |al )?(despensa|inventario|casa)\b/g;

  if (freezerRegex.test(cleaned)) {
    location = "freezer";
    cleaned = cleaned.replace(freezerRegex, " ");
  } else if (fridgeRegex.test(cleaned)) {
    location = "fridge";
    cleaned = cleaned.replace(fridgeRegex, " ");
  } else if (pantryRegex.test(cleaned)) {
    location = "pantry";
    cleaned = cleaned.replace(pantryRegex, " ");
  }

  return { location, cleaned: cleaned.replace(/\s+/g, " ").trim() };
}

function extractQuantityAndUnit(text: string): {
  quantity: number | null;
  unit: string;
  itemText: string;
} {
  let working = text.trim();
  let quantity: number | null = null;
  let unit = "ud";

  // Match numeric or word quantity at the start: e.g. "2 litros de leche", "500 g pollo", "dos yogures"
  const tokens = working.split(" ").filter(Boolean);
  if (tokens.length > 0) {
    const first = tokens[0];
    const numVal = Number(first.replace(",", "."));
    if (!Number.isNaN(numVal) && numVal > 0 && /^\d+([.,]\d+)?$/.test(first)) {
      quantity = numVal;
      tokens.shift();
    } else if (NUMBER_WORDS[first] !== undefined) {
      quantity = NUMBER_WORDS[first];
      tokens.shift();
    }
  }

  if (quantity !== null && tokens.length > 0) {
    const possibleUnit = tokens[0];
    if (UNIT_MAP[possibleUnit]) {
      unit = UNIT_MAP[possibleUnit];
      tokens.shift();
      if (tokens[0] === "de") {
        tokens.shift();
      }
    }
  }

  working = tokens.join(" ");
  working = working
    .replace(/^(de comida|comida|algo de|un poco de|unos pocos de)\s+/i, "")
    .replace(/^(el|la|los|las|un|una|unos|unas|de)\s+/i, "")
    .replace(/\s+(de comida)$/i, "")
    .trim();

  return { quantity, unit, itemText: working };
}

export function parseVoiceCommand(rawText: string): ParsedVoiceCommand {
  let norm = normalizeText(rawText);

  // Strip wake words and polite fillers
  norm = norm
    .replace(/^(oye |hey )?(alexa|siri|casahub|casa hub)\s+/i, "")
    .replace(/^(por favor|porfa)\s+/i, "")
    .replace(/\s+(por favor|porfa)$/i, "")
    .trim();

  const { location, cleaned: afterLoc } = extractLocation(norm);
  let text = afterLoc;

  // 1. Query intent
  if (
    /^(que hay|cuanto|cuanta|cuantos|cuantas|dime que hay)\b/.test(text) ||
    (/\b(queda|quedan)\b/.test(text) && /^(cuanto|cuanta|cuantos|cuantas|hay|tenemos)\b/.test(text))
  ) {
    const queryItem = text
      .replace(/^(que hay|dime que hay|cuanto|cuanta|cuantos|cuantas|tenemos)\s*/i, "")
      .replace(/\b(queda|quedan)\b/gi, "")
      .replace(/^(de|el|la|los|las)\s+/i, "")
      .trim();
    return {
      intent: "pantry_query",
      itemName: capitalizeName(queryItem),
      quantity: null,
      unit: "ud",
      location,
      consumeAll: false,
      rawText,
    };
  }

  // 2. Shopping check intent
  if (/^(ya compre|ya he comprado|tachar|tacha|marca como comprado)\b/.test(text)) {
    const rest = text
      .replace(/^(ya compre|ya he comprado|tachar|tacha|marca como comprado)\s+/i, "")
      .replace(/\b(de la lista|de la compra)\b/gi, "")
      .trim();
    const { quantity, unit, itemText } = extractQuantityAndUnit(rest);
    return {
      intent: "shopping_check",
      itemName: capitalizeName(itemText),
      quantity,
      unit,
      location,
      consumeAll: false,
      rawText,
    };
  }

  // 3. Shopping add intent
  const isShoppingContext =
    /\b(a la compra|en la compra|a la lista|en la lista|lista de la compra|para comprar)\b/.test(
      text
    ) || /^(falta|faltan|hay que comprar|necesitamos|necesito comprar|compra)\b/.test(text);

  if (isShoppingContext) {
    const rest = text
      .replace(/\b(a la compra|en la compra|a la lista|en la lista|lista de la compra|para comprar)\b/gi, " ")
      .replace(/^(apunta|anade|pon|mete|falta|faltan|hay que comprar|necesitamos|necesito comprar|compra)\s+(que\s+)?/i, "")
      .replace(/\s+/g, " ")
      .trim();
    const { quantity, unit, itemText } = extractQuantityAndUnit(rest);
    return {
      intent: "shopping_add",
      itemName: capitalizeName(itemText),
      quantity,
      unit,
      location,
      consumeAll: false,
      rawText,
    };
  }

  // 4. Pantry consume / delete intent
  const consumePrefix =
    /^(apunta que )?(hemos comido|nos hemos comido|me he comido|comimos|hemos cenado|hemos gastado|gastamos|se ha acabado|se acabaron|se acabo|ya no hay|no queda|no quedan|borra|borrar|elimina|eliminar|quita|quitar|saca|sacar)\b/;
  if (consumePrefix.test(text)) {
    const isExplicitDelete =
      /^(apunta que )?(se ha acabado|se acabaron|se acabo|ya no hay|no queda|no quedan|borra|borrar|elimina|eliminar|quita|quitar|saca|sacar)\b/.test(
        text
      );
    const rest = text.replace(consumePrefix, "").trim();
    const { quantity, unit, itemText } = extractQuantityAndUnit(rest);
    return {
      intent: "pantry_consume",
      itemName: capitalizeName(itemText),
      quantity,
      unit,
      location,
      consumeAll: quantity === null || isExplicitDelete,
      rawText,
    };
  }

  // 5. Pantry add intent
  const addPrefix =
    /^(apunta que hay|apunta que tenemos|apunta que queda|apunta|anade|anadir|mete|meter|guarda|guardar|pon|poner|hay|tenemos|hemos comprado|compre)\b/;
  if (addPrefix.test(text)) {
    const rest = text.replace(addPrefix, "").replace(/^que\s+/i, "").trim();
    const { quantity, unit, itemText } = extractQuantityAndUnit(rest);
    return {
      intent: "pantry_add",
      itemName: capitalizeName(itemText),
      quantity: quantity ?? 1,
      unit,
      location,
      consumeAll: false,
      rawText,
    };
  }

  return {
    intent: "unknown",
    itemName: "",
    quantity: null,
    unit: "ud",
    location,
    consumeAll: false,
    rawText,
  };
}

function findMatchingPantryItem(
  items: PantryItemDTO[],
  targetName: string
): PantryItemDTO | undefined {
  const normTarget = normalizeText(targetName);
  const singularTarget = singularizeSimple(normTarget);

  // 1. Exact normalized match
  const exact = items.find((i) => normalizeText(i.name) === normTarget);
  if (exact) return exact;

  // 2. Singular/plural match
  const singular = items.find(
    (i) => singularizeSimple(normalizeText(i.name)) === singularTarget
  );
  if (singular) return singular;

  // 3. Substring match
  return items.find((i) => {
    const n = normalizeText(i.name);
    return n.includes(normTarget) || normTarget.includes(n);
  });
}

function locationLabel(loc: string): string {
  if (loc === "fridge") return "la nevera";
  if (loc === "freezer") return "el congelador";
  return "la despensa";
}

export function executeVoiceCommand(
  rawText: string,
  db: CasaHubDb = getDb()
): VoiceCommandResult {
  const parsed = parseVoiceCommand(rawText);

  if (parsed.intent === "unknown" || (!parsed.itemName && parsed.intent !== "pantry_query")) {
    return {
      ok: false,
      intent: parsed.intent,
      message:
        'No entendí el comando. Prueba con: "apunta que hay pollo", "hemos comido pollo" o "apunta leche a la compra".',
      parsed,
      data: null,
    };
  }

  if (parsed.intent === "pantry_add") {
    const existingItems = listPantryItems("all", db);
    const match = findMatchingPantryItem(existingItems, parsed.itemName);
    const qtyToAdd = parsed.quantity ?? 1;

    if (match) {
      const updated = updatePantryItem(
        match.id,
        { quantity: match.quantity + qtyToAdd },
        db
      );
      return {
        ok: true,
        intent: "pantry_add",
        message: `Actualizado ${match.name}: ahora hay ${updated?.quantity ?? match.quantity + qtyToAdd} ${match.unit} en ${locationLabel(match.location)}.`,
        parsed,
        data: updated,
      };
    }

    const created = createPantryItem(
      {
        name: parsed.itemName,
        quantity: qtyToAdd,
        unit: parsed.unit,
        location: parsed.location,
      },
      db
    );
    return {
      ok: true,
      intent: "pantry_add",
      message: `Apuntado ${created.quantity} ${created.unit} de ${created.name} en ${locationLabel(created.location)}.`,
      parsed,
      data: created,
    };
  }

  if (parsed.intent === "pantry_consume") {
    const existingItems = listPantryItems("all", db);
    const match = findMatchingPantryItem(existingItems, parsed.itemName);

    if (!match) {
      return {
        ok: false,
        intent: "pantry_consume",
        message: `No encontré "${parsed.itemName}" en el inventario.`,
        parsed,
        data: null,
      };
    }

    const qtyToRemove = parsed.quantity ?? match.quantity;
    if (parsed.consumeAll || match.quantity - qtyToRemove <= 0) {
      deletePantryItem(match.id, db);
      return {
        ok: true,
        intent: "pantry_consume",
        message: `He quitado ${match.name} de ${locationLabel(match.location)}.`,
        parsed,
        data: match,
      };
    }

    const updated = updatePantryItem(
      match.id,
      { quantity: match.quantity - qtyToRemove },
      db
    );
    return {
      ok: true,
      intent: "pantry_consume",
      message: `Anotado: quedan ${updated?.quantity ?? 0} ${match.unit} de ${match.name}.`,
      parsed,
      data: updated,
    };
  }

  if (parsed.intent === "shopping_add") {
    const qtyText =
      parsed.quantity !== null
        ? parsed.unit === "ud"
          ? String(parsed.quantity)
          : `${parsed.quantity} ${parsed.unit}`
        : "1";
    const item = addOrReactivateShoppingItem(
      {
        name: parsed.itemName,
        quantity: qtyText,
      },
      db
    );
    return {
      ok: true,
      intent: "shopping_add",
      message: `Añadido ${item.name} (${item.quantity}) a la lista de la compra.`,
      parsed,
      data: item,
    };
  }

  if (parsed.intent === "shopping_check") {
    const { items } = listShoppingItems(db);
    const normTarget = normalizeText(parsed.itemName);
    const match = items.find(
      (i) =>
        i.is_checked === 0 &&
        (normalizeText(i.name) === normTarget ||
          normalizeText(i.name).includes(normTarget) ||
          normTarget.includes(normalizeText(i.name)))
    );

    if (!match) {
      return {
        ok: false,
        intent: "shopping_check",
        message: `No encontré "${parsed.itemName}" pendiente en la lista de la compra.`,
        parsed,
        data: null,
      };
    }

    const updated = updateShoppingItem(match.id, { is_checked: 1 }, db);
    return {
      ok: true,
      intent: "shopping_check",
      message: `Marcado ${match.name} como comprado.`,
      parsed,
      data: updated,
    };
  }

  // pantry_query
  const allItems = listPantryItems("all", db);
  if (parsed.itemName) {
    const match = findMatchingPantryItem(allItems, parsed.itemName);
    if (!match) {
      return {
        ok: true,
        intent: "pantry_query",
        message: `No tienes ${parsed.itemName} en el inventario.`,
        parsed,
        data: null,
      };
    }
    return {
      ok: true,
      intent: "pantry_query",
      message: `Tienes ${match.quantity} ${match.unit} de ${match.name} en ${locationLabel(match.location)}.`,
      parsed,
      data: match,
    };
  }

  const filtered =
    parsed.location !== "pantry"
      ? allItems.filter((i) => i.location === parsed.location)
      : allItems;

  if (filtered.length === 0) {
    return {
      ok: true,
      intent: "pantry_query",
      message: `No hay productos registrados en ${locationLabel(parsed.location)}.`,
      parsed,
      data: [],
    };
  }

  const summary = filtered
    .slice(0, 6)
    .map((i) => `${i.name} (${i.quantity} ${i.unit})`)
    .join(", ");
  return {
    ok: true,
    intent: "pantry_query",
    message: `En ${locationLabel(parsed.location)} hay: ${summary}${filtered.length > 6 ? ` y ${filtered.length - 6} más` : ""}.`,
    parsed,
    data: filtered,
  };
}
