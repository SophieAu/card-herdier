import TCGdex, { Query } from "@tcgdex/sdk";
import { logger } from "./logging.ts";

const tcgdex = new TCGdex("en");

export const getCardById = async (cardId: string) =>
  await tcgdex.card.get(cardId);

export const getAllCardsForPokemon = async (pokemonName: string) =>
  await tcgdex.card.list(
    Query.create().like("name", pokemonName),
  );

export const getTcgpSets = async () => {
  const series = await tcgdex.serie.get("tcgp");
  if (!series) {
    logger.warn("TCGP series not found")
    return [];
  }

  return series.sets.map((set) => set.id);
};
