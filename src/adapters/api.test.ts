import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAllCardsForPokemon, getCardById, getTcgpSets } from "./api.ts";
import { logger } from "./logging.ts";

const { cardGet, cardList, serieGet, likeQuery } = vi.hoisted(() => ({
  cardGet: vi.fn(),
  cardList: vi.fn(),
  serieGet: vi.fn(),
  likeQuery: { isMockQuery: true },
}));

vi.mock("@tcgdex/sdk", () => ({
  default: vi.fn(function () {
    return {
      card: { get: cardGet, list: cardList },
      serie: { get: serieGet },
    };
  }),
  Query: { create: () => ({ like: vi.fn(() => likeQuery) }) },
}));
vi.mock("./logging.ts", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), flush: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getCardById", () => {
  it("fetches the card from the sdk", async () => {
    const card = { id: "sv1-1", name: "Pikachu" };
    cardGet.mockResolvedValue(card);

    const result = await getCardById("sv1-1");

    expect(cardGet).toHaveBeenCalledWith("sv1-1");
    expect(result).toBe(card);
  });
});

describe("getAllCardsForPokemon", () => {
  it("lists cards with a name query", async () => {
    const cards = [{ id: "sv1-1" }];
    cardList.mockResolvedValue(cards);

    const result = await getAllCardsForPokemon("Pikachu");

    expect(cardList).toHaveBeenCalledWith(likeQuery);
    expect(result).toBe(cards);
  });
});

describe("getTcgpSets", () => {
  it("returns the set ids of the tcgp series", async () => {
    serieGet.mockResolvedValue({ sets: [{ id: "tcgp1" }, { id: "tcgp2" }] });

    const result = await getTcgpSets();

    expect(serieGet).toHaveBeenCalledWith("tcgp");
    expect(result).toEqual(["tcgp1", "tcgp2"]);
  });

  it("warns and returns an empty list when the series is not found", async () => {
    serieGet.mockResolvedValue(undefined);

    const result = await getTcgpSets();

    expect(logger.warn).toHaveBeenCalledWith("TCGP series not found");
    expect(result).toEqual([]);
  });
});
