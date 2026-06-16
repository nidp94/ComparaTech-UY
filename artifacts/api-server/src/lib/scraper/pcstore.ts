import { fetchHtml, parsePrice, delay } from "./utils.js";
import type { ScrapedProduct, StoreScraper } from "./types.js";
import { logger } from "../logger.js";

const BASE_URL = "https://pcstore.com.uy";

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

      const productEls = $(".product-miniature, .product-item, article[class*='product']");
      if (productEls.length === 0) {
        hasMore = false;
        break;
      }

      productEls.each((_, el) => {
        const $el = $(el);
        const name = $el.find(".product-title a, h2.product-title, .product-name").first().text().trim();
        const priceStr = $el.find(".price, .current-price .price").first().text().trim();
        const oldPriceStr = $el.find(".old-price, .regular-price").first().text().trim();
        const href = $el.find("a").first().attr("href") || "";
        const imgSrc = $el.find("img").first().attr("data-src") || $el.find("img").first().attr("src") || "";
        const outOfStock = $el.find(".out-of-stock, .no-stock, [class*='unavailable']").length > 0;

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
      logger.warn({ err, categoryUrl, page }, "Error scraping PCStore category page");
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

    $(".category-top-menu a, #top-menu a, .top-menu a, nav a").each((_, el) => {
      const href = $(el).attr("href") || "";
      const name = $(el).text().trim();
      if (href && name && !seen.has(href) && !href.includes("#") && href.length > 1) {
        seen.add(href);
        categories.push({
          name,
          url: href.startsWith("http") ? href : `${BASE_URL}${href}`,
        });
      }
    });

    return categories.length > 0
      ? categories
      : [{ name: "Productos", url: `${BASE_URL}/productos` }];
  } catch {
    return [{ name: "Productos", url: `${BASE_URL}/productos` }];
  }
}

export const pcstoreScraper: StoreScraper = {
  storeSlug: "pcstore",
  async scrape(): Promise<ScrapedProduct[]> {
    const categories = await getCategories();
    const all: ScrapedProduct[] = [];

    for (const cat of categories) {
      logger.info({ category: cat.name }, "PCStore: scraping category");
      const products = await scrapeCategory(cat.url, cat.name);
      all.push(...products);
      await delay(800);
    }

    return all;
  },
};
