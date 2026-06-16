import { db } from "@workspace/db";
import { storesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger.js";

const STORES = [
  {
    name: "Thot Computacion",
    url: "https://thotcomputacion.com.uy",
    slug: "thot",
  },
  {
    name: "Banifox",
    url: "https://www.banifox.com",
    slug: "banifox",
  },
  {
    name: "PC Store",
    url: "https://pcstore.com.uy",
    slug: "pcstore",
  },
  {
    name: "PC Compu",
    url: "https://www.pccompu.com.uy",
    slug: "pccompu",
  },
];

export async function seedStores(): Promise<void> {
  for (const store of STORES) {
    const existing = await db.query.storesTable.findFirst({
      where: eq(storesTable.slug, store.slug),
    });

    if (!existing) {
      await db.insert(storesTable).values(store);
      logger.info({ store: store.name }, "Seeded store");
    }
  }
}
