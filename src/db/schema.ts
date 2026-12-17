import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updated_at: text("updated_at").notNull(),
});

export const members = sqliteTable("members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  avatar_emoji: text("avatar_emoji").notNull().default("🙂"),
  color: text("color").notNull().default("#3b82f6"),
  is_pet: integer("is_pet").notNull().default(0),
  sort_order: integer("sort_order").notNull().default(0),
  created_at: text("created_at").notNull(),
});

export const shoppingItems = sqliteTable("shopping_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  quantity: text("quantity").notNull().default("1"),
  aisle: text("aisle").notNull().default("otros"),
  is_checked: integer("is_checked").notNull().default(0),
  is_staple: integer("is_staple").notNull().default(0),
  added_by_member_id: integer("added_by_member_id").references(() => members.id, {
    onDelete: "set null",
  }),
  image_url: text("image_url"),
  notes: text("notes"),
  created_at: text("created_at").notNull(),
  updated_at: text("updated_at").notNull(),
});

export const recipes = sqliteTable("recipes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description"),
  image_url: text("image_url"),
  source_url: text("source_url"),
  prep_minutes: integer("prep_minutes").notNull().default(15),
  cook_minutes: integer("cook_minutes").notNull().default(20),
  servings: integer("servings").notNull().default(2),
  meal_type: text("meal_type").notNull().default("ambos"),
  prep_effort: text("prep_effort").notNull().default("poca_prep"),
  mood: text("mood").notNull().default("casero"),
  cuisine: text("cuisine").notNull().default("española"),
  tags_json: text("tags_json").notNull().default("[]"),
  ingredients_json: text("ingredients_json").notNull().default("[]"),
  steps_json: text("steps_json").notNull().default("[]"),
  is_favorite: integer("is_favorite").notNull().default(0),
  created_at: text("created_at").notNull(),
  updated_at: text("updated_at").notNull(),
});

export const mealPlans = sqliteTable("meal_plans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  plan_date: text("plan_date").notNull(),
  meal_slot: text("meal_slot").notNull(),
  recipe_id: integer("recipe_id").references(() => recipes.id, {
    onDelete: "set null",
  }),
  custom_title: text("custom_title"),
  servings: integer("servings").notNull().default(2),
  notes: text("notes"),
  created_at: text("created_at").notNull(),
});

export const pantryItems = sqliteTable("pantry_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  location: text("location").notNull().default("pantry"),
  quantity: real("quantity").notNull().default(1),
  unit: text("unit").notNull().default("ud"),
  expiry_date: text("expiry_date"),
  aisle: text("aisle").notNull().default("despensa"),
  image_url: text("image_url"),
  stock_level: text("stock_level").notNull().default("ok"),
  notes: text("notes"),
  updated_at: text("updated_at").notNull(),
});

export const favoriteProducts = sqliteTable("favorite_products", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  normalized_name: text("normalized_name").notNull(),
  aisle: text("aisle").notNull().default("otros"),
  image_url: text("image_url"),
  source: text("source").notNull().default("manual"),
  purchase_count: integer("purchase_count").notNull().default(1),
  last_purchased_at: text("last_purchased_at").notNull(),
  created_at: text("created_at").notNull(),
});

export const calendarEvents = sqliteTable("calendar_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  start_at: text("start_at").notNull(),
  end_at: text("end_at"),
  all_day: integer("all_day").notNull().default(0),
  member_id: integer("member_id").references(() => members.id, {
    onDelete: "set null",
  }),
  location: text("location"),
  notes: text("notes"),
  google_event_id: text("google_event_id"),
  created_at: text("created_at").notNull(),
});

export const icalFeeds = sqliteTable("ical_feeds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  url: text("url").notNull(),
  color: text("color").notNull().default("#10b981"),
  member_id: integer("member_id").references(() => members.id, {
    onDelete: "set null",
  }),
  is_enabled: integer("is_enabled").notNull().default(1),
  last_synced_at: text("last_synced_at"),
  last_error: text("last_error"),
});

export const hiddenIcalEvents = sqliteTable("hidden_ical_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  feed_id: integer("feed_id")
    .notNull()
    .references(() => icalFeeds.id, { onDelete: "cascade" }),
  uid: text("uid").notNull(),
  hidden_at: text("hidden_at").notNull(),
});

export const chores = sqliteTable("chores", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  category: text("category").notNull().default("daily"),
  assigned_member_id: integer("assigned_member_id").references(() => members.id, {
    onDelete: "set null",
  }),
  frequency_days: integer("frequency_days"),
  icon: text("icon").notNull().default("CheckCircle2"),
  last_completed_at: text("last_completed_at"),
  last_completed_by_member_id: integer("last_completed_by_member_id").references(
    () => members.id,
    { onDelete: "set null" }
  ),
  streak_count: integer("streak_count").notNull().default(0),
  is_active: integer("is_active").notNull().default(1),
  sort_order: integer("sort_order").notNull().default(0),
});

export const choreLogs = sqliteTable("chore_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  chore_id: integer("chore_id")
    .notNull()
    .references(() => chores.id, { onDelete: "cascade" }),
  completed_by_member_id: integer("completed_by_member_id").references(
    () => members.id,
    { onDelete: "set null" }
  ),
  completed_at: text("completed_at").notNull(),
});

export const notes = sqliteTable("notes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  content: text("content").notNull().default(""),
  color: text("color").notNull().default("amber"),
  is_pinned: integer("is_pinned").notNull().default(0),
  drawing_data: text("drawing_data"),
  author_member_id: integer("author_member_id").references(() => members.id, {
    onDelete: "set null",
  }),
  updated_at: text("updated_at").notNull(),
});

export type Setting = typeof settings.$inferSelect;
export type NewSetting = typeof settings.$inferInsert;

export type Member = typeof members.$inferSelect;
export type NewMember = typeof members.$inferInsert;

export type ShoppingItem = typeof shoppingItems.$inferSelect;
export type NewShoppingItem = typeof shoppingItems.$inferInsert;

export type Recipe = typeof recipes.$inferSelect;
export type NewRecipe = typeof recipes.$inferInsert;

export type MealPlan = typeof mealPlans.$inferSelect;
export type NewMealPlan = typeof mealPlans.$inferInsert;

export type PantryItem = typeof pantryItems.$inferSelect;
export type NewPantryItem = typeof pantryItems.$inferInsert;

export type CalendarEvent = typeof calendarEvents.$inferSelect;
export type NewCalendarEvent = typeof calendarEvents.$inferInsert;

export type IcalFeed = typeof icalFeeds.$inferSelect;
export type NewIcalFeed = typeof icalFeeds.$inferInsert;

export type Chore = typeof chores.$inferSelect;
export type NewChore = typeof chores.$inferInsert;

export type ChoreLog = typeof choreLogs.$inferSelect;
export type NewChoreLog = typeof choreLogs.$inferInsert;

export type Note = typeof notes.$inferSelect;
export type NewNote = typeof notes.$inferInsert;

export type FavoriteProduct = typeof favoriteProducts.$inferSelect;
export type NewFavoriteProduct = typeof favoriteProducts.$inferInsert;
