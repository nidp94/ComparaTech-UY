import cron from "node-cron";
import { runScrape } from "./scraper/runner.js";
import { logger } from "./logger.js";

export function startScheduler(): void {
  cron.schedule("0 3 * * *", async () => {
    logger.info("Daily scrape starting (scheduled)");
    try {
      const jobId = await runScrape();
      logger.info({ jobId }, "Daily scrape finished");
    } catch (err) {
      logger.error({ err }, "Daily scrape failed");
    }
  }, {
    timezone: "America/Montevideo",
  });

  logger.info("Scrape scheduler started — daily at 03:00 Montevideo time");
}
