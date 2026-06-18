import { pgTable, text, serial, timestamp, integer, numeric, boolean, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const priceListingsTable = pgTable(
  "price_listings",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id").notNull(),
    storeId: integer("store_id").notNull(),
    price: numeric("price", { precision: 12, scale: 2 }).notNull(),
    originalPrice: numeric("original_price", { precision: 12, scale: 2 }),
    url: text("url").notNull(),
    inStock: boolean("in_stock").notNull().default(true),
    scrapedAt: timestamp("scraped_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (t) => [
    index("price_listings_product_id_idx").on(t.productId),
    index("price_listings_store_id_idx").on(t.storeId),
    index("price_listings_product_store_idx").on(t.productId, t.storeId),
  ]
);

export const insertPriceListingSchema = createInsertSchema(priceListingsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPriceListing = z.infer<typeof insertPriceListingSchema>;
export type PriceListing = typeof priceListingsTable.$inferSelect;
