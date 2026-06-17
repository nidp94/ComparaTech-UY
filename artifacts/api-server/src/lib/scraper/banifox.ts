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
      const url = page === 1 ? categoryUrl : `${categoryUrl}pagina-${page}/`;
      const $ = await fetchHtml(url);

      const productEls = $("div.listados__productos--item.cont-producto, div.cont-producto");
      if (productEls.length === 0) {
        hasMore = false;
        break;
      }

      productEls.each((_, el) => {
        const $el = $(el);
        const scriptText = $el.find('script[type="application/ld+json"]').first().html() || "";
        let name = "";
        let price: number | null = null;
        let imageUrl: string | undefined;

        try {
          const data = JSON.parse(scriptText);
          if (data && data["@type"] === "Product") {
            name = data.name || "";
            imageUrl = data.image || undefined;
            const rawPrice = data.offers?.price;
            if (rawPrice) {
              price = typeof rawPrice === "number"
                ? rawPrice
                : parsePrice(String(rawPrice));
            }
          }
        } catch {
          name = $el.find("img.img-produto, img.img-producto").first().attr("title") || "";
          imageUrl = $el.find("img.img-produto, img.img-producto").first().attr("src") || undefined;
          const priceText = $el.find(".precio-actual, .precio span:not(.precio-anterior)").first().text().trim();
          price = priceText ? parsePrice(priceText) : null;
        }

        const href = $el.find('a[href*="/art-"]').first().attr("href") || "";
        const outOfStock = $el.find(".sin-stock, .agotado").length > 0;

        if (name && href && price && price > 0) {
          products.push({
            name,
            price,
            url: href.startsWith("http") ? href : `${BASE_URL}${href}`,
            imageUrl,
            categoryName,
            inStock: !outOfStock,
          });
        }
      });

      const hasNext = $("a[aria-label='Siguiente'], .siguiente, nav a[href*='pagina-']").last().length > 0
        && $("a[aria-label='Siguiente'], .siguiente").length > 0;
      hasMore = hasNext;
      page++;
      await delay(600);
    } catch (err) {
      logger.warn({ err, categoryUrl, page }, "Banifox: error scraping page");
      hasMore = false;
    }
  }

  return products;
}

async function getCategories(): Promise<{ name: string; url: string }[]> {
  try {
    const $ = await fetchHtml(BASE_URL);
    const categories = new Map<string, string>();

    $("a[href]").each((_, el) => {
      const href = $(el).attr("href") || "";
      const name = $(el).text().trim();
      if (
        href.startsWith("https://www.banifox.com/") &&
        /\/n[12]-\d+\/$/.test(href) &&
        name.length > 2 &&
        !href.includes("buscar") &&
        !href.includes("favoritos")
      ) {
        categories.set(href, name);
      }
    });

    const result = Array.from(categories.entries()).map(([url, name]) => ({ url, name }));
    logger.info({ count: result.length }, "Banifox: categories found");
    return result.length > 0 ? result : [{ name: "Componentes", url: `${BASE_URL}/componentes/n1-1/` }];
  } catch (err) {
    logger.warn({ err }, "Banifox: failed to get categories");
    return [{ name: "Componentes", url: `${BASE_URL}/componentes/n1-1/` }];
  }
}

export const banifoxScraper: StoreScraper = {
  storeSlug: "banifox",
  async scrape(): Promise<ScrapedProduct[]> {
    const categories = await getCategories();
    const all: ScrapedProduct[] = [];
    const seen = new Set<string>();

    for (const cat of categories) {
      logger.info({ category: cat.name, url: cat.url }, "Banifox: scraping category");
      const products = await scrapeCategory(cat.url, cat.name);
      for (const p of products) {
        if (!seen.has(p.url)) {
          seen.add(p.url);
          all.push(p);
        }
      }
      await delay(800);
    }

    logger.info({ count: all.length }, "Banifox: total products scraped");
    return all;
  },
};
