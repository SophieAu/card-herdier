import * as tcgApi from "./adapters/api.ts";
import * as db from "./adapters/db.ts";
import { logger } from "./adapters/logging.ts";
import type { Card, CardAppearance, CardResumesForPokemon, SingleCardForPokemon, TrackedPokemon } from "./types.ts";

export const loadTrackedPokemon = async () => {
  const pokemon = await db.getAllTrackedPokemon();
  if (!pokemon.length) {
    logger.warn("No Pokemon tracked");
  }

  return pokemon;
};

export const getAllCardResumesPerPokemon = async (pokemon: TrackedPokemon[]) => {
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
  return { pokemon, cardId, card: await tcgApi.getCardById(cardId) };
};

const isPokemonInCardName = (pokemonName: string, cardName: string) => {
  return new RegExp(`(?<![\\p{L}\\p{N}])${RegExp.escape(pokemonName)}(?![\\p{L}\\p{N}])`, "iu").test(cardName);
};

const getAllCardsForPokemon = async (pokemon: TrackedPokemon) => {
  const cardResumes = await tcgApi.getAllCardsForPokemon(pokemon.name);
  // we don't want to match Mewtwo while looking for Mew cards
  const cardResumesWithoutAccidentalHits = cardResumes.filter(({ name }) => isPokemonInCardName(pokemon.name, name));

  return { pokemon, cardResumes: cardResumesWithoutAccidentalHits };
};

export const loadKnownCardAppearances = async () => {
  return await db.getAllCardAppearances();
};

export const getNewCardsPerPokemon = (
  knownAppearances: CardAppearance[],
  allAvailableCardResumesPerPokemon: CardResumesForPokemon[],
) => {
  return allAvailableCardResumesPerPokemon
    .map(({ pokemon, cardResumes }) => ({
      pokemon,
      cardResumes: cardResumes.filter((cardResume) =>
        !knownAppearances.some(({ pokemonId, cardId }) => pokemonId === pokemon.id && cardId === cardResume.id)
      ),
    }))
    .filter(({ cardResumes }) => cardResumes.length > 0);
};

export const getFullNewCards = async (newCardResumesPerPokemon: CardResumesForPokemon[]) => {
  const fetchResults = await Promise.allSettled(
    newCardResumesPerPokemon.flatMap(({ pokemon, cardResumes }) =>
      cardResumes.map((cardResume) => getCard(pokemon, cardResume.id))
    ),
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

    acc.push({ pokemon, cardId, card });
    return acc;
  }, [] as SingleCardForPokemon[]);

  return newCards;
};

export const filterOutTCGPCards = async (allNewCards: SingleCardForPokemon[]) => {
  const tcgpSets = await tcgApi.getTcgpSets();

  return allNewCards.filter((newCard) => !tcgpSets.includes(newCard.card.set.id));
};

export const saveNewCards = async (newCards: SingleCardForPokemon[]) => {
  type ExtendedCard = Card & { sdk: object };

  try {
    const seenCards = newCards.map((newCard) => {
      const { sdk: _sdk, ...cardInfo } = newCard.card as ExtendedCard;

      return {
        cardId: newCard.cardId,
        cardInfo,
      };
    });
    const newAppearances = newCards.map(({ pokemon, cardId }) => ({ pokemonId: pokemon.id, cardId }));

    await db.insertCards(seenCards);
    await db.insertCardAppearances(newAppearances);
    return true;
  } catch (e: unknown) {
    logger.error("Cards could not (all) be saved:", e);
    return false;
  }
};
