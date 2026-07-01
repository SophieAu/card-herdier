import * as tcgApi from "./adapters/api.ts";
import * as db from "./adapters/db.ts";
import { logger } from "./adapters/logging.ts";
import type {
  Card,
  CardResumeTuple,
  SeenCard,
  SingleCardResumeTuple,
  SingleCardThrouple,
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
    logger.error((e as Error).message);
    return [];
  }
};

export const getAllCards = async (pokemon: TrackedPokemon[]) => {
  try {
    const fetchResults = await Promise.allSettled(
      pokemon.map(getAllCardsForPokemon),
    );

    const cardsByPokemon = fetchResults.reduce((acc, fetchResult) => {
      if (fetchResult.status !== "fulfilled") {
        logger.error(fetchResult.reason);
        return acc;
      }

      const [pokemon, cardsForPokemon] = fetchResult.value;
      if (!cardsForPokemon.length) {
        logger.warn(`No Cards found for ${pokemon.name}`);
        return acc;
      }

      acc.push(fetchResult.value);
      return acc;
    }, [] as CardResumeTuple[]);

    return cardsByPokemon;
  } catch (e: unknown) {
    logger.error((e as Error).message);
    return [];
  }
};

const getCard = async (pokemon: TrackedPokemon, cardId: string) => {
  return [pokemon, cardId, await tcgApi.getCardById(cardId)] as SingleCardThrouple;
};

const getAllCardsForPokemon = async (pokemon: TrackedPokemon) => {
  return [pokemon, await tcgApi.getAllCardsForPokemon(pokemon.name)] as CardResumeTuple;
};

export const loadKnownCardIds = async () => {
  try {
    const knownCards = await db.getAllCards();

    return knownCards.map(({ cardId }) => cardId);
  } catch (e: unknown) {
    logger.error(`Known Cards could not be loaded: ${(e as Error).message}`);
    return;
  }
};

export const getNewCardsPerPokemon = (
  knownCards: string[],
  allCardsByPokemon: CardResumeTuple[],
) =>
  allCardsByPokemon.reduce((acc, [pokemon, cards]) => {
    const knownCardSet = new Set(knownCards);
    const newCards = cards.filter((card) => !knownCardSet.has(card.id));

    if (!newCards.length) return acc;

    acc.push([pokemon, newCards]);
    return acc;
  }, [] as CardResumeTuple[]);

export const getFullNewCards = async (cards: CardResumeTuple[]) => {
  const flatNewCards = cards.flatMap(([pokemon, cards]) =>
    cards.map((card) => [pokemon, card] as SingleCardResumeTuple)
  );

  try {
    const fetchResults = await Promise.allSettled(
      flatNewCards.map((card) => getCard(card[0], card[1].id)),
    );

    const newCards = fetchResults.reduce((acc, fetchResult) => {
      if (fetchResult.status !== "fulfilled") {
        logger.error(fetchResult.reason);
        return acc;
      }

      const [pokemon, cardId, card] = fetchResult.value;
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
    }, [] as SingleCardThrouple[]);

    return newCards;
  } catch (e: unknown) {
    logger.error((e as Error).message);
    return [];
  }
};

export const filterTCGPCards = async (allNewCards: SingleCardThrouple[]) => {
  const tcgpSets = await tcgApi.getTcgpSets();

  return allNewCards.filter((card) => !tcgpSets.includes(card[2].set.id));
};

export const saveNewCards = async (newCards: SingleCardThrouple[]) => {
  type ExtendedCard = Card & { sdk: object };

  try {
    const cleanInsert = newCards.map((newCard) => {
      const { sdk: _sdk, ...cardInfo } = newCard[2] as ExtendedCard;

      return ({
        pokemonId: newCard[0].id,
        cardId: newCard[1],
        cardInfo: cardInfo,
      } as SeenCard);
    });

    await db.insertCards(...cleanInsert);
    return true;
  } catch (e: unknown) {
    logger.error(`Cards could not (all) be saved: ${(e as Error).message}`);
    return false;
  }
};
