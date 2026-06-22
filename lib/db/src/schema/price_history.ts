import { pgTable, text, serial, timestamp, integer, numeric, boolean, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const priceHistoryTable = pgTable(
  "price_history",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull(),
    storeId: integer("store_id").notNull(),
    price: numeric("price", { precision: 12, scale: 2 }).notNull(),
    inStock: boolean("in_stock").notNull().default(true),
    scrapedAt: timestamp("scraped_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("price_history_product_id_idx").on(t.productId),
    index("price_history_product_store_idx").on(t.productId, t.storeId),
    index("price_history_scraped_at_idx").on(t.scrapedAt),
  ]
);

export const insertPriceHistorySchema = createInsertSchema(priceHistoryTable).omit({ id: true });
export type InsertPriceHistory = z.infer<typeof insertPriceHistorySchema>;
export type PriceHistory = typeof priceHistoryTable.$inferSelect;
