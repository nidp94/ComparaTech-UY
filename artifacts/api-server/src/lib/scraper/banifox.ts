import { fetchHtml, parsePrice, delay } from "./utils.js";
import type { ScrapedProduct, StoreScraper } from "./types.js";
import { logger } from "../logger.js";

const BASE_URL = "https://www.banifox.com";

async function scrapeCategory(
  categoryUrl: string,
  categoryName: string
): Promise<ScrapedProduct[]> {
  const products: ScrapedProduct[] = [];
  let page = 1;
  let hasMore = true;

  while (hasMore && page <= 20) {
    try {
      const url = page === 1 ? categoryUrl : `${categoryUrl}?p=${page}`;
      const $ = await fetchHtml(url);

      const productEls = $(".product-item-info, .product-items .product-item, li.item.product");
      if (productEls.length === 0) {
        hasMore = false;
        break;
      }

      productEls.each((_, el) => {
        const $el = $(el);
        const name = $el.find(".product-item-name, .product-name").first().text().trim();
        const priceStr = $el.find(".price, [data-price-type='finalPrice'] .price").first().text().trim();
        const oldPriceStr = $el.find("[data-price-type='oldPrice'] .price, .old-price .price").first().text().trim();
        const href = $el.find("a.product-item-link, a.product-item-photo").first().attr("href") || "";
        const imgSrc = $el.find("img").first().attr("src") || $el.find("img").first().attr("data-src") || "";
        const outOfStock = $el.find(".out-of-stock, .unavailable, [class*='out-of-stock']").length > 0;

        const price = parsePrice(priceStr);
        if (name && price && price > 0) {
          products.push({
            name,
            price,
            originalPrice: oldPriceStr ? parsePrice(oldPriceStr) ?? undefined : undefined,
            url: href.startsWith("http") ? href : `${BASE_URL}${href}`,
            imageUrl: imgSrc || undefined,
            categoryName,
            inStock: !outOfStock,
          });
        }
      });

      const nextPageEl = $("a.next, li.pages-item-next a, .pages .action.next");
      hasMore = nextPageEl.length > 0;
      page++;
      await delay(500);
    } catch (err) {
      logger.warn({ err, categoryUrl, page }, "Error scraping Banifox category page");
      hasMore = false;
    }
  }

  return products;
}

async function getCategories(): Promise<{ name: string; url: string }[]> {
  try {
    const $ = await fetchHtml(BASE_URL);
    const categories: { name: string; url: string }[] = [];
    const seen = new Set<string>();

    $("nav .nav-item, .navigation li.level0").each((_, el) => {
      const href = $(el).find("a").first().attr("href") || "";
      const name = $(el).find("a").first().text().trim();
      if (href && name && !seen.has(href) && !href.includes("#")) {
        seen.add(href);
        categories.push({ name, url: href });
      }
    });

    return categories.length > 0
      ? categories
      : [{ name: "Informatica", url: `${BASE_URL}/informatica` }];
  } catch {
    return [{ name: "Informatica", url: `${BASE_URL}/informatica` }];
  }
}

export const banifoxScraper: StoreScraper = {
  storeSlug: "banifox",
  async scrape(): Promise<ScrapedProduct[]> {
    const categories = await getCategories();
    const all: ScrapedProduct[] = [];

    for (const cat of categories) {
      logger.info({ category: cat.name }, "Banifox: scraping category");
      const products = await scrapeCategory(cat.url, cat.name);
      all.push(...products);
      await delay(800);
    }

    return all;
  },
};
