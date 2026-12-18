import type * as tcgApi from "@tcgdex/sdk";
import type { DBCard, DBCardAppearance, DBTrackedPokemon } from "./adapters/db.ts";

export type CardResumesForPokemon = { pokemon: DBTrackedPokemon; cardResumes: tcgApi.CardResume[] };
export type SingleCardResumeForPokemon = { pokemon: DBTrackedPokemon; cardResume: tcgApi.CardResume };
export type SingleCardForPokemon = { pokemon: DBTrackedPokemon; cardId: string; card: tcgApi.Card };

export type Card = tcgApi.Card;
export type TrackedPokemon = DBTrackedPokemon;
export type SeenCard = DBCard;
export type CardAppearance = DBCardAppearance;
