import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  productsTable,
  storesTable,
  categoriesTable,
  scrapeJobsTable,
  priceListingsTable,
} from "@workspace/db";
import { eq, sql, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stats/summary", async (_req, res): Promise<void> => {
  const [[productsRow], [storesRow], [categoriesRow], lastJob] =
    await Promise.all([
      db.select({ count: sql<number>`COUNT(*)` }).from(productsTable),
      db.select({ count: sql<number>`COUNT(*)` }).from(storesTable),
      db.select({ count: sql<number>`COUNT(*)` }).from(categoriesTable),
      db.query.scrapeJobsTable.findFirst({
        where: eq(scrapeJobsTable.status, "completed"),
        orderBy: [desc(scrapeJobsTable.id)],
      }),
    ]);

  const subquery = db
    .select({
      productId: priceListingsTable.productId,
      minPrice: sql<number>`MIN(CAST(${priceListingsTable.price} AS NUMERIC))`.as("min_price"),
      maxPrice: sql<number>`MAX(CAST(${priceListingsTable.price} AS NUMERIC))`.as("max_price"),
      listingCount: sql<number>`COUNT(*)`.as("listing_count"),
    })
    .from(priceListingsTable)
    .groupBy(priceListingsTable.productId)
    .as("price_agg");

  const cheapest = await db
    .select({
      id: productsTable.id,
      name: productsTable.name,
      categoryId: productsTable.categoryId,
      categoryName: categoriesTable.name,
      imageUrl: productsTable.imageUrl,
      minPrice: subquery.minPrice,
      maxPrice: subquery.maxPrice,
      listingCount: subquery.listingCount,
    })
    .from(productsTable)
    .innerJoin(subquery, eq(productsTable.id, subquery.productId))
    .innerJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .orderBy(subquery.minPrice)
    .limit(6);

  res.json({
    totalProducts: Number(productsRow.count),
    totalStores: Number(storesRow.count),
    totalCategories: Number(categoriesRow.count),
    lastScrapeAt: lastJob?.completedAt ? lastJob.completedAt.toISOString() : null,
    cheapestProducts: cheapest.map((p) => ({
      id: p.id,
      name: p.name,
      categoryId: p.categoryId,
      categoryName: p.categoryName,
      imageUrl: p.imageUrl ?? null,
      minPrice: p.minPrice ?? null,
      maxPrice: p.maxPrice ?? null,
      listingCount: Number(p.listingCount),
      bestStoreSlug: null,
      bestStoreName: null,
    })),
  });
});

export default router;
