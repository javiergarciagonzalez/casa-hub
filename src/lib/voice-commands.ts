import { eq } from "drizzle-orm";
import type { CasaHubDb } from "@/db";
import { getDb } from "@/db";
import { mealPlans, recipes, type ShoppingItem } from "@/db/schema";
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
import { getAllSettings } from "@/lib/repos/settings";
import { getWeatherForecast } from "@/lib/weather";
import { searchFoodProducts } from "@/lib/food-search";
import { searchYoutubeVideos, type YoutubeVideoResult } from "@/lib/youtube-search";
import { getTodayIsoDate } from "@/lib/formatters";
import { emitWallEvent } from "@/lib/wall-events";
import { extractFirstUrlFromText, isSafePublicHttpUrl } from "@/lib/recipe-importer";
import { importAndSaveRecipeFromUrl } from "@/lib/recipe-url-service";

export type VoiceIntent =
  | "pantry_add"
  | "pantry_consume"
  | "pantry_query"
  | "shopping_add"
  | "shopping_check"
  | "shopping_query"
  | "timer_start"
  | "timer_cancel"
  | "youtube_play"
  | "weather_query"
  | "meals_query"
  | "screen_navigate"
  | "recipe_import"
  | "unknown";

export interface ParsedVoiceCommand {
  intent: VoiceIntent;
  itemName: string;
  quantity: number | null;
  unit: string;
  location: "fridge" | "freezer" | "pantry";
  consumeAll: boolean;
  timerSeconds?: number | null;
  targetHref?: string | null;
  image_url?: string | null;
  aisle?: string;
  rawText: string;
}

export interface VoiceCommandResult {
  ok: boolean;
  intent: VoiceIntent;
  message: string;
  speech: string;
  parsed: ParsedVoiceCommand;
  data?:
    | PantryItemDTO
    | PantryItemDTO[]
    | ShoppingItem
    | ShoppingItem[]
    | YoutubeVideoResult
    | Record<string, unknown>
    | null;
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
  quince: 15,
  veinte: 20,
  treinta: 30,
  cuarenta: 40,
  cuarentaicinco: 45,
  media: 0.5,
  medio: 0.5,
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
  "shopping_query",
  "timer_start",
  "timer_cancel",
  "youtube_play",
  "weather_query",
  "meals_query",
  "screen_navigate",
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

function parseTimerDurationSeconds(norm: string): {
  seconds: number | null;
  label: string;
} {
  let totalSeconds = 0;
  let matched = false;

  const parseTokenNum = (tok: string): number | null => {
    const n = Number(tok.replace(",", "."));
    if (!Number.isNaN(n) && n > 0) return n;
    return NUMBER_WORDS[tok] ?? null;
  };

  const hourMatch = norm.match(
    /\b(\d+|un|una|dos|tres|media)\s*(hora|horas|h)\b/
  );
  if (hourMatch) {
    const val = hourMatch[1] === "media" ? 0.5 : parseTokenNum(hourMatch[1]);
    if (val) {
      totalSeconds += Math.round(val * 3600);
      matched = true;
    }
  }

  const minMatch = norm.match(
    /\b(\d+|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta)\s*(minuto|minutos|min|mins|m)\b/
  );
  if (minMatch) {
    const val = parseTokenNum(minMatch[1]);
    if (val) {
      totalSeconds += Math.round(val * 60);
      matched = true;
    }
  }

  const secMatch = norm.match(
    /\b(\d+|cinco|diez|quince|veinte|treinta|cuarenta)\s*(segundo|segundos|seg|segs|s)\b/
  );
  if (secMatch) {
    const val = parseTokenNum(secMatch[1]);
    if (val) {
      totalSeconds += Math.round(val);
      matched = true;
    }
  }

  const labelMatch = norm.match(/\b(?:para)\s+(?:el |la |los |las )?([a-z0-9 ]+)$/);
  let label = "";
  if (labelMatch?.[1]) {
    const cleaned = labelMatch[1]
      .replace(
        /\b(\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta)\s*(hora|horas|minuto|minutos|min|segundo|segundos|seg)\b/g,
        ""
      )
      .replace(/^(para|de|el|la|los|las)\s+/g, "")
      .replace(/\b(en la cocina|cocina)\b/g, "")
      .trim();
    if (cleaned) {
      label = capitalizeName(cleaned);
    }
  }

  return { seconds: matched && totalSeconds > 0 ? totalSeconds : null, label };
}

export function parseVoiceCommand(rawText: string): ParsedVoiceCommand {
  let norm = normalizeText(rawText);

  norm = norm
    .replace(/^(oye |hey )?(alexa|siri|casahub|casa hub)\s+/i, "")
    .replace(/^(por favor|porfa)\s+/i, "")
    .replace(/\s+(por favor|porfa)$/i, "")
    .trim();

  // 1. Timer Cancel
  if (
    /\b(para|parar|deten|detener|cancela|cancelar|quita|quitar|borra|apaga)\b.*\b(temporizador|temporizadores|timer|timers|alarma|cuenta atras)\b/.test(
      norm
    )
  ) {
    return {
      intent: "timer_cancel",
      itemName: "",
      quantity: null,
      unit: "ud",
      location: "pantry",
      consumeAll: false,
      rawText,
    };
  }

  // 2. Timer Start
  if (
    /\b(temporizador|timer|cuenta atras|alarma)\b/.test(norm) ||
    /^(avisame en|pon)\s+(\d+|un|una|dos|tres|cinco|diez|quince|veinte|treinta)\s+(minuto|minutos|segundo|segundos|hora|horas)\b/.test(
      norm
    )
  ) {
    const { seconds, label } = parseTimerDurationSeconds(norm);
    return {
      intent: "timer_start",
      itemName: label || "Cocina",
      quantity: null,
      unit: "s",
      location: "pantry",
      consumeAll: false,
      timerSeconds: seconds ?? 300,
      rawText,
    };
  }

  // 3. YouTube Video Command
  if (
    /\b(youtube|video|videos)\b/.test(norm) ||
    /^(pon|reproduce|busca)\s+(un video|videos|en youtube)\b/.test(norm)
  ) {
    const query = norm
      .replace(
        /^(pon|ponga|reproduce|busca|buscar|abre|abrir|muestra|enseñame|ensename)\s+/i,
        ""
      )
      .replace(/\b(un video de|videos de|video de|en youtube de|en youtube|youtube)\b/gi, " ")
      .replace(/\b(en la cocina|en el ipad)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();

    return {
      intent: "youtube_play",
      itemName: capitalizeName(query || "Recetas fáciles de cocina"),
      quantity: null,
      unit: "ud",
      location: "pantry",
      consumeAll: false,
      rawText,
    };
  }

  // 4. Weather Query
  if (
    /\b(que tiempo hace|tiempo hoy|temperatura|va a llover|llovera|prevision del tiempo|clima)\b/.test(
      norm
    )
  ) {
    return {
      intent: "weather_query",
      itemName: "",
      quantity: null,
      unit: "ud",
      location: "pantry",
      consumeAll: false,
      rawText,
    };
  }

  // 5. Today's Meals Query
  if (
    /\b(que comemos|que cenamos|que desayunamos|que hay de comer|que hay para comer|que hay de cena|que hay para cenar|menu de hoy)\b/.test(
      norm
    )
  ) {
    return {
      intent: "meals_query",
      itemName: "",
      quantity: null,
      unit: "ud",
      location: "pantry",
      consumeAll: false,
      rawText,
    };
  }

  // 6. Screen Navigation / Ambient Mode
  if (/^(abre|abrir|muestra|ir a|ve a|pon el modo|activa el modo)\b/.test(norm)) {
    if (/\b(reposo|ambiente|noche|reloj|salvapantallas)\b/.test(norm)) {
      return {
        intent: "screen_navigate",
        itemName: "Modo reposo",
        quantity: null,
        unit: "ud",
        location: "pantry",
        consumeAll: false,
        targetHref: "ambient",
        rawText,
      };
    }
    const navMap: Array<{ regex: RegExp; href: string; label: string }> = [
      { regex: /\b(compra|lista de la compra)\b/, href: "/shopping", label: "Lista de la compra" },
      { regex: /\b(receta|recetas|recetario)\b/, href: "/recipes", label: "Recetario" },
      { regex: /\b(menu|planificador)\b/, href: "/meals", label: "Planificador semanal" },
      { regex: /\b(despensa|nevera|inventario)\b/, href: "/pantry", label: "Despensa y nevera" },
      { regex: /\b(agenda|calendario)\b/, href: "/calendar", label: "Agenda familiar" },
      { regex: /\b(tareas|rutinas)\b/, href: "/chores", label: "Tareas de hoy" },
      { regex: /\b(notas|wifi)\b/, href: "/notes", label: "Tablón de notas" },
      { regex: /\b(inicio|dashboard|panel)\b/, href: "/", label: "Panel principal" },
    ];
    for (const entry of navMap) {
      if (entry.regex.test(norm)) {
        return {
          intent: "screen_navigate",
          itemName: entry.label,
          quantity: null,
          unit: "ud",
          location: "pantry",
          consumeAll: false,
          targetHref: entry.href,
          rawText,
        };
      }
    }
  }

  // 7. Shopping List Query
  if (
    /^(que hay en la lista|que falta por comprar|que tenemos que comprar|dime la lista de la compra|lee la lista de la compra)\b/.test(
      norm
    )
  ) {
    return {
      intent: "shopping_query",
      itemName: "",
      quantity: null,
      unit: "ud",
      location: "pantry",
      consumeAll: false,
      rawText,
    };
  }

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

function makeResult(
  ok: boolean,
  intent: VoiceIntent,
  message: string,
  parsed: ParsedVoiceCommand,
  data: VoiceCommandResult["data"] = null,
  engine: "ollama" | "rules" = "rules"
): VoiceCommandResult {
  return {
    ok,
    intent,
    message,
    speech: message,
    parsed,
    data,
    engine,
  };
}

export function executeParsedCommand(
  parsed: ParsedVoiceCommand,
  db: CasaHubDb = getDb(),
  engine: "ollama" | "rules" = "rules"
): VoiceCommandResult {
  const nonItemIntents = new Set<VoiceIntent>([
    "pantry_query",
    "shopping_query",
    "timer_start",
    "timer_cancel",
    "weather_query",
    "meals_query",
    "screen_navigate",
  ]);

  if (parsed.intent === "unknown" || (!parsed.itemName && !nonItemIntents.has(parsed.intent))) {
    return makeResult(
      false,
      parsed.intent,
      'No entendí el comando. Prueba con: "apunta leche a la compra", "pon un temporizador de 10 minutos" o "pon un vídeo de lasaña".',
      parsed,
      null,
      engine
    );
  }

  if (parsed.intent === "timer_start") {
    const secs = Math.max(5, Math.round(parsed.timerSeconds ?? 300));
    const label = parsed.itemName || "Cocina";
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    const humanDur =
      mins > 0 && remSecs > 0
        ? `${mins} minutos y ${remSecs} segundos`
        : mins > 0
          ? `${mins} ${mins === 1 ? "minuto" : "minutos"}`
          : `${secs} segundos`;
    const msg = `Temporizador iniciado de ${humanDur} (${label}).`;

    emitWallEvent({
      type: "timer_start",
      title: msg,
      subtitle: "Pantalla activa con alarma sonora en el iPad",
      payload: { seconds: secs, label },
    });

    return makeResult(true, "timer_start", msg, parsed, { seconds: secs, label }, engine);
  }

  if (parsed.intent === "timer_cancel") {
    const msg = "He detenido los temporizadores activos en la cocina.";
    emitWallEvent({
      type: "timer_clear",
      title: msg,
    });
    return makeResult(true, "timer_cancel", msg, parsed, null, engine);
  }

  if (parsed.intent === "screen_navigate") {
    if (parsed.targetHref === "ambient") {
      const msg = "Activando el modo reposo en el iPad de la cocina.";
      emitWallEvent({
        type: "ambient_mode",
        title: msg,
        payload: { active: true },
      });
      return makeResult(true, "screen_navigate", msg, parsed, { href: "ambient" }, engine);
    }

    const href = parsed.targetHref || "/";
    const msg = `Abriendo ${parsed.itemName || "CasaHub"} en el iPad.`;
    emitWallEvent({
      type: "navigate",
      title: msg,
      payload: { href },
    });
    return makeResult(true, "screen_navigate", msg, parsed, { href }, engine);
  }

  if (parsed.intent === "shopping_query") {
    const { items } = listShoppingItems(db);
    const pending = items.filter((i) => i.is_checked === 0);
    if (pending.length === 0) {
      return makeResult(
        true,
        "shopping_query",
        "La lista de la compra está vacía. ¡No falta nada!",
        parsed,
        [],
        engine
      );
    }
    const preview = pending
      .slice(0, 6)
      .map((i) => i.name)
      .join(", ");
    const msg = `Tienes ${pending.length} productos por comprar: ${preview}${
      pending.length > 6 ? ` y ${pending.length - 6} más` : ""
    }.`;
    return makeResult(true, "shopping_query", msg, parsed, pending, engine);
  }

  if (parsed.intent === "meals_query") {
    const today = getTodayIsoDate(new Date());
    const rows = db
      .select({
        meal_slot: mealPlans.meal_slot,
        custom_title: mealPlans.custom_title,
        recipe_title: recipes.title,
      })
      .from(mealPlans)
      .leftJoin(recipes, eq(mealPlans.recipe_id, recipes.id))
      .where(eq(mealPlans.plan_date, today))
      .all();

    if (rows.length === 0) {
      return makeResult(
        true,
        "meals_query",
        "Hoy todavía no tenéis ningún plato planificado en el menú.",
        parsed,
        null,
        engine
      );
    }

    const slotLabel: Record<string, string> = {
      breakfast: "Desayuno",
      lunch: "Comida",
      dinner: "Cena",
      snack: "Merienda",
    };
    const parts = rows.map(
      (r) => `${slotLabel[r.meal_slot] || r.meal_slot}: ${r.recipe_title || r.custom_title}`
    );
    const msg = `Menú de hoy: ${parts.join(". ")}.`;
    return makeResult(true, "meals_query", msg, parsed, { meals: rows }, engine);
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
      const msg = `Actualizado ${match.name}: ahora hay ${
        updated?.quantity ?? match.quantity + qtyToAdd
      } ${match.unit} en ${locationLabel(match.location)}.`;
      emitWallEvent({
        type: "data_updated",
        scope: "pantry",
        title: msg,
        imageUrl: match.image_url ?? parsed.image_url ?? null,
      });
      return makeResult(true, "pantry_add", msg, parsed, updated, engine);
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
    const msg = `Apuntado ${created.quantity} ${created.unit} de ${created.name} en ${locationLabel(
      created.location
    )}.`;
    emitWallEvent({
      type: "data_updated",
      scope: "pantry",
      title: msg,
      imageUrl: created.image_url ?? null,
    });
    return makeResult(true, "pantry_add", msg, parsed, created, engine);
  }

  if (parsed.intent === "pantry_consume") {
    const existingItems = listPantryItems("all", db);
    const match = findMatchingPantryItem(existingItems, parsed.itemName);

    if (!match) {
      return makeResult(
        false,
        "pantry_consume",
        `No encontré "${parsed.itemName}" en el inventario.`,
        parsed,
        null,
        engine
      );
    }

    const qtyToRemove = parsed.quantity ?? match.quantity;
    if (parsed.consumeAll || match.quantity - qtyToRemove <= 0) {
      deletePantryItem(match.id, db);
      const msg = `He quitado ${match.name} de ${locationLabel(match.location)}.`;
      emitWallEvent({
        type: "data_updated",
        scope: "pantry",
        title: msg,
        imageUrl: match.image_url ?? null,
      });
      return makeResult(true, "pantry_consume", msg, parsed, match, engine);
    }

    const updated = updatePantryItem(
      match.id,
      { quantity: match.quantity - qtyToRemove },
      db
    );
    const msg = `Anotado: quedan ${updated?.quantity ?? 0} ${match.unit} de ${match.name}.`;
    emitWallEvent({
      type: "data_updated",
      scope: "pantry",
      title: msg,
      imageUrl: match.image_url ?? null,
    });
    return makeResult(true, "pantry_consume", msg, parsed, updated, engine);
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
    const msg = `Añadido ${item.name} (${item.quantity}) a la lista de la compra.`;
    emitWallEvent({
      type: "data_updated",
      scope: "shopping",
      title: msg,
      imageUrl: item.image_url ?? null,
    });
    return makeResult(true, "shopping_add", msg, parsed, item, engine);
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
      return makeResult(
        false,
        "shopping_check",
        `No encontré "${parsed.itemName}" pendiente en la lista de la compra.`,
        parsed,
        null,
        engine
      );
    }

    const updated = updateShoppingItem(match.id, { is_checked: 1 }, db);
    const msg = `Marcado ${match.name} como comprado.`;
    emitWallEvent({
      type: "data_updated",
      scope: "shopping",
      title: msg,
      imageUrl: match.image_url ?? null,
    });
    return makeResult(true, "shopping_check", msg, parsed, updated, engine);
  }

  // pantry_query
  const allItems = listPantryItems("all", db);
  if (parsed.itemName) {
    const match = findMatchingPantryItem(allItems, parsed.itemName);
    if (!match) {
      return makeResult(
        true,
        "pantry_query",
        `No tienes ${parsed.itemName} en el inventario.`,
        parsed,
        null,
        engine
      );
    }
    return makeResult(
      true,
      "pantry_query",
      `Tienes ${match.quantity} ${match.unit} de ${match.name} en ${locationLabel(match.location)}.`,
      parsed,
      match,
      engine
    );
  }

  const filtered =
    parsed.location !== "pantry"
      ? allItems.filter((i) => i.location === parsed.location)
      : allItems;

  if (filtered.length === 0) {
    return makeResult(
      true,
      "pantry_query",
      `No hay productos registrados en ${locationLabel(parsed.location)}.`,
      parsed,
      [],
      engine
    );
  }

  const summary = filtered
    .slice(0, 6)
    .map((i) => `${i.name} (${i.quantity} ${i.unit})`)
    .join(", ");
  return makeResult(
    true,
    "pantry_query",
    `En ${locationLabel(parsed.location)} hay: ${summary}${
      filtered.length > 6 ? ` y ${filtered.length - 6} más` : ""
    }.`,
    parsed,
    filtered,
    engine
  );
}

export function executeVoiceCommand(
  rawText: string,
  db: CasaHubDb = getDb()
): VoiceCommandResult {
  const parsed = parseVoiceCommand(rawText);
  return executeParsedCommand(parsed, db, "rules");
}

const SYSTEM_PROMPT = `Eres el analizador de órdenes de cocina de CasaHub (iPad de pared + Siri). Convierte la frase del usuario en JSON con la clave "actions" (array de acciones).
Cada acción debe tener estos campos:
- intent: "pantry_add" | "pantry_consume" | "pantry_query" | "shopping_add" | "shopping_check" | "shopping_query" | "timer_start" | "timer_cancel" | "youtube_play" | "weather_query" | "meals_query" | "screen_navigate"
- itemName: nombre limpio del producto en español ("Filetes de ternera", "Leche"), o texto de búsqueda si es "youtube_play" ("Cómo hacer lasaña"), o etiqueta del timer si es "timer_start" ("Pasta")
- quantity: número (ej: 4, 2, 0.5) o null
- unit: "ud" | "L" | "ml" | "kg" | "g" | "paquetes" | "botellas" | "latas" | "briks" | "cajas" | "bolsas". Si no dice unidad usa "ud".
- location: "fridge" | "freezer" | "pantry" ("nevera"->fridge, "congelador"->freezer, "despensa"->pantry)
- consumeAll: boolean
- timerSeconds: número de segundos si intent es "timer_start" (ej: 10 minutos -> 600), o null`;

async function parseWithOllama(rawText: string): Promise<ParsedVoiceCommand[] | null> {
  const ollamaUrl = process.env.OLLAMA_URL || "http://ollama:11434";
  const model = process.env.OLLAMA_MODEL || "qwen2.5:3b";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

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
        options: { temperature: 0, num_predict: 220 },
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
        timerSeconds?: number | null;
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
        timerSeconds:
          typeof act.timerSeconds === "number" && act.timerSeconds > 0
            ? Math.round(act.timerSeconds)
            : null,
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

async function executeAsyncIntentIfNeeded(
  act: ParsedVoiceCommand,
  db: CasaHubDb,
  engine: "ollama" | "rules"
): Promise<VoiceCommandResult | null> {
  if (act.intent === "youtube_play") {
    const query = act.itemName || "Recetas fáciles de cocina";
    const videos = await searchYoutubeVideos(query);
    const best = videos[0] ?? null;
    const msg = best
      ? `Abriendo en el iPad el vídeo "${best.title}" de ${best.channelTitle}.`
      : `Buscando "${query}" en YouTube de la cocina.`;

    emitWallEvent({
      type: "youtube_play",
      title: best ? best.title : `YouTube: ${query}`,
      subtitle: best ? best.channelTitle : "Abriendo reproductor en cocina",
      imageUrl: best?.thumbnail ?? null,
      payload: {
        query,
        video: best,
      },
    });

    return makeResult(true, "youtube_play", msg, act, best, engine);
  }

  if (act.intent === "weather_query") {
    const settings = await getAllSettings();
    const lat = Number(settings.location_lat ?? "40.4168");
    const lon = Number(settings.location_lon ?? "-3.7038");
    const locName = settings.location_name || "Madrid";
    const forecast = await getWeatherForecast(
      Number.isFinite(lat) ? lat : 40.4168,
      Number.isFinite(lon) ? lon : -3.7038,
      locName,
      false
    );

    if (!forecast.current) {
      return makeResult(
        true,
        "weather_query",
        `Ahora mismo no pude consultar el tiempo en ${locName}.`,
        act,
        null,
        engine
      );
    }

    const today = forecast.daily?.[0];
    const rainInfo =
      today && today.precipitationProb >= 25
        ? ` Probabilidad de lluvia del ${today.precipitationProb} por ciento.`
        : "";
    const rangeInfo = today
      ? ` Máxima de ${today.tempMax} y mínima de ${today.tempMin} grados.`
      : "";
    const msg = `En ${locName} ahora hace ${forecast.current.temperature} grados y está ${forecast.current.label.toLowerCase()}.${rangeInfo}${rainInfo}`;

    return makeResult(true, "weather_query", msg, act, { forecast }, engine);
  }

  return null;
}

export async function executeVoiceCommandSmart(
  rawText: string,
  db: CasaHubDb = getDb()
): Promise<VoiceCommandResult> {
  // Fast-path URL import: if user shares or sends a recipe link (e.g. via Apple Shortcuts / Siri)
  const sharedUrl = extractFirstUrlFromText(rawText);
  if (sharedUrl && isSafePublicHttpUrl(sharedUrl)) {
    const imported = await importAndSaveRecipeFromUrl(sharedUrl);
    const dummyParsed: ParsedVoiceCommand = {
      intent: "recipe_import",
      itemName: imported.ok ? imported.recipe.title : sharedUrl,
      quantity: null,
      unit: "",
      location: "pantry",
      consumeAll: false,
      rawText,
    };
    if (imported.ok) {
      const msg = imported.alreadyExisted
        ? `La receta "${imported.recipe.title}" ya estaba en tu recetario.`
        : `Receta "${imported.recipe.title}" añadida al recetario.`;
      return makeResult(
        true,
        "recipe_import",
        msg,
        dummyParsed,
        { recipe: imported.recipe, alreadyExisted: imported.alreadyExisted },
        "rules"
      );
    }
    return makeResult(
      false,
      "recipe_import",
      `No pude importar la receta desde ese enlace: ${imported.error}`,
      dummyParsed,
      undefined,
      "rules"
    );
  }

  // Fast-path deterministic intents (timers, youtube, navigation, weather, meals) for instant <150ms Siri response!
  const ruleParsed = parseVoiceCommand(rawText);
  if (
    ruleParsed.intent === "timer_start" ||
    ruleParsed.intent === "timer_cancel" ||
    ruleParsed.intent === "youtube_play" ||
    ruleParsed.intent === "weather_query" ||
    ruleParsed.intent === "meals_query" ||
    ruleParsed.intent === "screen_navigate" ||
    ruleParsed.intent === "shopping_query"
  ) {
    const asyncRes = await executeAsyncIntentIfNeeded(ruleParsed, db, "rules");
    if (asyncRes) return asyncRes;
    return executeParsedCommand(ruleParsed, db, "rules");
  }

  const llmActions = await parseWithOllama(rawText);

  if (llmActions && llmActions.length > 0) {
    const enriched = await Promise.all(llmActions.map((act) => enrichWithFoodImage(act)));
    const results: VoiceCommandResult[] = [];
    for (const act of enriched) {
      const asyncRes = await executeAsyncIntentIfNeeded(act, db, "ollama");
      results.push(asyncRes ?? executeParsedCommand(act, db, "ollama"));
    }
    const anyOk = results.some((r) => r.ok);
    const combinedMessage = results.map((r) => r.message).join(" ");
    return {
      ok: anyOk,
      intent: results[0].intent,
      message: combinedMessage,
      speech: combinedMessage,
      parsed: results[0].parsed,
      data: results[0].data,
      engine: "ollama",
    };
  }

  const fallbackParsed = await enrichWithFoodImage(ruleParsed);
  const asyncFallback = await executeAsyncIntentIfNeeded(fallbackParsed, db, "rules");
  if (asyncFallback) return asyncFallback;
  return executeParsedCommand(fallbackParsed, db, "rules");
}
