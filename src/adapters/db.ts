import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  pokemonCardsRelations as cardsRelations,
  trackedPokemonRelations as pokemonRelations,
} from "../../drizzle/relations.ts";
import {
  notificationEmailLog as notificationEmailLogSchema,
  pokemonCardAppearances as appearancesSchema,
  pokemonCards as cardsSchema,
  trackedPokemon as pokemonSchema,
} from "../../drizzle/schema.ts";
import { env } from "../env.ts";
import { logger } from "./logging.ts";

export type DBTrackedPokemon = typeof pokemonSchema.$inferSelect;
export type DBCard = Omit<typeof cardsSchema.$inferInsert, "createdAt">;
export type DBCardAppearance = Omit<typeof appearancesSchema.$inferInsert, "createdAt">;
type NotificationEmailLog = typeof notificationEmailLogSchema.$inferInsert;

const cleanPassword = encodeURIComponent(env.PGPASSWORD);
const DATABASE_URL = `postgresql://${env.PGUSER}:${cleanPassword}@${env.PGHOST}:5432/${env.PGDATABASE}`;

// Instantiate Drizzle client with pg driver and schema.
const db = drizzle({
  client: new Pool({ connectionString: DATABASE_URL, ssl: true }),
  schema: { cardsSchema, pokemonSchema, cardsRelations, pokemonRelations },
  logger: { logQuery: (query, params) => logger.info(`DB Query: ${query},`, { params }) },
});

// Get all Pokemon
export const getAllTrackedPokemon = async () => await db.select().from(pokemonSchema);

export const getAllCardAppearances = async () =>
  await db.select({ pokemonId: appearancesSchema.pokemonId, cardId: appearancesSchema.cardId }).from(appearancesSchema);

// Add new Card
export const insertCards = async (
  ...newCards: DBCard[]
) => await db.insert(cardsSchema).values(newCards).onConflictDoNothing({ target: cardsSchema.cardId });

export const insertCardAppearances = async (
  ...newAppearances: DBCardAppearance[]
) => await db.insert(appearancesSchema).values(newAppearances);

// NOTE: After regenerating the db schema, replace `mode: 'string'` with `mode: 'date'` for the `attempted_at` column
// This lets us use Date objects instead of ISO strings for timestamps
export const logNotificationEmail = async ({ attemptedAt, emailBody, success }: NotificationEmailLog) =>
  await db.insert(notificationEmailLogSchema).values({ attemptedAt, emailBody, success });
