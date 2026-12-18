import { Resend } from "resend";
import { env } from "../env.ts";

const resend = new Resend(env.RESEND_API_KEY);

const SENDER = "Card Herdier <newcards@cardherdier.com>";

export const sendEmail = async (subject: string, body: string) => {
  const { data: _data, error } = await resend.emails.send({
    from: SENDER,
    to: [env.EMAIL_RECIPIENT],
    subject: subject,
    html: body,
  });

  if (error) {
    throw new Error(`Resend error ${JSON.stringify(error)}`);
  }
};
