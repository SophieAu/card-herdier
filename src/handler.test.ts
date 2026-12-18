import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkForNewPokemonCardReleases } from "./handler.ts";
import * as cards from "./cards.ts";
import { sendNotificationEmail } from "./email.ts";
import { logger } from "./adapters/logging.ts";
import type { CardResumesForPokemon, SingleCardForPokemon, TrackedPokemon } from "./types.ts";

vi.mock("./adapters/logging.ts", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), flush: vi.fn() },
}));
vi.mock("./email.ts", () => ({ sendNotificationEmail: vi.fn() }));
vi.mock("./cards.ts", () => ({
  loadFollowedPokemon: vi.fn(),
  getAllCards: vi.fn(),
  loadKnownCardAppearances: vi.fn(),
  getNewCardsPerPokemon: vi.fn(),
  getFullNewCards: vi.fn(),
  filterTCGPCards: vi.fn(),
  saveNewCards: vi.fn(),
}));

const pikachu = { id: 1, name: "Pikachu", createdAt: new Date(), updatedAt: new Date() } as TrackedPokemon;

const cardResume = { id: "sv1-1", localId: "1", name: "Pikachu" };
const tcgpCardResume = { id: "A1-1", localId: "1", name: "Pikachu" };
const knownCardResume = { id: "sv1-2", localId: "2", name: "Pikachu" };
const fetchedCards = [
  { pokemon: pikachu, cardResumes: [cardResume, tcgpCardResume, knownCardResume] },
] as CardResumesForPokemon[];
const newCards = [{ pokemon: pikachu, cardResumes: [cardResume, tcgpCardResume] }] as CardResumesForPokemon[];
const extendedCards = [
  { pokemon: pikachu, cardId: "sv1-1", card: { id: "sv1-1" } },
  { pokemon: pikachu, cardId: "A1-1", card: { id: "A1-1" } },
] as SingleCardForPokemon[];
const nonTCGPCards = [{ pokemon: pikachu, cardId: "sv1-1", card: { id: "sv1-1" } }] as SingleCardForPokemon[];
const knownAppearances = [{ pokemonId: 2, cardId: "sv1-1" }];

const mockHappyPath = () => {
  vi.mocked(cards.loadFollowedPokemon).mockResolvedValue([pikachu]);
  vi.mocked(cards.getAllCards).mockResolvedValue(fetchedCards);
  vi.mocked(cards.loadKnownCardAppearances).mockResolvedValue(knownAppearances);
  vi.mocked(cards.getNewCardsPerPokemon).mockReturnValue(newCards);
  vi.mocked(cards.getFullNewCards).mockResolvedValue(extendedCards);
  vi.mocked(cards.filterTCGPCards).mockResolvedValue(nonTCGPCards);
  vi.mocked(cards.saveNewCards).mockResolvedValue(true);
};

beforeEach(() => {
  vi.resetAllMocks();
  mockHappyPath();
});

describe("checkForNewPokemonCardReleases", () => {
  it("stops when no pokemon are followed", async () => {
    vi.mocked(cards.loadFollowedPokemon).mockResolvedValue([]);

    await checkForNewPokemonCardReleases();

    expect(cards.getAllCards).not.toHaveBeenCalled();
    expect(sendNotificationEmail).not.toHaveBeenCalled();
  });

  it("stops when no cards are fetched from the API", async () => {
    vi.mocked(cards.getAllCards).mockResolvedValue([]);

    await checkForNewPokemonCardReleases();

    expect(cards.getAllCards).toHaveBeenCalledWith([pikachu]);
    expect(cards.loadKnownCardAppearances).not.toHaveBeenCalled();
    expect(sendNotificationEmail).not.toHaveBeenCalled();
  });

  it("stops when known card appearances could not be loaded", async () => {
    vi.mocked(cards.loadKnownCardAppearances).mockResolvedValue(undefined);

    await checkForNewPokemonCardReleases();

    expect(cards.getNewCardsPerPokemon).not.toHaveBeenCalled();
    expect(sendNotificationEmail).not.toHaveBeenCalled();
  });

  it("continues when known card appearances are loaded but empty", async () => {
    vi.mocked(cards.loadKnownCardAppearances).mockResolvedValue([]);

    await checkForNewPokemonCardReleases();

    expect(cards.getNewCardsPerPokemon).toHaveBeenCalledWith([], fetchedCards);
    expect(sendNotificationEmail).toHaveBeenCalled();
  });

  it("stops without saving or emailing when there are no new cards", async () => {
    vi.mocked(cards.filterTCGPCards).mockResolvedValue([]);

    await checkForNewPokemonCardReleases();

    expect(logger.info).toHaveBeenCalledWith("There are no new cards");
    expect(logger.info).toHaveBeenCalledWith("Finished updating card list");
    expect(cards.saveNewCards).not.toHaveBeenCalled();
    expect(sendNotificationEmail).not.toHaveBeenCalled();
  });

  it("passes the data through each step on the happy path", async () => {
    await checkForNewPokemonCardReleases();

    expect(cards.getAllCards).toHaveBeenCalledWith([pikachu]);
    expect(cards.getNewCardsPerPokemon).toHaveBeenCalledWith(knownAppearances, fetchedCards);
    expect(cards.getFullNewCards).toHaveBeenCalledWith(newCards);
    expect(cards.filterTCGPCards).toHaveBeenCalledWith(extendedCards);
    expect(cards.saveNewCards).toHaveBeenCalledWith(nonTCGPCards);
    expect(sendNotificationEmail).toHaveBeenCalledWith(nonTCGPCards, { showSaveWarning: false });
    expect(logger.info).toHaveBeenCalledWith("Finished updating card list");
  });

  it("logs how many pokemon/card pairs are known and new", async () => {
    await checkForNewPokemonCardReleases();

    expect(logger.info).toHaveBeenCalledWith("1 Pokémon/card pairs already seen, 1 new pairs to be added");
  });

  it("sends the email with a save warning when saving fails", async () => {
    vi.mocked(cards.saveNewCards).mockResolvedValue(false);

    await checkForNewPokemonCardReleases();

    expect(sendNotificationEmail).toHaveBeenCalledWith(nonTCGPCards, { showSaveWarning: true });
  });
});
