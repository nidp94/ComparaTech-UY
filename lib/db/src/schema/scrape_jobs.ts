import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const scrapeJobsTable = pgTable("scrape_jobs", {
  id: serial("id").primaryKey(),
  status: text("status").notNull().default("pending"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  totalProducts: integer("total_products"),
  errors: text("errors"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const scrapeStoreResultsTable = pgTable("scrape_store_results", {
  id: serial("id").primaryKey(),
  jobId: integer("job_id").notNull(),
  storeId: integer("store_id").notNull(),
  status: text("status").notNull().default("pending"),
  productsFound: integer("products_found").notNull().default(0),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertScrapeJobSchema = createInsertSchema(scrapeJobsTable).omit({ id: true, createdAt: true });
export type InsertScrapeJob = z.infer<typeof insertScrapeJobSchema>;
export type ScrapeJob = typeof scrapeJobsTable.$inferSelect;

export const insertScrapeStoreResultSchema = createInsertSchema(scrapeStoreResultsTable).omit({ id: true, createdAt: true });
export type InsertScrapeStoreResult = z.infer<typeof insertScrapeStoreResultSchema>;
export type ScrapeStoreResult = typeof scrapeStoreResultsTable.$inferSelect;
