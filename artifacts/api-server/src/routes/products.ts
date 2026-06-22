import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  productsTable,
  categoriesTable,
  priceListingsTable,
  priceHistoryTable,
  storesTable,
} from "@workspace/db";
import { eq, sql, ilike, and, inArray, asc, desc } from "drizzle-orm";
import {
  ListProductsQueryParams,
  GetProductParams,
  CompareProductsQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/products", async (req, res): Promise<void> => {
  const parsed = ListProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    category,
    store,
    search,
    sortBy = "name",
    sortOrder = "asc",
    page = 1,
    limit = 24,
    inStockOnly,
  } = parsed.data;

  const offset = (page - 1) * limit;

  // Resolve store slug → ID for filtering
  let filterStoreId: number | undefined;
  if (store) {
    const storeRow = await db.query.storesTable.findFirst({
      where: eq(storesTable.slug, store),
    });
    filterStoreId = storeRow?.id;
  }

  // Build listing-level WHERE (store + inStock filters)
  const listingWhere = and(
    inStockOnly ? eq(priceListingsTable.inStock, true) : undefined,
    filterStoreId !== undefined ? eq(priceListingsTable.storeId, filterStoreId) : undefined
  );

  // First subquery: aggregate min/max price and listing count per product
  const subquery = db
    .select({
      productId: priceListingsTable.productId,
      minPrice: sql<number>`MIN(CAST(${priceListingsTable.price} AS NUMERIC))`.as("min_price"),
      maxPrice: sql<number>`MAX(CAST(${priceListingsTable.price} AS NUMERIC))`.as("max_price"),
      listingCount: sql<number>`COUNT(*)`.as("listing_count"),
    })
    .from(priceListingsTable)
    .where(listingWhere)
    .groupBy(priceListingsTable.productId)
    .as("price_agg");

  // Second subquery: for each product, find the store_id with the lowest price
  // Uses DISTINCT ON (PostgreSQL) to pick exactly one store per product
  const bestStoreSubquery = db
    .selectDistinctOn([priceListingsTable.productId], {
      productId: priceListingsTable.productId,
      storeId: priceListingsTable.storeId,
    })
    .from(priceListingsTable)
    .where(listingWhere)
    .orderBy(
      priceListingsTable.productId,
      asc(sql`CAST(${priceListingsTable.price} AS NUMERIC)`),
      asc(priceListingsTable.storeId)
    )
    .as("best_store_agg");

  const conditions = [];

  if (category) {
    const cat = await db.query.categoriesTable.findFirst({
      where: eq(categoriesTable.slug, category),
    });
    if (cat) {
      conditions.push(eq(productsTable.categoryId, cat.id));
    }
  }

  if (search) {
    conditions.push(ilike(productsTable.name, `%${search}%`));
  }

  const baseWhere = conditions.length > 0 ? and(...conditions) : undefined;

  const [{ count }] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(productsTable)
    .innerJoin(subquery, eq(productsTable.id, subquery.productId))
    .where(baseWhere);

  // Build ORDER BY
  const getOrderBy = () => {
    if (sortBy === "minPrice") return sortOrder === "desc" ? desc(subquery.minPrice) : asc(subquery.minPrice);
    if (sortBy === "maxPrice") return sortOrder === "desc" ? desc(subquery.maxPrice) : asc(subquery.maxPrice);
    if (sortBy === "priceCount") return sortOrder === "desc" ? desc(subquery.listingCount) : asc(subquery.listingCount);
    return sortOrder === "desc" ? desc(productsTable.name) : asc(productsTable.name);
  };

  const rows = await db
    .select({
      id: productsTable.id,
      name: productsTable.name,
      categoryId: productsTable.categoryId,
      categoryName: categoriesTable.name,
      imageUrl: productsTable.imageUrl,
      minPrice: subquery.minPrice,
      maxPrice: subquery.maxPrice,
      listingCount: subquery.listingCount,
      bestStoreId: bestStoreSubquery.storeId,
    })
    .from(productsTable)
    .innerJoin(subquery, eq(productsTable.id, subquery.productId))
    .innerJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .leftJoin(bestStoreSubquery, eq(productsTable.id, bestStoreSubquery.productId))
    .where(baseWhere)
    .orderBy(getOrderBy())
    .limit(limit)
    .offset(offset);

  const storeIds = rows.map((r) => r.bestStoreId).filter(Boolean) as number[];
  const storeMap: Record<number, { slug: string; name: string }> = {};
  if (storeIds.length > 0) {
    const stores = await db
      .select({ id: storesTable.id, slug: storesTable.slug, name: storesTable.name })
      .from(storesTable)
      .where(inArray(storesTable.id, storeIds));
    for (const s of stores) storeMap[s.id] = s;
  }

  const products = rows.map((r) => ({
    id: r.id,
    name: r.name,
    categoryId: r.categoryId,
    categoryName: r.categoryName,
    imageUrl: r.imageUrl ?? null,
    minPrice: r.minPrice ?? null,
    maxPrice: r.maxPrice ?? null,
    listingCount: Number(r.listingCount),
    bestStoreSlug: r.bestStoreId ? (storeMap[r.bestStoreId]?.slug ?? null) : null,
    bestStoreName: r.bestStoreId ? (storeMap[r.bestStoreId]?.name ?? null) : null,
  }));

  res.json({
    products,
    total: Number(count),
    page,
    limit,
  });
});

router.get("/products/compare", async (req, res): Promise<void> => {
  const parsed = CompareProductsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const ids = parsed.data.ids
    .split(",")
    .map((id) => parseInt(id.trim(), 10))
    .filter((id) => !isNaN(id));

  if (ids.length === 0) {
    res.json([]);
    return;
  }

  const results = await Promise.all(ids.map((id) => getProductDetail(id)));
  res.json(results.filter(Boolean));
});

router.get("/products/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const parsed = GetProductParams.safeParse({ id: raw });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid product ID" });
    return;
  }

  const product = await getProductDetail(parsed.data.id);
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.json(product);
});

async function getProductDetail(id: number) {
  const product = await db.query.productsTable.findFirst({
    where: eq(productsTable.id, id),
  });

  if (!product) return null;

  const category = await db.query.categoriesTable.findFirst({
    where: eq(categoriesTable.id, product.categoryId),
  });

  const listings = await db
    .select({
      storeId: storesTable.id,
      storeName: storesTable.name,
      storeSlug: storesTable.slug,
      price: priceListingsTable.price,
      originalPrice: priceListingsTable.originalPrice,
      url: priceListingsTable.url,
      inStock: priceListingsTable.inStock,
      scrapedAt: priceListingsTable.scrapedAt,
    })
    .from(priceListingsTable)
    .innerJoin(storesTable, eq(priceListingsTable.storeId, storesTable.id))
    .where(eq(priceListingsTable.productId, id))
    .orderBy(priceListingsTable.price);

  return {
    id: product.id,
    name: product.name,
    categoryId: product.categoryId,
    categoryName: category?.name ?? "Sin categoría",
    imageUrl: product.imageUrl ?? null,
    listings: listings.map((l) => ({
      storeId: l.storeId,
      storeName: l.storeName,
      storeSlug: l.storeSlug,
      price: parseFloat(l.price),
      originalPrice: l.originalPrice ? parseFloat(l.originalPrice) : null,
      url: l.url,
      inStock: l.inStock,
      scrapedAt: l.scrapedAt.toISOString(),
    })),
  };
}

router.get("/products/:id/price-history", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "ID inválido" });
    return;
  }

  const rows = await db
    .select({
      storeId: priceHistoryTable.storeId,
      storeName: storesTable.name,
      storeSlug: storesTable.slug,
      price: priceHistoryTable.price,
      inStock: priceHistoryTable.inStock,
      scrapedAt: priceHistoryTable.scrapedAt,
    })
    .from(priceHistoryTable)
    .innerJoin(storesTable, eq(priceHistoryTable.storeId, storesTable.id))
    .where(eq(priceHistoryTable.productId, id))
    .orderBy(asc(priceHistoryTable.scrapedAt));

  // All-time minimum price across all stores
  const allPrices = rows.map((r) => parseFloat(r.price));
  const allTimeMin = allPrices.length > 0 ? Math.min(...allPrices) : null;

  res.json({
    history: rows.map((r) => ({
      storeId: r.storeId,
      storeName: r.storeName,
      storeSlug: r.storeSlug,
      price: parseFloat(r.price),
      inStock: r.inStock,
      scrapedAt: r.scrapedAt.toISOString(),
    })),
    allTimeMin,
  });
});

export default router;
