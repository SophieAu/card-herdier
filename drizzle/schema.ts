import { sql } from "drizzle-orm";
import { boolean, foreignKey, integer, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

// NOTE: After regenerating the db schema, replace `mode: 'string'` with `mode: 'date'` for any timestamp columns
// This lets us use Date objects instead of ISO strings for timestamps

export const trackedPokemon = pgTable("tracked_pokemon", {
  id: integer().primaryKey().generatedAlwaysAsIdentity({
    name: "tracked_pokemon_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 2147483647,
    cache: 1,
  }),
  name: text().notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).defaultNow().notNull(),
}, (table) => [
  unique("tracked_pokemon_name_key").on(table.name),
]);

export const pokemonCards = pgTable("pokemon_cards", {
  id: integer().primaryKey().generatedAlwaysAsIdentity({
    name: "pokemon_cards_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 2147483647,
    cache: 1,
  }),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  cardId: text("card_id").notNull(),
  cardInfo: jsonb("card_info").notNull(),
}, (table) => [
  unique("pokemon_cards_card_id_key").on(table.cardId),
]);

export const pokemonCardAppearances = pgTable("pokemon_card_appearances", {
  id: integer().primaryKey().generatedAlwaysAsIdentity({
    name: "pokemon_card_appearances_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 2147483647,
    cache: 1,
  }),
  pokemonId: integer("pokemon_id").notNull(),
  cardId: text("card_id").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
}, (table) => [
  foreignKey({
    columns: [table.pokemonId],
    foreignColumns: [trackedPokemon.id],
    name: "pokemon_card_appearances_pokemon_id_fkey",
  }).onUpdate("cascade").onDelete("cascade"),
  foreignKey({
    columns: [table.cardId],
    foreignColumns: [pokemonCards.cardId],
    name: "pokemon_card_appearances_card_id_fkey",
  }).onUpdate("cascade").onDelete("cascade"),
  unique("pokemon_card_appearances_pokemon_id_card_id_key").on(table.pokemonId, table.cardId),
]);

export const notificationEmailLog = pgTable("notification_email_log", {
  id: integer().primaryKey().generatedAlwaysAsIdentity({
    name: "notification_email_log_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 2147483647,
    cache: 1,
  }),
  attemptedAt: timestamp("attempted_at", { withTimezone: true, mode: "date" }).notNull(),
  emailBody: text("email_body").notNull(),
  success: boolean().notNull(),
});
