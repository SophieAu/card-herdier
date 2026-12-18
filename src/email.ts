import * as db from "./adapters/db.ts";
import { sendEmail } from "./adapters/email.ts";
import { logger } from "./adapters/logging.ts";
import type { SingleCardForPokemon } from "./types.ts";

const EMAIL_SUBJECT = "There are new Pokémon Cards!";

const SAVE_WARNING =
  '<p>Just a heads up that there were some issues updating the database so you might "re-see" some cards tomorrow</p>';

export const sendNotificationEmail = async (
  newCards: SingleCardForPokemon[],
  options: { showSaveWarning: boolean },
) => {
  const body = buildBody(newCards, options.showSaveWarning);
  const wasEmailSent = await trySendingEmail(body);
  await recordEmailAttempt(body, wasEmailSent);
};

const trySendingEmail = async (body: string) => {
  try {
    await sendEmail(EMAIL_SUBJECT, body);
    return true;
  } catch (error) {
    logger.error("Failed to send email:", error);
    return false;
  }
};

const recordEmailAttempt = async (body: string, wasEmailSent: boolean) => {
  try {
    await db.logNotificationEmail({ attemptedAt: new Date(), emailBody: body, success: wasEmailSent });
  } catch (error) {
    if (wasEmailSent) {
      logger.error("Failed to log notification email but email was sent:", error);
    } else {
      logger.error("Failed to log failed notification email:", error);
    }
  }
};

const buildBody = (newCards: SingleCardForPokemon[], showSaveWarning: boolean) => {
  const buildImageLink = (imgUrl: string) => ` (<a href="${imgUrl}/high.jpg">image</a>)`;

  const newCardString = newCards.reduce((acc, { card }) => {
    const imageLink = card.image ? buildImageLink(card.image) : "";
    const line = `<li>${card.name} - ${card.set.name} #${card.localId}${imageLink}</li>`;

    return acc + line;
  }, "");

  return `<p>Heya!</p><p>New Pokémon cards have been released:</p><ul>${newCardString}</ul>` +
    (showSaveWarning ? SAVE_WARNING : "");
};
