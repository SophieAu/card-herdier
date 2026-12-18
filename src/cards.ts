import * as tcgApi from "./adapters/api.ts";
import * as db from "./adapters/db.ts";
import { logger } from "./adapters/logging.ts";
import type {
  Card,
  CardResumesForPokemon,
  SeenCard,
  SingleCardForPokemon,
  SingleCardResumeForPokemon,
  TrackedPokemon,
} from "./types.ts";

export const loadFollowedPokemon = async () => {
  try {
    const pokemon = await db.getAllTrackedPokemon();
    if (!pokemon.length) {
      logger.warn("No Pokemon tracked");
    }

    return pokemon;
  } catch (e: unknown) {
    logger.error(e);
    return [];
  }
};

export const getAllCards = async (pokemon: TrackedPokemon[]) => {
  const fetchResults = await Promise.allSettled(
    pokemon.map(getAllCardsForPokemon),
  );

  const cardsByPokemon = fetchResults.reduce((acc, fetchResult) => {
    if (fetchResult.status !== "fulfilled") {
      logger.error(fetchResult.reason);
      return acc;
    }

    const { pokemon, cardResumes } = fetchResult.value;
    if (!cardResumes.length) {
      logger.warn(`No Cards found for ${pokemon.name}`);
      return acc;
    }

    acc.push(fetchResult.value);
    return acc;
  }, [] as CardResumesForPokemon[]);

  return cardsByPokemon;
};

const getCard = async (pokemon: TrackedPokemon, cardId: string) => {
  return { pokemon, cardId, card: await tcgApi.getCardById(cardId) } as SingleCardForPokemon;
};

const isPokemonInCardName = (pokemonName: string, cardName: string) => {
  return new RegExp(`(?<![\\p{L}\\p{N}])${RegExp.escape(pokemonName)}(?![\\p{L}\\p{N}])`, "iu").test(cardName);
};

const getAllCardsForPokemon = async (pokemon: TrackedPokemon) => {
  const cardResumes = await tcgApi.getAllCardsForPokemon(pokemon.name);
  // we don't want to match Mewtwo while looking for Mew cards
  const cardResumesWithoutAccidentalHits = cardResumes.filter(({ name }) => isPokemonInCardName(pokemon.name, name));

  return { pokemon, cardResumes: cardResumesWithoutAccidentalHits } as CardResumesForPokemon;
};

export const loadKnownCardAppearances = async () => {
  try {
    return await db.getAllCardAppearances();
  } catch (e: unknown) {
    logger.error("Known Cards could not be loaded:", e);
    return;
  }
};

export const getNewCardsPerPokemon = (
  knownAppearances: CardAppearance[],
  allCardsByPokemon: CardResumesForPokemon[],
) => {
  return allCardsByPokemon.reduce((acc, { pokemon, cardResumes }) => {
    const newCards = cardResumes.filter((card) =>
      !knownAppearances.some(({ pokemonId, cardId }) => pokemonId === pokemon.id && cardId === card.id)
    );
    if (!newCards.length) return acc;

    acc.push({ pokemon, cardResumes: newCards });
    return acc;
  }, [] as CardResumesForPokemon[]);
};

export const getFullNewCards = async (cards: CardResumesForPokemon[]) => {
  const flatNewCards = cards.flatMap(({ pokemon, cardResumes }) =>
    cardResumes.map((cardResume) => ({ pokemon, cardResume }) as SingleCardResumeForPokemon)
  );

  const fetchResults = await Promise.allSettled(
    flatNewCards.map((card) => getCard(card.pokemon, card.cardResume.id)),
  );

  const newCards = fetchResults.reduce((acc, fetchResult) => {
    if (fetchResult.status !== "fulfilled") {
      logger.error(fetchResult.reason);
      return acc;
    }

    const { pokemon, cardId, card } = fetchResult.value;
    if (!card) {
      logger.error(`Card ${cardId} (${pokemon.name}) not found`);
      return acc;
    }

    if (card.id !== cardId) {
      logger.error(`Card ${cardId} does not match with found id ${card.id}`);
      return acc;
    }
    acc.push(fetchResult.value);
    return acc;
  }, [] as SingleCardForPokemon[]);

  return newCards;
};

export const filterTCGPCards = async (allNewCards: SingleCardForPokemon[]) => {
  const tcgpSets = await tcgApi.getTcgpSets();

  return allNewCards.filter((cardResume) => !tcgpSets.includes(cardResume.card.set.id));
};

export const saveNewCards = async (newCards: SingleCardForPokemon[]) => {
  type ExtendedCard = Card & { sdk: object };

  try {
    const cleanInsert = newCards.map((newCard) => {
      const { sdk: _sdk, ...cardInfo } = newCard.card as ExtendedCard;

      return ({
        cardId: newCard.cardId,
        cardInfo: cardInfo,
      } as SeenCard);
    });
    const newAppearances = newCards.map(({ pokemon, cardId }) => ({ pokemonId: pokemon.id, cardId }));

    await db.insertCards(...cleanInsert);
    await db.insertCardAppearances(...newAppearances);
    return true;
  } catch (e: unknown) {
    logger.error("Cards could not (all) be saved:", e);
    return false;
  }
};
