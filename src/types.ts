import type * as tcgdex from "@tcgdex/sdk";
import type { DBCard, DBCardAppearance, DBTrackedPokemon } from "./adapters/db.ts";

export type CardResumesForPokemon = { pokemon: TrackedPokemon; cardResumes: tcgdex.CardResume[] };
export type SingleCardForPokemon = { pokemon: TrackedPokemon; cardId: string; card: tcgdex.Card };

export type Card = tcgdex.Card;
export type TrackedPokemon = DBTrackedPokemon;
export type SeenCard = DBCard;
export type CardAppearance = DBCardAppearance;
