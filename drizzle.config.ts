import { defineConfig } from "drizzle-kit";
import { env } from "./src/env.ts";

const cleanPassword = encodeURIComponent(env.PGPASSWORD);
const databaseUrl = `postgresql://${env.PGUSER}:${cleanPassword}@${env.PGHOST}:5432/${env.PGDATABASE}`;

export default defineConfig({
  out: "./drizzle",
  schema: "./drizzle/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: `${databaseUrl}?sslmode=require`,
    ssl: "require",
  },
});
