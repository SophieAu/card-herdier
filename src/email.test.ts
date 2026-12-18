import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendNotificationEmail } from "./email.ts";
import * as db from "./adapters/db.ts";
import { sendEmail } from "./adapters/email.ts";
import { logger } from "./adapters/logging.ts";
import type { Card, SingleCardForPokemon, TrackedPokemon } from "./types.ts";

vi.mock("./adapters/db.ts", () => ({ logNotificationEmail: vi.fn() }));
vi.mock("./adapters/email.ts", () => ({ sendEmail: vi.fn() }));
vi.mock("./adapters/logging.ts", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), flush: vi.fn() },
}));

const makeNewCard = (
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

const sendAndReadEmailBody = async (newCards: SingleCardForPokemon[], showSaveWarning: boolean) => {
  await sendNotificationEmail(newCards, { showSaveWarning });

  return vi.mocked(sendEmail).mock.calls[0][1];
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("sendNotificationEmail", () => {
  const newCards = [makeNewCard()];

  it("sends the email and logs the successful attempt with the same body to the db", async () => {
    const body = await sendAndReadEmailBody(newCards, false);

    expect(sendEmail).toHaveBeenCalledWith("There are new Pokémon Cards!", body);
    expect(db.logNotificationEmail).toHaveBeenCalledWith({
      attemptedAt: expect.any(Date),
      emailBody: body,
      success: true,
    });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("logs the error and records the failed attempt when sending fails", async () => {
    const emailError = new Error("Resend is down");
    vi.mocked(sendEmail).mockRejectedValue(emailError);

    await sendNotificationEmail(newCards, { showSaveWarning: false });

    expect(logger.error).toHaveBeenCalledWith("Failed to send email:", emailError);
    expect(db.logNotificationEmail).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });

  it("logs when the db logging fails after a sent email", async () => {
    const dbError = new Error("insert failed");
    vi.mocked(db.logNotificationEmail).mockRejectedValue(dbError);

    await sendNotificationEmail(newCards, { showSaveWarning: false });

    expect(logger.error).toHaveBeenCalledWith("Failed to log notification email but email was sent:", dbError);
  });

  it("logs when the db logging fails after a failed email", async () => {
    const emailError = new Error("Resend is down");
    const dbError = new Error("insert failed");
    vi.mocked(sendEmail).mockRejectedValue(emailError);
    vi.mocked(db.logNotificationEmail).mockRejectedValue(dbError);

    await sendNotificationEmail(newCards, { showSaveWarning: false });

    expect(logger.error).toHaveBeenCalledWith("Failed to send email:", emailError);
    expect(logger.error).toHaveBeenCalledWith("Failed to log failed notification email:", dbError);
  });
});

describe("email body", () => {
  it("includes card name, set name, and localId", async () => {
    const body = await sendAndReadEmailBody(
      [makeNewCard({ name: "Pikachu", setName: "Scarlet & Violet", localId: "42" })],
      false,
    );

    expect(body).toContain("Pikachu");
    expect(body).toContain("Scarlet & Violet");
    expect(body).toContain("#42");
  });

  it("includes an image link when the card has an image", async () => {
    const body = await sendAndReadEmailBody([makeNewCard({ image: "https://assets.tcgdex.net/en/sv1/1" })], false);

    expect(body).toContain('<a href="https://assets.tcgdex.net/en/sv1/1/high.jpg">image</a>');
  });

  it("omits the image link when the card has no image", async () => {
    const body = await sendAndReadEmailBody([makeNewCard({ image: undefined })], false);

    expect(body).not.toContain("<a href=");
  });

  it("includes the save warning when showSaveWarning is true", async () => {
    const body = await sendAndReadEmailBody([makeNewCard()], true);

    expect(body).toContain("issues updating the database");
  });

  it("omits the save warning when showSaveWarning is false", async () => {
    const body = await sendAndReadEmailBody([makeNewCard()], false);

    expect(body).not.toContain("issues updating the database");
  });

  it("lists all cards", async () => {
    const body = await sendAndReadEmailBody(
      [makeNewCard({ id: "sv1-1", name: "Pikachu" }), makeNewCard({ id: "sv1-2", name: "Raichu" })],
      false,
    );

    expect(body).toContain("Pikachu");
    expect(body).toContain("Raichu");
  });
});
