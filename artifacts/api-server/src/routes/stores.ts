import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { storesTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/stores", async (_req, res): Promise<void> => {
  const stores = await db.query.storesTable.findMany({
    orderBy: (t, { asc }) => asc(t.name),
  });

  res.json(
    stores.map((s) => ({
      id: s.id,
      name: s.name,
      url: s.url,
      slug: s.slug,
      logoUrl: s.logoUrl ?? null,
      lastScrapedAt: s.lastScrapedAt ? s.lastScrapedAt.toISOString() : null,
      productCount: s.productCount,
    }))
  );
});

export default router;
