import { assertEquals } from "@std/assert";
import { getNewCardsPerPokemon } from "./cards.ts";
import type { CardResumesForPokemon } from "./types.ts";

const makePokemon = (id: number, name: string) => ({
  id,
  name,
  createdAt: new Date(),
  updatedAt: new Date(),
});

const makeCardResume = (id: string) => ({ id, localId: id, name: `Card ${id}` });

Deno.test("getNewCardsPerPokemon - returns only cards not in knownCards", () => {
  const pikachu = makePokemon(1, "Pikachu");
  const allPikachuCards: CardResumesForPokemon[] = [
    { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1"), makeCardResume("sv1-2"), makeCardResume("sv1-3")] },
  ];

  const result = getNewCardsPerPokemon([{ pokemonId: 1, cardId: "sv1-1" }], allPikachuCards);

  assertEquals(result.length, 1);
  assertEquals(result[0].cardResumes.map((c) => c.id), ["sv1-2", "sv1-3"]);
});

Deno.test("getNewCardsPerPokemon - omits pokemon entirely when all their cards are known", () => {
  const pikachu = makePokemon(1, "Pikachu");
  const allPikachuCards: CardResumesForPokemon[] = [
    { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1"), makeCardResume("sv1-2")] },
  ];

  const result = getNewCardsPerPokemon(
    [{ pokemonId: 1, cardId: "sv1-1" }, { pokemonId: 1, cardId: "sv1-2" }],
    allPikachuCards,
  );

  assertEquals(result.length, 0);
});

Deno.test("getNewCardsPerPokemon - returns all cards when knownCards is empty", () => {
  const pikachu = makePokemon(1, "Pikachu");
  const eevee = makePokemon(2, "Eevee");
  const allPikachuCards: CardResumesForPokemon[] = [
    { pokemon: pikachu, cardResumes: [makeCardResume("sv1-1")] },
    { pokemon: eevee, cardResumes: [makeCardResume("sv2-1"), makeCardResume("sv2-2")] },
  ];

  const result = getNewCardsPerPokemon([], allPikachuCards);

  assertEquals(result.length, 2);
  assertEquals(result[0].cardResumes.length, 1);
  assertEquals(result[1].cardResumes.length, 2);
});

Deno.test("getNewCardsPerPokemon - returns empty when allCards is empty", () => {
  const result = getNewCardsPerPokemon([{ pokemonId: 1, cardId: "sv1-1" }], []);

  assertEquals(result, []);
});
