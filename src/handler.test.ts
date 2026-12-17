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
  loadKnownCardIds: vi.fn(),
  getNewCardsPerPokemon: vi.fn(),
  getFullNewCards: vi.fn(),
  filterTCGPCards: vi.fn(),
  saveNewCards: vi.fn(),
}));

const pikachu = { id: 1, name: "Pikachu", createdAt: new Date(), updatedAt: new Date() } as TrackedPokemon;

const cardResume = { id: "sv1-1", localId: "1", name: "Pikachu" };
const fetchedCards = [{ pokemon: pikachu, cardResumes: [cardResume] }] as CardResumesForPokemon[];
const newCards = [{ pokemon: pikachu, cardResumes: [cardResume] }] as CardResumesForPokemon[];
const extendedCards = [{ pokemon: pikachu, cardId: "sv1-1", card: { id: "sv1-1" } }] as SingleCardForPokemon[];
const nonTCGPCards = [{ pokemon: pikachu, cardId: "sv1-1", card: { id: "sv1-1" } }] as SingleCardForPokemon[];

const mockHappyPath = () => {
  vi.mocked(cards.loadFollowedPokemon).mockResolvedValue([pikachu]);
  vi.mocked(cards.getAllCards).mockResolvedValue(fetchedCards);
  vi.mocked(cards.loadKnownCardIds).mockResolvedValue(["sv0-1"]);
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
    expect(cards.loadKnownCardIds).not.toHaveBeenCalled();
    expect(sendNotificationEmail).not.toHaveBeenCalled();
  });

  it("stops when known card ids could not be loaded", async () => {
    vi.mocked(cards.loadKnownCardIds).mockResolvedValue(undefined);

    await checkForNewPokemonCardReleases();

    expect(cards.getNewCardsPerPokemon).not.toHaveBeenCalled();
    expect(sendNotificationEmail).not.toHaveBeenCalled();
  });

  it("continues when known card ids are loaded but empty", async () => {
    vi.mocked(cards.loadKnownCardIds).mockResolvedValue([]);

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
    expect(cards.getNewCardsPerPokemon).toHaveBeenCalledWith(["sv0-1"], fetchedCards);
    expect(cards.getFullNewCards).toHaveBeenCalledWith(newCards);
    expect(cards.filterTCGPCards).toHaveBeenCalledWith(extendedCards);
    expect(cards.saveNewCards).toHaveBeenCalledWith(nonTCGPCards);
    expect(sendNotificationEmail).toHaveBeenCalledWith(nonTCGPCards, { showSaveWarning: false });
    expect(logger.info).toHaveBeenCalledWith("Finished updating card list");
  });

  it("logs how many cards are known and new", async () => {
    await checkForNewPokemonCardReleases();

    expect(logger.info).toHaveBeenCalledWith("1 already seen, 1 new cards to be added");
  });

  it("sends the email with a save warning when saving fails", async () => {
    vi.mocked(cards.saveNewCards).mockResolvedValue(false);

    await checkForNewPokemonCardReleases();

    expect(sendNotificationEmail).toHaveBeenCalledWith(nonTCGPCards, { showSaveWarning: true });
  });
});
