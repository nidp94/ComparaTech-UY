import { db } from "@workspace/db";
import {
  storesTable,
  categoriesTable,
  productsTable,
  priceListingsTable,
  priceHistoryTable,
  scrapeJobsTable,
  scrapeStoreResultsTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { thotScraper } from "./thot.js";
import { banifoxScraper } from "./banifox.js";
import { pcstoreScraper } from "./pcstore.js";
import { pccompuScraper } from "./pccompu.js";
import type { StoreScraper } from "./types.js";
import { normalizeProductName } from "./utils.js";
import { logger } from "../logger.js";

const scrapers: StoreScraper[] = [
  thotScraper,
  banifoxScraper,
  pcstoreScraper,
  pccompuScraper,
];

let isRunning = false;

export async function runScrape(storeSlug?: string): Promise<number> {
  if (isRunning) {
    logger.warn("Scrape already running, skipping");
    return -1;
  }

  isRunning = true;

  const [job] = await db
    .insert(scrapeJobsTable)
    .values({ status: "running", startedAt: new Date() })
    .returning();

  logger.info({ jobId: job.id }, "Scrape job started");

  const targetScrapers = storeSlug
    ? scrapers.filter((s) => s.storeSlug === storeSlug)
    : scrapers;

  let totalProducts = 0;
  const errors: string[] = [];

  for (const scraper of targetScrapers) {
    const store = await db.query.storesTable.findFirst({
      where: eq(storesTable.slug, scraper.storeSlug),
    });

    if (!store) {
      logger.warn({ storeSlug: scraper.storeSlug }, "Store not found, skipping");
      continue;
    }

    const [storeResult] = await db
      .insert(scrapeStoreResultsTable)
      .values({
        jobId: job.id,
        storeId: store.id,
        status: "running",
        productsFound: 0,
      })
      .returning();

    try {
      logger.info({ store: store.name }, "Starting scrape for store");
      const scraped = await scraper.scrape();
      logger.info({ store: store.name, count: scraped.length }, "Scrape complete");

      let storeProductCount = 0;

      for (const item of scraped) {
        if (!item.name || !item.price || item.price <= 0) continue;

        const normalizedName = normalizeProductName(item.name);

        let category = await db.query.categoriesTable.findFirst({
          where: eq(categoriesTable.slug, normalizeProductName(item.categoryName)),
        });

        if (!category) {
          const [newCat] = await db
            .insert(categoriesTable)
            .values({
              name: item.categoryName,
              slug: normalizeProductName(item.categoryName),
            })
            .onConflictDoNothing()
            .returning();

          if (!newCat) {
            category = await db.query.categoriesTable.findFirst({
              where: eq(categoriesTable.slug, normalizeProductName(item.categoryName)),
            });
          } else {
            category = newCat;
          }
        }

        if (!category) continue;

        let product = await db.query.productsTable.findFirst({
          where: eq(productsTable.normalizedName, normalizedName),
        });

        if (!product) {
          const [newProduct] = await db
            .insert(productsTable)
            .values({
              name: item.name,
              normalizedName,
              categoryId: category.id,
              imageUrl: item.imageUrl ?? null,
            })
            .onConflictDoNothing()
            .returning();

          if (!newProduct) {
            product = await db.query.productsTable.findFirst({
              where: eq(productsTable.normalizedName, normalizedName),
            });
          } else {
            product = newProduct;
          }
        } else if (!product.imageUrl && item.imageUrl) {
          await db
            .update(productsTable)
            .set({ imageUrl: item.imageUrl })
            .where(eq(productsTable.id, product.id));
        }

        if (!product) continue;

        const existing = await db.query.priceListingsTable.findFirst({
          where: and(
            eq(priceListingsTable.productId, product.id),
            eq(priceListingsTable.storeId, store.id)
          ),
        });

        if (existing) {
          await db
            .update(priceListingsTable)
            .set({
              price: item.price.toString(),
              originalPrice: item.originalPrice?.toString() ?? null,
              url: item.url,
              inStock: item.inStock,
              scrapedAt: new Date(),
            })
            .where(eq(priceListingsTable.id, existing.id));
        } else {
          await db.insert(priceListingsTable).values({
            productId: product.id,
            storeId: store.id,
            price: item.price.toString(),
            originalPrice: item.originalPrice?.toString() ?? null,
            url: item.url,
            inStock: item.inStock,
            scrapedAt: new Date(),
          });
        }

        // Always record a history entry for every scrape
        await db.insert(priceHistoryTable).values({
          productId: product.id,
          storeId: store.id,
          price: item.price.toString(),
          inStock: item.inStock,
          scrapedAt: new Date(),
        });

        storeProductCount++;
      }

      await db
        .update(scrapeStoreResultsTable)
        .set({ status: "completed", productsFound: storeProductCount })
        .where(eq(scrapeStoreResultsTable.id, storeResult.id));

      await db
        .update(storesTable)
        .set({ lastScrapedAt: new Date(), productCount: storeProductCount })
        .where(eq(storesTable.id, store.id));

      totalProducts += storeProductCount;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      logger.error({ err, store: store.name }, "Scrape failed for store");
      errors.push(`${store.name}: ${errMsg}`);

      await db
        .update(scrapeStoreResultsTable)
        .set({ status: "failed", error: errMsg })
        .where(eq(scrapeStoreResultsTable.id, storeResult.id));
    }
  }

  await db
    .update(scrapeJobsTable)
    .set({
      status: errors.length > 0 && totalProducts === 0 ? "failed" : "completed",
      completedAt: new Date(),
      totalProducts,
      errors: errors.length > 0 ? errors.join("\n") : null,
    })
    .where(eq(scrapeJobsTable.id, job.id));

  isRunning = false;
  logger.info({ jobId: job.id, totalProducts }, "Scrape job completed");
  return job.id;
}

export function isScrapeRunning(): boolean {
  return isRunning;
}
