import { logger } from "./adapters/logging.ts";
import { env } from "./env.ts";
import { checkForNewPokemonCardReleases } from "./handler.ts";

// Dummy Server so Deno Deploy doesn't break
Deno.serve(() => new Response("Card Herdier is running"));

Deno.cron(
  "Check Pokemon API for new releases",
  { hour: { exact: 7 } },
  {},
  async () => {
    if (!env.IS_PRODUCTION) {
      logger.info("Skipping non-production cron");
      logger.flush();
      return;
    }

    try {
      logger.info("Checking Pokemon API for new releases");
      await checkForNewPokemonCardReleases();
    } catch (error) {
      logger.error("CRON FAILED:", error); // This should at least log
    }
    logger.flush();
  },
);
