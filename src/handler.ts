import { logger } from "./adapters/logging.ts";
import { sendNotificationEmail } from "./email.ts";
import {
  filterTCGPCards,
  getAllCards,
  getFullNewCards,
  getNewCardsPerPokemon,
  loadFollowedPokemon,
  loadKnownCardAppearances,
  saveNewCards,
} from "./cards.ts";

export const checkForNewPokemonCardReleases = async () => {
  logger.info("Started updating card list");

  // 1. ping DB and get all "followed pokemon"
  const followedPokemon = await loadFollowedPokemon();
  if (!followedPokemon.length) return;

  // 2. ping Pokemon API and get all responses that include the pokemon name (TODO: you follow Mew? congrats you now also follow Mewtwo)
  const allAvailableCards = await getAllCards(followedPokemon);
  if (!allAvailableCards.length) return;

  // 3. check fetched pokemon/card pairs against the ones already seen in db
  const knownAppearances = await loadKnownCardAppearances();
  if (!knownAppearances) return;
  const newCards = getNewCardsPerPokemon(knownAppearances, allAvailableCards);

  // 4. get extended info on those new cards
  const newExtendedCards = await getFullNewCards(newCards);
  const newExtendedNonTCGPCards = await filterTCGPCards(newExtendedCards);

  // Leave early when there are no new cards
  if (!newExtendedNonTCGPCards.length) {
    logger.info("There are no new cards");
    logger.info("Finished updating card list");
    return;
  }
  logger.info(
    `${knownAppearances.length} Pokémon/card pairs already seen, ${newExtendedNonTCGPCards.length} new pairs to be added`,
  );

  // 5. add new cards to Database
  const didInsertSuccessfully = await saveNewCards(newExtendedNonTCGPCards);

  // 6. send update email
  await sendNotificationEmail(newExtendedNonTCGPCards, {
    showSaveWarning: !didInsertSuccessfully,
  });

  // 7. done
  logger.info("Finished updating card list");
};
