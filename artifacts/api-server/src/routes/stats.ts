import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  productsTable,
  storesTable,
  categoriesTable,
  scrapeJobsTable,
  priceListingsTable,
} from "@workspace/db";
import { eq, sql, desc, asc, inArray } from "drizzle-orm";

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

  const priceAgg = db
    .select({
      productId: priceListingsTable.productId,
      minPrice: sql<number>`MIN(CAST(${priceListingsTable.price} AS NUMERIC))`.as("min_price"),
      maxPrice: sql<number>`MAX(CAST(${priceListingsTable.price} AS NUMERIC))`.as("max_price"),
      listingCount: sql<number>`COUNT(*)`.as("listing_count"),
    })
    .from(priceListingsTable)
    .groupBy(priceListingsTable.productId)
    .as("price_agg");

  // Pick the store with the lowest price per product using DISTINCT ON
  const bestStoreAgg = db
    .selectDistinctOn([priceListingsTable.productId], {
      productId: priceListingsTable.productId,
      storeId: priceListingsTable.storeId,
    })
    .from(priceListingsTable)
    .orderBy(
      priceListingsTable.productId,
      asc(sql`CAST(${priceListingsTable.price} AS NUMERIC)`),
      asc(priceListingsTable.storeId)
    )
    .as("best_store_agg");

  const cheapest = await db
    .select({
      id: productsTable.id,
      name: productsTable.name,
      categoryId: productsTable.categoryId,
      categoryName: categoriesTable.name,
      imageUrl: productsTable.imageUrl,
      minPrice: priceAgg.minPrice,
      maxPrice: priceAgg.maxPrice,
      listingCount: priceAgg.listingCount,
      bestStoreId: bestStoreAgg.storeId,
    })
    .from(productsTable)
    .innerJoin(priceAgg, eq(productsTable.id, priceAgg.productId))
    .innerJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .leftJoin(bestStoreAgg, eq(productsTable.id, bestStoreAgg.productId))
    .orderBy(asc(priceAgg.minPrice))
    .limit(6);

  // Resolve store names in one query
  const storeIds = cheapest.map((p) => p.bestStoreId).filter(Boolean) as number[];
  const storeMap: Record<number, { slug: string; name: string }> = {};
  if (storeIds.length > 0) {
    const stores = await db
      .select({ id: storesTable.id, slug: storesTable.slug, name: storesTable.name })
      .from(storesTable)
      .where(inArray(storesTable.id, storeIds));
    for (const s of stores) storeMap[s.id] = s;
  }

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
      bestStoreSlug: p.bestStoreId ? (storeMap[p.bestStoreId]?.slug ?? null) : null,
      bestStoreName: p.bestStoreId ? (storeMap[p.bestStoreId]?.name ?? null) : null,
    })),
  });
});

export default router;
