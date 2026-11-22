import { afterEach, describe, expect, it } from "vitest";
import type Database from "better-sqlite3";
import { initDatabase } from "@/db";
import { listPantryItems } from "@/lib/repos/pantry";
import { listShoppingItems } from "@/lib/repos/shopping";
import { executeVoiceCommand, parseVoiceCommand } from "@/lib/voice-commands";

let sqlite: Database.Database | null = null;

function createTestDb() {
  const res = initDatabase(":memory:");
  sqlite = res.sqlite;
  return res.db;
}

afterEach(() => {
  sqlite?.close();
  sqlite = null;
});

describe("voice-commands", () => {
  it("parses pantry add, consume, shopping add and query in Spanish", () => {
    const addCmd = parseVoiceCommand("Alexa apunta que hay 2 litros de leche en la nevera");
    expect(addCmd.intent).toBe("pantry_add");
    expect(addCmd.itemName).toBe("Leche");
    expect(addCmd.quantity).toBe(2);
    expect(addCmd.unit).toBe("L");
    expect(addCmd.location).toBe("fridge");

    const consumeCmd = parseVoiceCommand("Alexa apunta que hemos comido pollo");
    expect(consumeCmd.intent).toBe("pantry_consume");
    expect(consumeCmd.itemName).toBe("Pollo");
    expect(consumeCmd.consumeAll).toBe(true);

    const shopCmd = parseVoiceCommand("Apunta huevos a la compra");
    expect(shopCmd.intent).toBe("shopping_add");
    expect(shopCmd.itemName).toBe("Huevos");

    const queryCmd = parseVoiceCommand("¿Qué hay en la nevera?");
    expect(queryCmd.intent).toBe("pantry_query");
    expect(queryCmd.location).toBe("fridge");

    const steakCmd = parseVoiceCommand("Añade a cuatro filetes de ternera en el congelador");
    expect(steakCmd.intent).toBe("pantry_add");
    expect(steakCmd.itemName).toBe("Filetes de ternera");
    expect(steakCmd.quantity).toBe(4);
    expect(steakCmd.location).toBe("freezer");
  });

  it("executes add, partial consume, delete, and shopping commands against SQLite", () => {
    const db = createTestDb();

    const r1 = executeVoiceCommand("Apunta que hay 6 yogures en la nevera", db);
    expect(r1.ok).toBe(true);
    expect(listPantryItems("fridge", db)).toHaveLength(1);
    expect(listPantryItems("fridge", db)[0].quantity).toBe(6);

    const r2 = executeVoiceCommand("Hemos comido 2 yogures", db);
    expect(r2.ok).toBe(true);
    expect(listPantryItems("fridge", db)[0].quantity).toBe(4);

    const r3 = executeVoiceCommand("Borra yogures del inventario", db);
    expect(r3.ok).toBe(true);
    expect(listPantryItems("fridge", db)).toHaveLength(0);

    const r4 = executeVoiceCommand("Apunta pan a la compra", db);
    expect(r4.ok).toBe(true);
    expect(listShoppingItems(db).items.some((i) => i.name === "Pan")).toBe(true);
  });
});
