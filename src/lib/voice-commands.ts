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
import { searchFoodProducts } from "@/lib/food-search";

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
  image_url?: string | null;
  aisle?: string;
  rawText: string;
}

export interface VoiceCommandResult {
  ok: boolean;
  intent: VoiceIntent;
  message: string;
  parsed: ParsedVoiceCommand;
  data?: PantryItemDTO | PantryItemDTO[] | ShoppingItem | null;
  engine?: "ollama" | "rules";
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

const VALID_INTENTS = new Set<VoiceIntent>([
  "pantry_add",
  "pantry_consume",
  "pantry_query",
  "shopping_add",
  "shopping_check",
]);

const VALID_LOCATIONS = new Set(["fridge", "freezer", "pantry"]);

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
  let working = text
    .trim()
    .replace(/^(a|de|para|que)\s+/i, "")
    .trim();
  let quantity: number | null = null;
  let unit = "ud";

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
    .replace(/^(el|la|los|las|un|una|unos|unas|de|a)\s+/i, "")
    .replace(/\s+(de comida)$/i, "")
    .trim();

  return { quantity, unit, itemText: working };
}

export function parseVoiceCommand(rawText: string): ParsedVoiceCommand {
  let norm = normalizeText(rawText);

  norm = norm
    .replace(/^(oye |hey )?(alexa|siri|casahub|casa hub)\s+/i, "")
    .replace(/^(por favor|porfa)\s+/i, "")
    .replace(/\s+(por favor|porfa)$/i, "")
    .trim();

  const { location, cleaned: afterLoc } = extractLocation(norm);
  const text = afterLoc;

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

  const isShoppingContext =
    /\b(a la compra|en la compra|a la lista|en la lista|lista de la compra|para comprar)\b/.test(
      text
    ) || /^(falta|faltan|hay que comprar|necesitamos|necesito comprar|compra)\b/.test(text);

  if (isShoppingContext) {
    const rest = text
      .replace(/\b(a la compra|en la compra|a la lista|en la lista|lista de la compra|para comprar)\b/gi, " ")
      .replace(
        /^(apunta|apunte|anade|anada|pon|ponga|mete|meta|falta|faltan|hay que comprar|necesitamos|necesito comprar|compra)\s+(que\s+)?/i,
        ""
      )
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

  const consumePrefix =
    /^(apunta que |apunte que )?(hemos comido|nos hemos comido|me he comido|comimos|hemos cenado|hemos gastado|gastamos|se ha acabado|se acabaron|se acabo|ya no hay|no queda|no quedan|borra|borre|borrar|elimina|elimine|eliminar|quita|quite|quitar|saca|saque|sacar)\b/;
  if (consumePrefix.test(text)) {
    const isExplicitDelete =
      /^(apunta que |apunte que )?(se ha acabado|se acabaron|se acabo|ya no hay|no queda|no quedan|borra|borre|borrar|elimina|elimine|eliminar|quita|quite|quitar|saca|saque|sacar)\b/.test(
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

  const addPrefix =
    /^(apunta que hay|apunte que hay|apunta que tenemos|apunta que queda|apunta|apunte|anade|anada|anadir|mete|meta|meter|guarda|guarde|guardar|pon|ponga|poner|hay|tenemos|hemos comprado|compre)\b/;
  if (addPrefix.test(text)) {
    const rest = text.replace(addPrefix, "").replace(/^(que|a)\s+/i, "").trim();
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

  const exact = items.find((i) => normalizeText(i.name) === normTarget);
  if (exact) return exact;

  const singular = items.find(
    (i) => singularizeSimple(normalizeText(i.name)) === singularTarget
  );
  if (singular) return singular;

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

export function executeParsedCommand(
  parsed: ParsedVoiceCommand,
  db: CasaHubDb = getDb(),
  engine: "ollama" | "rules" = "rules"
): VoiceCommandResult {
  if (parsed.intent === "unknown" || (!parsed.itemName && parsed.intent !== "pantry_query")) {
    return {
      ok: false,
      intent: parsed.intent,
      message:
        'No entendí el comando. Prueba con: "apunta que hay pollo", "hemos comido pollo" o "apunta leche a la compra".',
      parsed,
      data: null,
      engine,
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
        engine,
      };
    }

    const created = createPantryItem(
      {
        name: parsed.itemName,
        quantity: qtyToAdd,
        unit: parsed.unit,
        location: parsed.location,
        image_url: parsed.image_url ?? null,
        aisle: parsed.aisle,
      },
      db
    );
    return {
      ok: true,
      intent: "pantry_add",
      message: `Apuntado ${created.quantity} ${created.unit} de ${created.name} en ${locationLabel(created.location)}.`,
      parsed,
      data: created,
      engine,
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
        engine,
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
        engine,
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
      engine,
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
        image_url: parsed.image_url ?? null,
        aisle: parsed.aisle,
      },
      db
    );
    return {
      ok: true,
      intent: "shopping_add",
      message: `Añadido ${item.name} (${item.quantity}) a la lista de la compra.`,
      parsed,
      data: item,
      engine,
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
        engine,
      };
    }

    const updated = updateShoppingItem(match.id, { is_checked: 1 }, db);
    return {
      ok: true,
      intent: "shopping_check",
      message: `Marcado ${match.name} como comprado.`,
      parsed,
      data: updated,
      engine,
    };
  }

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
        engine,
      };
    }
    return {
      ok: true,
      intent: "pantry_query",
      message: `Tienes ${match.quantity} ${match.unit} de ${match.name} en ${locationLabel(match.location)}.`,
      parsed,
      data: match,
      engine,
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
      engine,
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
    engine,
  };
}

export function executeVoiceCommand(
  rawText: string,
  db: CasaHubDb = getDb()
): VoiceCommandResult {
  const parsed = parseVoiceCommand(rawText);
  return executeParsedCommand(parsed, db, "rules");
}

const SYSTEM_PROMPT = `Eres el analizador de órdenes de cocina de CasaHub. Convierte la frase del usuario en JSON con la clave "actions" (array de acciones).
Cada acción debe tener exactamente estos campos:
- intent: "pantry_add" | "pantry_consume" | "pantry_query" | "shopping_add" | "shopping_check"
- itemName: nombre limpio del producto en español, capitalizado, SIN verbos, SIN artículos ni preposiciones al principio ("Filetes de ternera", "Leche", "Papel de cocina")
- quantity: número (ej: 4, 2, 0.5) o null si no se especifica
- unit: "ud" | "L" | "ml" | "kg" | "g" | "paquetes" | "botellas" | "latas" | "briks" | "cajas" | "bolsas". IMPORTANTE: si el usuario NO dice explícitamente una unidad o envase (como litros, kilos, paquetes, latas, etc.), usa SIEMPRE "ud" (por ejemplo, "4 filetes de ternera" -> quantity: 4, unit: "ud").
- location: "fridge" | "freezer" | "pantry" ("nevera"->fridge, "congelador"->freezer, "despensa"->pantry). Si dice congelador usa "freezer".
- consumeAll: boolean (true si se acabó o pide borrar/quitar todo sin cantidad)`;

async function parseWithOllama(rawText: string): Promise<ParsedVoiceCommand[] | null> {
  const ollamaUrl = process.env.OLLAMA_URL || "http://ollama:11434";
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const res = await fetch(`${ollamaUrl.replace(/\/$/, "")}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        format: "json",
        keep_alive: "30m",
        options: { temperature: 0, num_predict: 200 },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: rawText },
        ],
      }),
    });

    if (!res.ok) return null;
    const json = (await res.json()) as { message?: { content?: string } };
    const content = json?.message?.content;
    if (!content) return null;

    const parsedJson = JSON.parse(content) as {
      actions?: Array<{
        intent?: string;
        itemName?: string;
        quantity?: number | null;
        unit?: string;
        location?: string;
        consumeAll?: boolean;
      }>;
    };

    if (!Array.isArray(parsedJson?.actions) || parsedJson.actions.length === 0) {
      return null;
    }

    const actions: ParsedVoiceCommand[] = [];
    for (const act of parsedJson.actions) {
      const intent = VALID_INTENTS.has(act.intent as VoiceIntent)
        ? (act.intent as VoiceIntent)
        : "unknown";
      if (intent === "unknown") continue;

      const rawName = typeof act.itemName === "string" ? act.itemName.trim() : "";
      const cleanName = capitalizeName(
        rawName.replace(/^(el|la|los|las|un|una|unos|unas|de|a)\s+/i, "")
      );
      if (!cleanName && intent !== "pantry_query") continue;

      const location = VALID_LOCATIONS.has(act.location ?? "")
        ? (act.location as "fridge" | "freezer" | "pantry")
        : "pantry";

      const qty =
        typeof act.quantity === "number" && Number.isFinite(act.quantity) && act.quantity > 0
          ? act.quantity
          : null;

      actions.push({
        intent,
        itemName: cleanName,
        quantity: qty,
        unit: typeof act.unit === "string" && act.unit.trim() ? act.unit.trim() : "ud",
        location,
        consumeAll: Boolean(act.consumeAll),
        rawText,
      });
    }

    return actions.length > 0 ? actions : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function enrichWithFoodImage(act: ParsedVoiceCommand): Promise<ParsedVoiceCommand> {
  if ((act.intent !== "shopping_add" && act.intent !== "pantry_add") || !act.itemName) {
    return act;
  }
  const hits = await searchFoodProducts(act.itemName, 2500);
  const withImg = hits.find((h) => Boolean(h.image_url)) || hits[0];
  if (!withImg) return act;
  return {
    ...act,
    image_url: withImg.image_url,
    aisle: withImg.aisle,
  };
}

export async function executeVoiceCommandSmart(
  rawText: string,
  db: CasaHubDb = getDb()
): Promise<VoiceCommandResult> {
  const llmActions = await parseWithOllama(rawText);

  if (llmActions && llmActions.length > 0) {
    const enriched = await Promise.all(llmActions.map((act) => enrichWithFoodImage(act)));
    const results = enriched.map((act) => executeParsedCommand(act, db, "ollama"));
    const anyOk = results.some((r) => r.ok);
    return {
      ok: anyOk,
      intent: results[0].intent,
      message: results.map((r) => r.message).join(" "),
      parsed: results[0].parsed,
      data: results[0].data,
      engine: "ollama",
    };
  }

  const fallbackParsed = await enrichWithFoodImage(parseVoiceCommand(rawText));
  return executeParsedCommand(fallbackParsed, db, "rules");
}
