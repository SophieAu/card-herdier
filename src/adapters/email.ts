import { Resend } from "resend";
import { env } from "../env.ts";

const resend = new Resend(env.RESEND_API_KEY);

const RECIPIENT = env.EMAIL_RECIPIENT;
const SENDER = "Card Herdier <newcards@cardherdier.com>";

export const sendEmail = async (subject: string, body: string) => {
  if (!RECIPIENT) {
    throw new Error("No email recipient found");
  }

  const { data: _data, error } = await resend.emails.send({
    from: SENDER,
    to: [RECIPIENT],
    subject: subject,
    html: body,
  });

  if (error) {
    throw new Error(`Resend error ${JSON.stringify(error)}`);
  }
};
