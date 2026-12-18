import { relations } from "drizzle-orm/relations";
import { pokemonCardAppearances, pokemonCards, trackedPokemon } from "./schema.ts";

export const pokemonCardAppearancesRelations = relations(pokemonCardAppearances, ({ one }) => ({
  trackedPokemon: one(trackedPokemon, {
    fields: [pokemonCardAppearances.pokemonId],
    references: [trackedPokemon.id],
  }),
  pokemonCard: one(pokemonCards, {
    fields: [pokemonCardAppearances.cardId],
    references: [pokemonCards.cardId],
  }),
}));

export const trackedPokemonRelations = relations(trackedPokemon, ({ many }) => ({
  pokemonCardAppearances: many(pokemonCardAppearances),
}));

export const pokemonCardsRelations = relations(pokemonCards, ({ many }) => ({
  pokemonCardAppearances: many(pokemonCardAppearances),
}));
