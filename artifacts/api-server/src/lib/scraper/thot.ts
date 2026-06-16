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

  while (hasMore && page <= 20) {
    try {
      const url = page === 1 ? categoryUrl : `${categoryUrl}?page=${page}`;
      const $ = await fetchHtml(url);

      const productEls = $(".product-miniature, .js-product-miniature, article.product-miniature");
      if (productEls.length === 0) {
        hasMore = false;
        break;
      }

      productEls.each((_, el) => {
        const $el = $(el);
        const name = $el.find(".product-title, h3.product-title a, .product-title a").first().text().trim();
        const priceStr = $el.find(".price, .product-price-and-shipping .price").first().text().trim();
        const oldPriceStr = $el.find(".regular-price, .old-price").first().text().trim();
        const href = $el.find("a").first().attr("href") || "";
        const imgSrc = $el.find("img").first().attr("data-src") || $el.find("img").first().attr("src") || "";
        const outOfStock = $el.find(".product-unavailable, .out-of-stock, [class*='unavailable']").length > 0;

        const price = parsePrice(priceStr);
        if (name && price && price > 0) {
          products.push({
            name,
            price,
            originalPrice: oldPriceStr ? parsePrice(oldPriceStr) ?? undefined : undefined,
            url: href.startsWith("http") ? href : `${BASE_URL}${href}`,
            imageUrl: imgSrc.startsWith("http") ? imgSrc : imgSrc ? `${BASE_URL}${imgSrc}` : undefined,
            categoryName,
            inStock: !outOfStock,
          });
        }
      });

      const nextPage = $(".next, a[rel='next'], .pagination .next").length > 0;
      hasMore = nextPage;
      page++;
      await delay(500);
    } catch (err) {
      logger.warn({ err, categoryUrl, page }, "Error scraping Thot category page");
      hasMore = false;
    }
  }

  return products;
}

async function getCategories(): Promise<{ name: string; url: string }[]> {
  try {
    const $ = await fetchHtml(BASE_URL);
    const categories: { name: string; url: string }[] = [];

    $("#category, .category-sub-menu, #top-menu, .top-menu").find("a").each((_, el) => {
      const href = $(el).attr("href") || "";
      const name = $(el).text().trim();
      if (href && name && href.includes(BASE_URL) && !href.includes("#")) {
        categories.push({ name, url: href });
      }
    });

    return categories.length > 0
      ? categories
      : [{ name: "Computacion", url: `${BASE_URL}/3-computacion` }];
  } catch {
    return [{ name: "Computacion", url: `${BASE_URL}/3-computacion` }];
  }
}

export const thotScraper: StoreScraper = {
  storeSlug: "thot",
  async scrape(): Promise<ScrapedProduct[]> {
    const categories = await getCategories();
    const all: ScrapedProduct[] = [];

    for (const cat of categories) {
      logger.info({ category: cat.name }, "Thot: scraping category");
      const products = await scrapeCategory(cat.url, cat.name);
      all.push(...products);
      await delay(800);
    }

    return all;
  },
};
