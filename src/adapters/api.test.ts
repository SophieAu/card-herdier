import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAllCardsForPokemon, getTcgpSets } from "./api.ts";

const { cardList, serieGet, like, likeQuery } = vi.hoisted(() => ({
  cardList: vi.fn(),
  serieGet: vi.fn(),
  like: vi.fn(),
  likeQuery: { isMockQuery: true },
}));

vi.mock("@tcgdex/sdk", () => ({
  default: vi.fn(function () {
    return {
      card: { list: cardList },
      serie: { get: serieGet },
    };
  }),
  Query: { create: () => ({ like }) },
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getAllCardsForPokemon", () => {
  it("lists cards with a name query", async () => {
    const cards = [{ id: "sv1-1" }];
    like.mockReturnValue(likeQuery);
    cardList.mockResolvedValue(cards);

    const result = await getAllCardsForPokemon("Pikachu");

    expect(like).toHaveBeenCalledWith("name", "Pikachu");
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

  it("throws when the series is not found", async () => {
    serieGet.mockResolvedValue(undefined);

    await expect(getTcgpSets()).rejects.toThrow("TCGP series not found");
  });
});
