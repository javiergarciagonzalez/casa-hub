import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { SPANISH_RECIPES_CATALOG } from "@/lib/spanish-recipes-catalog";

export type CasaHubDb = BetterSQLite3Database<typeof schema>;

interface DbSingleton {
  sqlite: Database.Database;
  db: CasaHubDb;
}

const globalForDb = globalThis as unknown as {
  __casahubDb?: DbSingleton;
};

export function getDatabasePath(): string {
  return process.env.DATABASE_PATH || "./data/casahub.db";
}

function ensureTables(sqlite: Database.Database): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      avatar_emoji TEXT NOT NULL DEFAULT '🙂',
      color TEXT NOT NULL DEFAULT '#3b82f6',
      is_pet INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS shopping_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      quantity TEXT NOT NULL DEFAULT '1',
      aisle TEXT NOT NULL DEFAULT 'otros',
      is_checked INTEGER NOT NULL DEFAULT 0,
      is_staple INTEGER NOT NULL DEFAULT 0,
      added_by_member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      image_url TEXT,
      source_url TEXT,
      prep_minutes INTEGER NOT NULL DEFAULT 15,
      cook_minutes INTEGER NOT NULL DEFAULT 20,
      servings INTEGER NOT NULL DEFAULT 2,
      tags_json TEXT NOT NULL DEFAULT '[]',
      ingredients_json TEXT NOT NULL DEFAULT '[]',
      steps_json TEXT NOT NULL DEFAULT '[]',
      is_favorite INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meal_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_date TEXT NOT NULL,
      meal_slot TEXT NOT NULL,
      recipe_id INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
      custom_title TEXT,
      servings INTEGER NOT NULL DEFAULT 2,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_meal_plans_date_slot
      ON meal_plans(plan_date, meal_slot);

    CREATE TABLE IF NOT EXISTS pantry_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT 'pantry',
      quantity REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'ud',
      expiry_date TEXT,
      aisle TEXT NOT NULL DEFAULT 'despensa',
      notes TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS calendar_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      start_at TEXT NOT NULL,
      end_at TEXT,
      all_day INTEGER NOT NULL DEFAULT 0,
      member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      location TEXT,
      notes TEXT,
      google_event_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ical_feeds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#10b981',
      member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      last_synced_at TEXT,
      last_error TEXT
    );

    CREATE TABLE IF NOT EXISTS hidden_ical_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      feed_id INTEGER NOT NULL REFERENCES ical_feeds(id) ON DELETE CASCADE,
      uid TEXT NOT NULL,
      hidden_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_hidden_ical_events_feed_uid
      ON hidden_ical_events(feed_id, uid);

    CREATE TABLE IF NOT EXISTS chores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'daily',
      assigned_member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      frequency_days INTEGER,
      icon TEXT NOT NULL DEFAULT 'CheckCircle2',
      last_completed_at TEXT,
      last_completed_by_member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      streak_count INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS chore_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chore_id INTEGER NOT NULL REFERENCES chores(id) ON DELETE CASCADE,
      completed_by_member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      completed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL DEFAULT 'amber',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      author_member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS favorite_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      aisle TEXT NOT NULL DEFAULT 'otros',
      image_url TEXT,
      source TEXT NOT NULL DEFAULT 'manual',
      purchase_count INTEGER NOT NULL DEFAULT 1,
      last_purchased_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_favorite_products_norm
      ON favorite_products(normalized_name);
  `);

  const safeAlters = [
    "ALTER TABLE shopping_items ADD COLUMN image_url TEXT",
    "ALTER TABLE pantry_items ADD COLUMN image_url TEXT",
    "ALTER TABLE recipes ADD COLUMN meal_type TEXT NOT NULL DEFAULT 'ambos'",
    "ALTER TABLE recipes ADD COLUMN prep_effort TEXT NOT NULL DEFAULT 'poca_prep'",
    "ALTER TABLE recipes ADD COLUMN mood TEXT NOT NULL DEFAULT 'casero'",
    "ALTER TABLE recipes ADD COLUMN cuisine TEXT NOT NULL DEFAULT 'española'",
    "ALTER TABLE calendar_events ADD COLUMN google_event_id TEXT",
    "ALTER TABLE pantry_items ADD COLUMN stock_level TEXT NOT NULL DEFAULT 'ok'",
    "ALTER TABLE notes ADD COLUMN drawing_data TEXT",
  ];
  for (const sql of safeAlters) {
    try {
      sqlite.exec(sql);
    } catch {
      // Column already exists
    }
  }
}

export function seedDefaultData(sqlite: Database.Database): void {
  const now = new Date().toISOString();

  // 1. Settings
  const settingsCount = (
    sqlite.prepare("SELECT COUNT(*) as count FROM settings").get() as { count: number }
  ).count;
  if (settingsCount === 0) {
    const insertSetting = sqlite.prepare(
      "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)"
    );
    const defaults: Array<[string, string]> = [
      ["location_name", "Madrid"],
      ["location_lat", "40.4168"],
      ["location_lon", "-3.7038"],
      ["theme", "light"],
      ["auto_dark_start", "21:30"],
      ["auto_dark_end", "07:30"],
      ["ambient_idle_minutes", "10"],
      ["wifi_ssid", ""],
      ["wifi_password", ""],
      ["wifi_security", "WPA"],
    ];
    for (const [k, v] of defaults) {
      insertSetting.run(k, v, now);
    }
  }

  // 2. Members
  const membersCount = (
    sqlite.prepare("SELECT COUNT(*) as count FROM members").get() as { count: number }
  ).count;
  if (membersCount === 0) {
    const insertMember = sqlite.prepare(
      "INSERT INTO members (name, avatar_emoji, color, is_pet, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    insertMember.run("Gon", "👨", "#3b82f6", 0, 1, now);
    insertMember.run("Marina", "👩", "#10b981", 0, 2, now);
    insertMember.run("Neo", "🐶", "#f59e0b", 1, 3, now);
  }

  // 3. Shopping staples
  const shoppingCount = (
    sqlite.prepare("SELECT COUNT(*) as count FROM shopping_items").get() as { count: number }
  ).count;
  if (shoppingCount === 0) {
    const insertItem = sqlite.prepare(
      "INSERT INTO shopping_items (name, quantity, aisle, is_checked, is_staple, created_at, updated_at) VALUES (?, ?, ?, 1, 1, ?, ?)"
    );
    const staples: Array<[string, string, string]> = [
      ["Leche", "1 L", "lacteos"],
      ["Huevos", "1 docena", "lacteos"],
      ["Pan", "1 barra", "panaderia"],
      ["Tomates", "500 g", "fruta_verdura"],
      ["Comida Neo", "1 saco", "mascota"],
    ];
    for (const [name, qty, aisle] of staples) {
      insertItem.run(name, qty, aisle, now, now);
    }
  }

  // 4. Recipes
  const recipesCount = (
    sqlite.prepare("SELECT COUNT(*) as count FROM recipes").get() as { count: number }
  ).count;
  if (recipesCount === 0) {
    const insertRecipe = sqlite.prepare(
      `INSERT INTO recipes (title, description, prep_minutes, cook_minutes, servings, tags_json, ingredients_json, steps_json, is_favorite, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertRecipe.run(
      "Tortilla de patatas",
      "Clásica tortilla española jugosa por dentro.",
      15,
      20,
      4,
      JSON.stringify(["clásica", "cena", "española"]),
      JSON.stringify([
        { name: "Patatas", quantity: 600, unit: "g", aisle: "fruta_verdura" },
        { name: "Huevos", quantity: 6, unit: "ud", aisle: "lacteos" },
        { name: "Cebolla", quantity: 1, unit: "ud", aisle: "fruta_verdura" },
        { name: "Aceite de oliva", quantity: 100, unit: "ml", aisle: "despensa" },
        { name: "Sal", quantity: 1, unit: "pizca", aisle: "despensa" },
      ]),
      JSON.stringify([
        { text: "Pela y corta las patatas en láminas finas y la cebolla en juliana." },
        { text: "Pocha las patatas y la cebolla a fuego medio en abundante aceite.", timerMinutes: 15 },
        { text: "Bate los huevos con sal, mezcla con la patata escurrida y cuaja en la sartén.", timerMinutes: 5 },
      ]),
      1,
      now,
      now
    );
    insertRecipe.run(
      "Salmón al horno con verduras",
      "Cena rápida, ligera y rica en omega-3.",
      10,
      18,
      2,
      JSON.stringify(["rápida", "saludable", "cena"]),
      JSON.stringify([
        { name: "Lomos de salmón", quantity: 2, unit: "ud", aisle: "carne_pescado" },
        { name: "Calabacín", quantity: 1, unit: "ud", aisle: "fruta_verdura" },
        { name: "Tomates cherry", quantity: 200, unit: "g", aisle: "fruta_verdura" },
        { name: "Limón", quantity: 1, unit: "ud", aisle: "fruta_verdura" },
      ]),
      JSON.stringify([
        { text: "Precalienta el horno a 200 °C y coloca las verduras troceadas en la bandeja." },
        { text: "Añade los lomos de salmón encima con sal, pimienta y rodajas de limón." },
        { text: "Hornea hasta que el salmón esté jugoso y dorado.", timerMinutes: 18 },
      ]),
      1,
      now,
      now
    );
  }

  // 5. Chores
  const choresCount = (
    sqlite.prepare("SELECT COUNT(*) as count FROM chores").get() as { count: number }
  ).count;
  if (choresCount === 0) {
    const neo = sqlite
      .prepare("SELECT id FROM members WHERE is_pet = 1 LIMIT 1")
      .get() as { id: number } | undefined;
    const neoId = neo?.id ?? null;

    const insertChore = sqlite.prepare(
      `INSERT INTO chores (title, category, assigned_member_id, frequency_days, icon, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertChore.run("Comida mañana Neo", "pet", neoId, 1, "Dog", 1);
    insertChore.run("Comida noche Neo", "pet", neoId, 1, "Dog", 2);
    insertChore.run("Paseo Neo", "pet", neoId, 1, "Footprints", 3);
    insertChore.run("Poner lavavajillas", "evening", null, 1, "Sparkles", 4);
  }

  // 6. Notes
  const notesCount = (
    sqlite.prepare("SELECT COUNT(*) as count FROM notes").get() as { count: number }
  ).count;
  if (notesCount === 0) {
    sqlite
      .prepare(
        "INSERT INTO notes (title, content, color, is_pinned, updated_at) VALUES (?, ?, ?, 1, ?)"
      )
      .run(
        "¡Bienvenidos a CasaHub!",
        "Aquí tenéis el centro de control de la cocina: menú semanal, lista de la compra, tareas de Neo y calendario familiar.",
        "amber",
        now
      );
  }

  // 7. Catálogo de recetas españolas (siembra idempotente por título + backfill de fotos)
  const existingRows = sqlite.prepare("SELECT id, title, image_url FROM recipes").all() as Array<{
    id: number;
    title: string;
    image_url: string | null;
  }>;
  const existingByTitle = new Map(existingRows.map((r) => [r.title.toLowerCase(), r]));
  const insertCatalogRecipe = sqlite.prepare(
    `INSERT INTO recipes (
      title, description, image_url, prep_minutes, cook_minutes, servings,
      meal_type, prep_effort, mood, cuisine,
      tags_json, ingredients_json, steps_json, is_favorite, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  );
  const updateCatalogImage = sqlite.prepare(
    "UPDATE recipes SET image_url = ?, description = COALESCE(NULLIF(description, ''), ?) WHERE id = ?"
  );
  for (const item of SPANISH_RECIPES_CATALOG) {
    const existing = existingByTitle.get(item.title.toLowerCase());
    if (!existing) {
      insertCatalogRecipe.run(
        item.title,
        item.description,
        item.image_url ?? null,
        item.prep_minutes,
        item.cook_minutes,
        item.servings,
        item.meal_type,
        item.prep_effort,
        item.mood,
        item.cuisine,
        JSON.stringify(item.tags),
        JSON.stringify(item.ingredients),
        JSON.stringify(item.steps),
        now,
        now
      );
    } else if (!existing.image_url && item.image_url) {
      updateCatalogImage.run(item.image_url, item.description, existing.id);
    }
  }
}

export function initDatabase(dbPath?: string): DbSingleton {
  const targetPath = dbPath ?? getDatabasePath();
  if (targetPath !== ":memory:") {
    const dir = path.dirname(path.resolve(targetPath));
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const sqlite = new Database(targetPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("foreign_keys = ON");

  ensureTables(sqlite);
  seedDefaultData(sqlite);

  const db = drizzle(sqlite, { schema });
  return { sqlite, db };
}

function getSingleton(): DbSingleton {
  if (!globalForDb.__casahubDb) {
    globalForDb.__casahubDb = initDatabase();
  }
  return globalForDb.__casahubDb;
}

export function getDb(): CasaHubDb {
  return getSingleton().db;
}

export function getSqlite(): Database.Database {
  return getSingleton().sqlite;
}
