import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  filterTCGPCards,
  getAllCards,
  getFullNewCards,
  getNewCardsPerPokemon,
  loadFollowedPokemon,
  loadKnownCardAppearances,
  saveNewCards,
} from "./cards.ts";
import * as tcgApi from "./adapters/api.ts";
import * as db from "./adapters/db.ts";
import { logger } from "./adapters/logging.ts";
import type { Card, CardResumesForPokemon, SingleCardForPokemon, TrackedPokemon } from "./types.ts";

vi.mock("./adapters/api.ts", () => ({
  getCardById: vi.fn(),
  getAllCardsForPokemon: vi.fn(),
  getTcgpSets: vi.fn(),
}));
vi.mock("./adapters/db.ts", () => ({
  getAllTrackedPokemon: vi.fn(),
  getAllCardAppearances: vi.fn(),
  insertCards: vi.fn(),
  insertCardAppearances: vi.fn(),
}));
vi.mock("./adapters/logging.ts", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), flush: vi.fn() },
}));

const makePokemon = (id: number, name: string) =>
  ({ id, name, createdAt: new Date(), updatedAt: new Date() }) as TrackedPokemon;

type CardResume = Awaited<ReturnType<typeof tcgApi.getAllCardsForPokemon>>[number];
const makeCardResume = (id: string, name = `Card ${id}`) => ({ id, localId: id, name }) as CardResume;

const makeCard = (id: string, setId = "sv1") =>
  ({ id, localId: id, name: `Card ${id}`, set: { id: setId, name: "Some Set" } }) as Card;

const pikachu = makePokemon(1, "Pikachu");
const eevee = makePokemon(2, "Eevee");
const mew = makePokemon(3, "Mew");

beforeEach(() => {
  vi.resetAllMocks();
});

describe("loadFollowedPokemon", () => {
  it("returns the tracked pokemon", async () => {
    vi.mocked(db.getAllTrackedPokemon).mockResolvedValue([pikachu, eevee]);

    const result = await loadFollowedPokemon();

    expect(result).toEqual([pikachu, eevee]);
    expect(logger.warn).not.toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("warns when no pokemon are tracked", async () => {
    vi.mocked(db.getAllTrackedPokemon).mockResolvedValue([]);

    const result = await loadFollowedPokemon();

    expect(result).toEqual([]);
    expect(logger.warn).toHaveBeenCalledWith("No Pokemon tracked");
  });

  it("logs the error and returns an empty list when the db call fails", async () => {
    const dbError = new Error("connection refused");
    vi.mocked(db.getAllTrackedPokemon).mockRejectedValue(dbError);

    const result = await loadFollowedPokemon();

    expect(result).toEqual([]);
    expect(logger.error).toHaveBeenCalledWith(dbError);
  });
});

describe("getAllCards", () => {
  it("returns the card resumes per pokemon", async () => {
    vi.mocked(tcgApi.getAllCardsForPokemon)
      .mockResolvedValueOnce([makeCardResume("sv1-1", "Pikachu")])
      .mockResolvedValueOnce([makeCardResume("sv1-2", "Eevee"), makeCardResume("sv1-3", "Eevee")]);

    const result = await getAllCards([pikachu, eevee]);

    expect(tcgApi.getAllCardsForPokemon).toHaveBeenCalledWith("Pikachu");
    expect(tcgApi.getAllCardsForPokemon).toHaveBeenCalledWith("Eevee");
    expect(result).toEqual([
      { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1", "Pikachu")] },
      { pokemon: eevee, cardResumes: [makeCardResume("sv1-2", "Eevee"), makeCardResume("sv1-3", "Eevee")] },
    ]);
  });

  it("logs and skips pokemon whose fetch failed", async () => {
    const apiError = new Error("API is down");
    vi.mocked(tcgApi.getAllCardsForPokemon)
      .mockRejectedValueOnce(apiError)
      .mockResolvedValueOnce([makeCardResume("sv1-2", "Eevee")]);

    const result = await getAllCards([pikachu, eevee]);

    expect(logger.error).toHaveBeenCalledWith(apiError);
    expect(result).toEqual([{ pokemon: eevee, cardResumes: [makeCardResume("sv1-2", "Eevee")] }]);
  });

  it("warns and skips pokemon without any cards", async () => {
    vi.mocked(tcgApi.getAllCardsForPokemon)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([makeCardResume("sv1-2", "Eevee")]);

    const result = await getAllCards([pikachu, eevee]);

    expect(logger.warn).toHaveBeenCalledWith("No Cards found for Pikachu");
    expect(result).toEqual([{ pokemon: eevee, cardResumes: [makeCardResume("sv1-2", "Eevee")] }]);
  });

  it("skips cards of other pokemon whose name contains the tracked name", async () => {
    vi.mocked(tcgApi.getAllCardsForPokemon).mockResolvedValue([
      makeCardResume("sv1-1", "Mew"),
      makeCardResume("sv1-2", "Mew ex"),
      makeCardResume("sv1-3", "Mewtwo"),
      makeCardResume("sv1-4", "Mew & Mewtwo-GX"),
      makeCardResume("sv1-5", "Ancient Mew"),
      makeCardResume("sv1-6", "Mewtwo & Mew-GX"),
      makeCardResume("sv1-7", "Lamew"),
    ]);

    const result = await getAllCards([mew]);

    expect(result).toEqual([
      {
        pokemon: mew,
        cardResumes: [
          makeCardResume("sv1-1", "Mew"),
          makeCardResume("sv1-2", "Mew ex"),
          makeCardResume("sv1-4", "Mew & Mewtwo-GX"),
          makeCardResume("sv1-5", "Ancient Mew"),
          makeCardResume("sv1-6", "Mewtwo & Mew-GX"),
        ],
      },
    ]);
  });

  it("matches the tracked name regardless of upper and lower case", async () => {
    const lowercaseMew = makePokemon(3, "mew");
    vi.mocked(tcgApi.getAllCardsForPokemon).mockResolvedValue([makeCardResume("sv1-1", "Mew ex")]);

    const result = await getAllCards([lowercaseMew]);

    expect(result).toEqual([{ pokemon: lowercaseMew, cardResumes: [makeCardResume("sv1-1", "Mew ex")] }]);
  });

  it("returns an empty list when no pokemon are given", async () => {
    const result = await getAllCards([]);

    expect(result).toEqual([]);
    expect(tcgApi.getAllCardsForPokemon).not.toHaveBeenCalled();
  });
});

describe("loadKnownCardAppearances", () => {
  it("returns the known pokemon and card pairs", async () => {
    vi.mocked(db.getAllCardAppearances).mockResolvedValue([
      { pokemonId: 1, cardId: "sv1-1" },
      { pokemonId: 2, cardId: "sv1-1" },
    ]);

    const result = await loadKnownCardAppearances();

    expect(result).toEqual([{ pokemonId: 1, cardId: "sv1-1" }, { pokemonId: 2, cardId: "sv1-1" }]);
  });

  it("logs the error and returns undefined when the db call fails", async () => {
    const dbError = new Error("connection refused");
    vi.mocked(db.getAllCardAppearances).mockRejectedValue(dbError);

    const result = await loadKnownCardAppearances();

    expect(result).toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith("Known Cards could not be loaded:", dbError);
  });
});

describe("getNewCardsPerPokemon", () => {
  it("returns only cards the pokemon has not been seen on", () => {
    const allCards: CardResumesForPokemon[] = [
      { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1"), makeCardResume("sv1-2")] },
    ];

    const result = getNewCardsPerPokemon([{ pokemonId: pikachu.id, cardId: "sv1-1" }], allCards);

    expect(result).toEqual([{ pokemon: pikachu, cardResumes: [makeCardResume("sv1-2")] }]);
  });

  it("omits pokemon entirely when all their cards are known", () => {
    const allCards: CardResumesForPokemon[] = [
      { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1")] },
      { pokemon: eevee, cardResumes: [makeCardResume("sv2-1")] },
    ];

    const result = getNewCardsPerPokemon([{ pokemonId: pikachu.id, cardId: "sv1-1" }], allCards);

    expect(result).toEqual([{ pokemon: eevee, cardResumes: [makeCardResume("sv2-1")] }]);
  });

  it("keeps a card as new for a pokemon when only another pokemon was seen on it", () => {
    const allCards: CardResumesForPokemon[] = [
      { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1")] },
      { pokemon: eevee, cardResumes: [makeCardResume("sv1-1")] },
    ];

    const result = getNewCardsPerPokemon([{ pokemonId: pikachu.id, cardId: "sv1-1" }], allCards);

    expect(result).toEqual([{ pokemon: eevee, cardResumes: [makeCardResume("sv1-1")] }]);
  });

  it("returns all cards when nothing is known", () => {
    const allCards: CardResumesForPokemon[] = [
      { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1")] },
    ];

    const result = getNewCardsPerPokemon([], allCards);

    expect(result).toEqual(allCards);
  });

  it("returns empty when allCards is empty", () => {
    expect(getNewCardsPerPokemon([{ pokemonId: pikachu.id, cardId: "sv1-1" }], [])).toEqual([]);
  });
});

describe("getFullNewCards", () => {
  it("fetches the full card for every resume of every pokemon", async () => {
    vi.mocked(tcgApi.getCardById).mockImplementation((cardId) => Promise.resolve(makeCard(cardId) as never));

    const result = await getFullNewCards([
      { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1"), makeCardResume("sv1-2")] },
      { pokemon: eevee, cardResumes: [makeCardResume("sv2-1")] },
    ]);

    expect(result).toEqual([
      { pokemon: pikachu, cardId: "sv1-1", card: makeCard("sv1-1") },
      { pokemon: pikachu, cardId: "sv1-2", card: makeCard("sv1-2") },
      { pokemon: eevee, cardId: "sv2-1", card: makeCard("sv2-1") },
    ]);
  });

  it("logs and skips cards whose fetch failed", async () => {
    const apiError = new Error("API is down");
    vi.mocked(tcgApi.getCardById)
      .mockRejectedValueOnce(apiError)
      .mockResolvedValueOnce(makeCard("sv1-2") as never);

    const result = await getFullNewCards([
      { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1"), makeCardResume("sv1-2")] },
    ]);

    expect(logger.error).toHaveBeenCalledWith(apiError);
    expect(result).toEqual([{ pokemon: pikachu, cardId: "sv1-2", card: makeCard("sv1-2") }]);
  });

  it("logs and skips cards that were not found", async () => {
    vi.mocked(tcgApi.getCardById).mockResolvedValue(null);

    const result = await getFullNewCards([
      { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1")] },
    ]);

    expect(logger.error).toHaveBeenCalledWith("Card sv1-1 (Pikachu) not found");
    expect(result).toEqual([]);
  });

  it("logs and skips cards whose id does not match the requested one", async () => {
    vi.mocked(tcgApi.getCardById).mockResolvedValue(makeCard("sv9-9") as never);

    const result = await getFullNewCards([
      { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1")] },
    ]);

    expect(logger.error).toHaveBeenCalledWith("Card sv1-1 does not match with found id sv9-9");
    expect(result).toEqual([]);
  });

  it("returns an empty list when no cards are given", async () => {
    const result = await getFullNewCards([]);

    expect(result).toEqual([]);
    expect(tcgApi.getCardById).not.toHaveBeenCalled();
  });
});

describe("filterTCGPCards", () => {
  it("removes cards from TCGP sets and keeps the rest", async () => {
    vi.mocked(tcgApi.getTcgpSets).mockResolvedValue(["tcgp1", "tcgp2"]);
    const keeper = { pokemon: pikachu, cardId: "sv1-1", card: makeCard("sv1-1", "sv1") };
    const tcgpCard = { pokemon: pikachu, cardId: "tcgp1-1", card: makeCard("tcgp1-1", "tcgp1") };

    const result = await filterTCGPCards([keeper, tcgpCard]);

    expect(result).toEqual([keeper]);
  });

  it("keeps everything when there are no TCGP sets", async () => {
    vi.mocked(tcgApi.getTcgpSets).mockResolvedValue([]);
    const cards = [{ pokemon: pikachu, cardId: "sv1-1", card: makeCard("sv1-1") }];

    const result = await filterTCGPCards(cards);

    expect(result).toEqual(cards);
  });
});

describe("saveNewCards", () => {
  const newCard: SingleCardForPokemon = {
    pokemon: pikachu,
    cardId: "sv1-1",
    card: { ...makeCard("sv1-1"), sdk: { some: "sdk internals" } } as Card,
  };

  it("inserts the cards without the sdk property and returns true", async () => {
    const result = await saveNewCards([newCard]);

    expect(result).toBe(true);
    expect(db.insertCards).toHaveBeenCalledWith({ cardId: "sv1-1", cardInfo: makeCard("sv1-1") });
  });

  it("inserts which pokemon each new card was seen on", async () => {
    const sameCardForEevee: SingleCardForPokemon = { pokemon: eevee, cardId: "sv1-1", card: makeCard("sv1-1") };

    await saveNewCards([newCard, sameCardForEevee]);

    expect(db.insertCardAppearances).toHaveBeenCalledWith(
      { pokemonId: 1, cardId: "sv1-1" },
      { pokemonId: 2, cardId: "sv1-1" },
    );
  });

  it("logs the error and returns false when the appearances insert fails", async () => {
    const insertError = new Error("insert failed");
    vi.mocked(db.insertCardAppearances).mockRejectedValue(insertError);

    const result = await saveNewCards([newCard]);

    expect(result).toBe(false);
    expect(logger.error).toHaveBeenCalledWith("Cards could not (all) be saved:", insertError);
  });

  it("logs the error and returns false when the insert fails", async () => {
    const insertError = new Error("insert failed");
    vi.mocked(db.insertCards).mockRejectedValue(insertError);

    const result = await saveNewCards([newCard]);

    expect(result).toBe(false);
    expect(logger.error).toHaveBeenCalledWith("Cards could not (all) be saved:", insertError);
  });
});
