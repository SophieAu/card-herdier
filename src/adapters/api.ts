import TCGdex, { Query } from "@tcgdex/sdk";
import { logger } from "./logging.ts";

const tcgdex = new TCGdex("en");

export const getCardById = (cardId: string) => tcgdex.card.get(cardId);

export const getAllCardsForPokemon = (pokemonName: string) =>
  tcgdex.card.list(
    Query.create().like("name", pokemonName),
  );

export const getTcgpSets = async () => {
  const series = await tcgdex.serie.get("tcgp");
  if (!series) {
    logger.warn("TCGP series not found");
    return [];
  }

  return series.sets.map((set) => set.id);
};
