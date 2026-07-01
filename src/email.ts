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

  let wasEmailSentSuccessfully = false;
  try {
    await sendEmail(EMAIL_SUBJECT, body);
    wasEmailSentSuccessfully = true;
  } catch (error) {
    logger.error("Failed to send email: ", error);
  }

  try {
    await db.logNotificationEmail({ attemptedAt: new Date(), emailBody: body, success: wasEmailSentSuccessfully });
  } catch (error) {
    if (wasEmailSentSuccessfully) {
      logger.error("Failed to log notification email but email was sent: ", error);
    } else {
      logger.error("Failed to log failed notification email: ", error);
    }
  }
};

export const buildBody = (newCards: SingleCardForPokemon[], showSaveWarning: boolean) => {
  const imageLink = (imgUrl: string) => ` (<a href="${imgUrl}/high.jpg">image</a>)`;

  const newCardString = newCards.reduce((acc, c) => {
    const cardInfo = c.card;

    const imageLine = cardInfo.image ? imageLink(cardInfo.image) : "";
    const line = `<li>${cardInfo.name} - ${cardInfo.set.name} #${cardInfo.localId}${imageLine}</li>`;

    return acc + line;
  }, "");

  return `<p>Heya!</p><p>New Pokémon cards have been released:<ul>${newCardString}</ul></p>` +
    (showSaveWarning ? SAVE_WARNING : "");
};
