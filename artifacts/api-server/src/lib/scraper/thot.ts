import { fetchHtml, parsePrice, delay } from "./utils.js";
import type { ScrapedProduct, StoreScraper } from "./types.js";
import { logger } from "../logger.js";

const BASE_URL = "https://thotcomputacion.com.uy";

async function scrapeCategory(
  categoryUrl: string,
  categoryName: string
): Promise<ScrapedProduct[]> {
  const products: ScrapedProduct[] = [];
  let page = 1;
  let hasMore = true;

  while (hasMore && page <= 30) {
    try {
      const url = page === 1 ? categoryUrl : `${categoryUrl}?paged=${page}`;
      const $ = await fetchHtml(url);

      const productEls = $("li.product-col, li.product");
      if (productEls.length === 0) {
        hasMore = false;
        break;
      }

      productEls.each((_, el) => {
        const $el = $(el);
        const isOutOfStock = $el.hasClass("outofstock");
        const name = $el.find("h3.woocommerce-loop-product__title").first().text().trim();
        const href = $el.find("a.product-loop-title").first().attr("href") || "";
        const imgSrc = $el.find("img[data-src]").first().attr("data-src") || $el.find("img").first().attr("src") || "";
        const priceText = $el.find("span.woocommerce-Price-amount bdi").first().text().trim();
        const oldPriceText = $el.find("del span.woocommerce-Price-amount bdi").first().text().trim();

        const price = parsePrice(priceText);
        if (name && href && price && price > 0) {
          products.push({
            name,
            price,
            originalPrice: oldPriceText ? parsePrice(oldPriceText) ?? undefined : undefined,
            url: href.startsWith("http") ? href : `${BASE_URL}${href}`,
            imageUrl: imgSrc.startsWith("http") ? imgSrc : imgSrc ? `${BASE_URL}${imgSrc}` : undefined,
            categoryName,
            inStock: !isOutOfStock,
          });
        }
      });

      const hasNextPage = $("a.next, .woocommerce-pagination a.next").length > 0;
      hasMore = hasNextPage;
      page++;
      await delay(600);
    } catch (err) {
      logger.warn({ err, categoryUrl, page }, "Thot: error scraping page");
      hasMore = false;
    }
  }

  return products;
}

async function getCategories(): Promise<{ name: string; url: string }[]> {
  try {
    const $ = await fetchHtml(BASE_URL);
    const categories = new Map<string, string>();

    $("a[href*='/categoria-producto/']").each((_, el) => {
      const href = $(el).attr("href") || "";
      const rawName = $(el).text().trim();
      // Only accept absolute URLs with base domain, no HTML in name, reasonable length
      if (
        href.startsWith(`${BASE_URL}/categoria-producto/`) &&
        rawName.length > 1 &&
        rawName.length < 80 &&
        !rawName.includes("<") &&
        !categories.has(href)
      ) {
        categories.set(href, rawName);
      }
    });

    const result = Array.from(categories.entries()).map(([url, name]) => ({ url, name }));
    logger.info({ count: result.length }, "Thot: valid categories found");
    return result.length > 0 ? result : [{ name: "Computacion", url: `${BASE_URL}/categoria-producto/` }];
  } catch (err) {
    logger.warn({ err }, "Thot: failed to get categories");
    return [{ name: "Computacion", url: `${BASE_URL}/categoria-producto/` }];
  }
}

export const thotScraper: StoreScraper = {
  storeSlug: "thot",
  async scrape(): Promise<ScrapedProduct[]> {
    const categories = await getCategories();
    logger.info({ count: categories.length }, "Thot: categories found");
    const all: ScrapedProduct[] = [];
    const seen = new Set<string>();

    for (const cat of categories) {
      logger.info({ category: cat.name, url: cat.url }, "Thot: scraping category");
      const products = await scrapeCategory(cat.url, cat.name);
      for (const p of products) {
        if (!seen.has(p.url)) {
          seen.add(p.url);
          all.push(p);
        }
      }
      await delay(800);
    }

    logger.info({ count: all.length }, "Thot: total products scraped");
    return all;
  },
};
