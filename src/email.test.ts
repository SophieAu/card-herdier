import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildBody, sendNotificationEmail } from "./email.ts";
import * as db from "./adapters/db.ts";
import { sendEmail } from "./adapters/email.ts";
import { logger } from "./adapters/logging.ts";
import type { Card, SingleCardForPokemon, TrackedPokemon } from "./types.ts";

vi.mock("./adapters/db.ts", () => ({ logNotificationEmail: vi.fn() }));
vi.mock("./adapters/email.ts", () => ({ sendEmail: vi.fn() }));
vi.mock("./adapters/logging.ts", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), flush: vi.fn() },
}));

const makeCard = (
  overrides: Partial<{ id: string; localId: string; name: string; image: string; setName: string }> = {},
): SingleCardForPokemon => {
  const card = {
    id: overrides.id ?? "sv1-1",
    localId: overrides.localId ?? "1",
    name: overrides.name ?? "Pikachu",
    image: overrides.image,
    set: { id: "sv1", name: overrides.setName ?? "Scarlet & Violet" },
  } as Card;

  const pokemon = { id: 1, name: card.name, createdAt: new Date(), updatedAt: new Date() } as TrackedPokemon;

  return { pokemon, cardId: card.id, card };
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("sendNotificationEmail", () => {
  const newCards = [makeCard()];

  it("sends the email and logs the successful attempt to the db", async () => {
    await sendNotificationEmail(newCards, { showSaveWarning: false });

    expect(sendEmail).toHaveBeenCalledWith("There are new Pokémon Cards!", buildBody(newCards, false));
    expect(db.logNotificationEmail).toHaveBeenCalledWith({
      attemptedAt: expect.any(Date),
      emailBody: buildBody(newCards, false),
      success: true,
    });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("includes the save warning in the body when requested", async () => {
    await sendNotificationEmail(newCards, { showSaveWarning: true });

    expect(sendEmail).toHaveBeenCalledWith("There are new Pokémon Cards!", buildBody(newCards, true));
  });

  it("logs the error and records the failed attempt when sending fails", async () => {
    const emailError = new Error("Resend is down");
    vi.mocked(sendEmail).mockRejectedValue(emailError);

    await sendNotificationEmail(newCards, { showSaveWarning: false });

    expect(logger.error).toHaveBeenCalledWith("Failed to send email: ", emailError);
    expect(db.logNotificationEmail).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });

  it("logs when the db logging fails after a sent email", async () => {
    const dbError = new Error("insert failed");
    vi.mocked(db.logNotificationEmail).mockRejectedValue(dbError);

    await sendNotificationEmail(newCards, { showSaveWarning: false });

    expect(logger.error).toHaveBeenCalledWith("Failed to log notification email but email was sent: ", dbError);
  });

  it("logs when the db logging fails after a failed email", async () => {
    const emailError = new Error("Resend is down");
    const dbError = new Error("insert failed");
    vi.mocked(sendEmail).mockRejectedValue(emailError);
    vi.mocked(db.logNotificationEmail).mockRejectedValue(dbError);

    await sendNotificationEmail(newCards, { showSaveWarning: false });

    expect(logger.error).toHaveBeenCalledWith("Failed to send email: ", emailError);
    expect(logger.error).toHaveBeenCalledWith("Failed to log failed notification email: ", dbError);
  });
});

describe("buildBody", () => {
  it("includes card name, set name, and localId", () => {
    const body = buildBody([makeCard({ name: "Pikachu", setName: "Scarlet & Violet", localId: "42" })], false);

    expect(body).toContain("Pikachu");
    expect(body).toContain("Scarlet & Violet");
    expect(body).toContain("#42");
  });

  it("includes an image link when the card has an image", () => {
    const body = buildBody([makeCard({ image: "https://assets.tcgdex.net/en/sv1/1" })], false);

    expect(body).toContain('<a href="https://assets.tcgdex.net/en/sv1/1/high.jpg">image</a>');
  });

  it("omits the image link when the card has no image", () => {
    const body = buildBody([makeCard({ image: undefined })], false);

    expect(body).not.toContain("<a href=");
  });

  it("includes the save warning when showSaveWarning is true", () => {
    const body = buildBody([makeCard()], true);

    expect(body).toContain("issues updating the database");
  });

  it("omits the save warning when showSaveWarning is false", () => {
    const body = buildBody([makeCard()], false);

    expect(body).not.toContain("issues updating the database");
  });

  it("lists all cards", () => {
    const body = buildBody(
      [makeCard({ id: "sv1-1", name: "Pikachu" }), makeCard({ id: "sv1-2", name: "Raichu" })],
      false,
    );

    expect(body).toContain("Pikachu");
    expect(body).toContain("Raichu");
  });

  it("renders an empty list when there are no cards", () => {
    const body = buildBody([], false);

    expect(body).toContain("<ul></ul>");
  });
});
