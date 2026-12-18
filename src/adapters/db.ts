import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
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

const encodedPassword = encodeURIComponent(env.PGPASSWORD);
const DATABASE_URL = `postgresql://${env.PGUSER}:${encodedPassword}@${env.PGHOST}:5432/${env.PGDATABASE}`;

const db = drizzle({
  client: new Pool({ connectionString: DATABASE_URL, ssl: true }),
  logger: { logQuery: (query, params) => logger.info(`DB Query: ${query},`, { params }) },
});

export const getAllTrackedPokemon = async () => await db.select().from(pokemonSchema);

export const getAllCardAppearances = async () =>
  await db.select({ pokemonId: appearancesSchema.pokemonId, cardId: appearancesSchema.cardId }).from(appearancesSchema);

export const insertCards = async (newCards: DBCard[]) =>
  await db.insert(cardsSchema).values(newCards).onConflictDoNothing({ target: cardsSchema.cardId });

export const insertCardAppearances = async (
  newAppearances: DBCardAppearance[],
) => await db.insert(appearancesSchema).values(newAppearances);

export const logNotificationEmail = async (emailLog: NotificationEmailLog) =>
  await db.insert(notificationEmailLogSchema).values(emailLog);
