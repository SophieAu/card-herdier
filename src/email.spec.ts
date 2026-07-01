import { assertEquals, assertStringIncludes } from "@std/assert";
import { buildBody } from "./email.ts";
import type { SingleCardForPokemon } from "./types.ts";

const makePokemon = (id: number, name: string) => ({
  id,
  name,
  createdAt: new Date(),
  updatedAt: new Date(),
});

const makeCard = (
  overrides: Partial<{ id: string; localId: string; name: string; image: string; setId: string; setName: string }> = {},
) => ({
  id: overrides.id ?? "sv1-1",
  localId: overrides.localId ?? "1",
  name: overrides.name ?? "Pikachu",
  image: overrides.image,
  rarity: "Common",
  category: "Pokemon",
  set: {
    id: overrides.setId ?? "sv1",
    name: overrides.setName ?? "Scarlet & Violet",
    cardCount: { total: 198, official: 198 },
  },
});

const makeTuple = (cardOverrides?: Parameters<typeof makeCard>[0]): SingleCardForPokemon => {
  const card = makeCard(cardOverrides);
  return { pokemon: makePokemon(1, card.name), cardId: card.id, card: card as never };
};

Deno.test("buildBody - includes card name, set name, and localId", () => {
  const body = buildBody([makeTuple({ name: "Pikachu", setName: "Scarlet & Violet", localId: "42" })], false);

  assertStringIncludes(body, "Pikachu");
  assertStringIncludes(body, "Scarlet & Violet");
  assertStringIncludes(body, "#42");
});

Deno.test("buildBody - includes image link when image is present", () => {
  const body = buildBody([makeTuple({ image: "https://assets.tcgdex.net/en/sv1/1" })], false);

  assertStringIncludes(body, "https://assets.tcgdex.net/en/sv1/1/high.jpg");
  assertStringIncludes(body, "<a href=");
});

Deno.test("buildBody - omits image link when image is absent", () => {
  const body = buildBody([makeTuple({ image: undefined })], false);

  assertEquals(body.includes("<a href="), false);
});

Deno.test("buildBody - includes save warning when showSaveWarning is true", () => {
  const body = buildBody([makeTuple()], true);

  assertStringIncludes(body, "issues updating the database");
});

Deno.test("buildBody - omits save warning when showSaveWarning is false", () => {
  const body = buildBody([makeTuple()], false);

  assertEquals(body.includes("issues updating the database"), false);
});

Deno.test("buildBody - lists all cards", () => {
  const tuples = [
    makeTuple({ id: "sv1-1", name: "Pikachu", localId: "1" }),
    makeTuple({ id: "sv1-2", name: "Raichu", localId: "2" }),
  ];
  const body = buildBody(tuples, false);

  assertStringIncludes(body, "Pikachu");
  assertStringIncludes(body, "Raichu");
});
