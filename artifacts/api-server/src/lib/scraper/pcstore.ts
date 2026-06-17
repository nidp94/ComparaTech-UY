import { fetchHtml, parsePrice, delay } from "./utils.js";
import type { ScrapedProduct, StoreScraper } from "./types.js";
import { logger } from "../logger.js";

const BASE_URL = "https://pcstore.com.uy";

// Fallback hardcoded categories with known numeric Nibiru IDs
const FALLBACK_CATEGORIES = [
  { name: "Procesadores", url: `${BASE_URL}/componentes/procesadores-231` },
  { name: "Placas de Video AMD", url: `${BASE_URL}/componentes/tarjeta-grafica/amd-292` },
  { name: "Placas de Video Intel", url: `${BASE_URL}/componentes/tarjeta-grafica/intel-381` },
  { name: "Motherboard Intel LGA1851", url: `${BASE_URL}/componentes/motherboard/para-intel/lga-1851-391` },
  { name: "Motherboard Intel LGA1700 DDR4", url: `${BASE_URL}/componentes/motherboard/para-intel/lga-1700/ddr4-392` },
  { name: "Motherboard Intel LGA1700 DDR5", url: `${BASE_URL}/componentes/motherboard/para-intel/lga-1700/ddr5-393` },
  { name: "Notebooks", url: `${BASE_URL}/notebooks/notebook-396` },
  { name: "PC Gamer AMD", url: `${BASE_URL}/equipos-armados/pc-gamer-334/amd-335` },
  { name: "PC Gamer Intel", url: `${BASE_URL}/equipos-armados/pc-gamer-334/intel-336` },
  { name: "Cables", url: `${BASE_URL}/conectividad/cables-315` },
  { name: "Switches", url: `${BASE_URL}/conectividad/switches-314` },
];

// Pages to scan for numeric-ID category links
const DISCOVERY_PAGES = [
  BASE_URL,
  `${BASE_URL}/componentes`,
  `${BASE_URL}/perifericos`,
  `${BASE_URL}/accesorios`,
  `${BASE_URL}/audio-y-video`,
  `${BASE_URL}/conectividad`,
  `${BASE_URL}/monitores`,
];

async function discoverCategories(): Promise<{ name: string; url: string }[]> {
  const seen = new Set<string>();
  const categories: { name: string; url: string }[] = [];

  for (const pageUrl of DISCOVERY_PAGES) {
    try {
      const $ = await fetchHtml(pageUrl);
      $("a[href]").each((_, el) => {
        const href = $(el).attr("href") || "";
        const name = $(el).text().trim();
        // Numeric suffix = Nibiru category ID → products render inline.
        // Must have 2+ path segments (category structure), and a short numeric ID
        // (≤3 digits), not a long product SKU (5+ digits).
        const path = href.replace(`${BASE_URL}/`, "");
        const segments = path.split("/").filter(Boolean);
        const numericSuffix = path.match(/\-(\d+)$/);
        const numericId = numericSuffix ? numericSuffix[1] : null;
        if (
          href.startsWith(`${BASE_URL}/`) &&
          numericId &&
          numericId.length <= 4 &&
          segments.length >= 2 &&
          !href.includes("/assets/") &&
          name.length > 2 &&
          name.length < 60 &&
          !name.includes("<") &&
          !seen.has(href)
        ) {
          seen.add(href);
          categories.push({ name: name.replace(/\s+/g, " ").trim(), url: href });
        }
      });
      await delay(500);
    } catch (err) {
      logger.warn({ err, pageUrl }, "PCStore: failed to scan page for categories");
    }
  }

  logger.info({ count: categories.length }, "PCStore: discovered categories");
  return categories.length >= 5 ? categories : FALLBACK_CATEGORIES;
}

async function scrapeCategory(
  categoryUrl: string,
  categoryName: string
): Promise<ScrapedProduct[]> {
  const products: ScrapedProduct[] = [];
  let page = 1;
  let hasMore = true;

  while (hasMore && page <= 20) {
    try {
      const url = page === 1 ? categoryUrl : `${categoryUrl}?page=${page}`;
      const $ = await fetchHtml(url);

      const productEls = $("div.product-item");
      if (productEls.length === 0) {
        hasMore = false;
        break;
      }

      productEls.each((_, el) => {
        const $el = $(el);

        // Name and URL from the product title link
        const titleAnchor = $el.find("h3.product-title a, div.product-title a").first();
        const name = titleAnchor.text().trim();
        const href = titleAnchor.attr("href") || $el.find("div.img-product-container a").first().attr("href") || "";

        // Image: use data-src (lazy-loaded)
        const imgSrc =
          $el.find("img.lazyload.img-fluid.img-product").first().attr("data-src") ||
          $el.find("img.img-fluid.img-product").first().attr("src") ||
          "";

        // Price: "USD 499" or "USD 1,402"
        const priceText = $el.find("span.price").first().text().trim();
        const price = parsePrice(priceText);

        const outOfStock = $el.find(".out-of-stock, .sin-stock").length > 0;

        if (name && href && price && price > 0) {
          products.push({
            name,
            price,
            url: href.startsWith("http") ? href : `${BASE_URL}${href}`,
            imageUrl: imgSrc ? (imgSrc.startsWith("http") ? imgSrc : `${BASE_URL}${imgSrc}`) : undefined,
            categoryName,
            inStock: !outOfStock,
          });
        }
      });

      const hasNext = $(".pagination a[aria-label='Siguiente'], .pagination .next:not(.disabled) a").length > 0;
      hasMore = hasNext && productEls.length > 0;
      page++;
      await delay(600);
    } catch (err) {
      logger.warn({ err, categoryUrl, page }, "PCStore: error scraping page");
      hasMore = false;
    }
  }

  return products;
}

export const pcstoreScraper: StoreScraper = {
  storeSlug: "pcstore",
  async scrape(): Promise<ScrapedProduct[]> {
    const categories = await discoverCategories();
    const all: ScrapedProduct[] = [];
    const seen = new Set<string>();

    for (const cat of categories) {
      logger.info({ category: cat.name, url: cat.url }, "PCStore: scraping category");
      const products = await scrapeCategory(cat.url, cat.name);
      for (const p of products) {
        if (!seen.has(p.url)) {
          seen.add(p.url);
          all.push(p);
        }
      }
      await delay(800);
    }

    logger.info({ count: all.length }, "PCStore: total products scraped");
    return all;
  },
};
