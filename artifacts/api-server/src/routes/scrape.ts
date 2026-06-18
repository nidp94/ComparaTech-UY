import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { scrapeJobsTable, scrapeStoreResultsTable, storesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { runScrape, isScrapeRunning } from "../lib/scraper/runner.js";
import { TriggerScrapeBody } from "@workspace/api-zod";
import { logger } from "../lib/logger.js";

const router: IRouter = Router();

router.get("/scrape/status", async (_req, res): Promise<void> => {
  const job = await db.query.scrapeJobsTable.findFirst({
    orderBy: [desc(scrapeJobsTable.id)],
  });

  if (!job) {
    res.json({
      id: 0,
      status: "pending",
      startedAt: new Date().toISOString(),
      completedAt: null,
      storeResults: [],
      totalProducts: null,
      errors: null,
    });
    return;
  }

  const storeResults = await db
    .select({
      id: scrapeStoreResultsTable.id,
      storeId: scrapeStoreResultsTable.storeId,
      storeName: storesTable.name,
      status: scrapeStoreResultsTable.status,
      productsFound: scrapeStoreResultsTable.productsFound,
      error: scrapeStoreResultsTable.error,
    })
    .from(scrapeStoreResultsTable)
    .innerJoin(storesTable, eq(scrapeStoreResultsTable.storeId, storesTable.id))
    .where(eq(scrapeStoreResultsTable.jobId, job.id));

  res.json({
    id: job.id,
    status: isScrapeRunning() ? "running" : job.status,
    startedAt: job.startedAt.toISOString(),
    completedAt: job.completedAt ? job.completedAt.toISOString() : null,
    totalProducts: job.totalProducts ?? null,
    errors: job.errors ?? null,
    storeResults: storeResults.map((sr) => ({
      storeId: sr.storeId,
      storeName: sr.storeName,
      status: sr.status,
      productsFound: sr.productsFound,
      error: sr.error ?? null,
    })),
  });
});

router.post("/scrape/trigger", async (req, res): Promise<void> => {
  if (isScrapeRunning()) {
    res.status(409).json({ error: "Ya hay un scrape en curso" });
    return;
  }

  const parsed = TriggerScrapeBody.safeParse(req.body ?? {});
  const storeSlug = parsed.success ? parsed.data.storeSlug : undefined;

  // Start the scrape in the background only after validating nothing is running.
  // We respond 202 immediately so the client can start polling /scrape/status.
  // Errors during the run are persisted to the DB and visible via that endpoint.
  res.status(202).json({
    id: 0,
    status: "running",
    startedAt: new Date().toISOString(),
    completedAt: null,
    storeResults: [],
    totalProducts: null,
    errors: null,
  });

  runScrape(storeSlug).catch((err) => {
    logger.error({ err }, "Background scrape failed unexpectedly");
  });
});

export default router;
