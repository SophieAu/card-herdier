import { z } from "zod";

const EnvSchema = z.object({
  PGHOST: z.string(),
  PGDATABASE: z.string(),
  PGUSER: z.string(),
  PGPASSWORD: z.string(),
  RESEND_API_KEY: z.string(),
  EMAIL_RECIPIENT: z.email(),
  AXIOM_TOKEN: z.string(),
  IS_PRODUCTION: z.literal("true").optional().transform((value) => value === "true"),
});

export const env = EnvSchema.parse(Deno.env.toObject());

const encodedPassword = encodeURIComponent(env.PGPASSWORD);
export const DATABASE_URL = `postgresql://${env.PGUSER}:${encodedPassword}@${env.PGHOST}:5432/${env.PGDATABASE}`;
