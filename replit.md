# TechPrecio UY

Comparador de precios de productos informáticos en Uruguay. Obtiene precios diariamente de 4 tiendas y permite comparar, filtrar y ordenar productos.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Scraping: axios + cheerio
- Scheduling: node-cron (daily at 03:00 Montevideo time)

## Where things live

- DB schema: `lib/db/src/schema/` — stores, categories, products, price_listings, scrape_jobs
- API contracts: `lib/api-spec/openapi.yaml`
- Scrapers: `artifacts/api-server/src/lib/scraper/` — one file per store + runner + utils
- API routes: `artifacts/api-server/src/routes/` — products, categories, stores, scrape, stats
- Frontend: `artifacts/price-compare/src/` — React + Vite

## Architecture decisions

- Each store has a dedicated scraper file (thot.ts, banifox.ts, pcstore.ts, pccompu.ts)
- Products are deduplicated by normalized name (lowercase, no accents, no special chars)
- Price listings are upserted per product+store pair so each store has at most one current price per product
- Daily scrape runs at 03:00 Montevideo time via node-cron; can also be triggered manually from /admin/scrape
- Prices stored as PostgreSQL NUMERIC to avoid floating-point issues

## Product

- Home dashboard: stats + best deals
- Catalog: full product list with category filter, search, sort by price
- Product detail: price comparison table across all stores with direct links
- Compare: side-by-side comparison of up to 4 products
- Stores: directory of all tracked stores with scrape status
- Admin/Scrape: manual scrape trigger + status monitor

## Stores tracked

- Thot Computacion — https://thotcomputacion.com.uy
- Banifox — https://www.banifox.com
- PC Store — https://pcstore.com.uy
- PC Compu — https://www.pccompu.com.uy

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Scrapers use CSS selectors that may need updating if stores redesign their sites
- `pnpm --filter @workspace/db run push` before running after schema changes
- Run codegen after every OpenAPI spec change: `pnpm --filter @workspace/api-spec run codegen`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
