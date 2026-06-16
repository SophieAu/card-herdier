import { defineConfig } from "drizzle-kit";
import { env } from "./src/env.ts";

const databaseUrl = `postgresql://${env.PGUSER}:${env.PGPASSWORD}@${env.PGHOST}:5432/${env.PGDATABASE}`;

export default defineConfig({
  out: "./drizzle",
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: `${databaseUrl}?sslmode=require`,
    ssl: "require",
  },
});
