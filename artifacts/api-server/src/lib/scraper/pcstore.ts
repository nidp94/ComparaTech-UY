import { fetchHtml, parsePrice, delay } from "./utils.js";
import type { ScrapedProduct, StoreScraper } from "./types.js";
import { logger } from "../logger.js";

const BASE_URL = "https://pcstore.com.uy";

const CATEGORY_URLS = [
  { name: "Procesadores", url: `${BASE_URL}/componentes/procesadores` },
  { name: "Placas de Video", url: `${BASE_URL}/componentes/placas-de-video` },
  { name: "Memorias RAM", url: `${BASE_URL}/componentes/memorias-ram` },
  { name: "Motherboards", url: `${BASE_URL}/componentes/motherboards` },
  { name: "Discos Solidos", url: `${BASE_URL}/componentes/discos-solidos-ssd` },
  { name: "Discos HDD", url: `${BASE_URL}/componentes/discos-duros-hdd` },
  { name: "Fuentes de Alimentacion", url: `${BASE_URL}/componentes/fuentes-de-alimentacion` },
  { name: "Gabinetes", url: `${BASE_URL}/componentes/gabinetes` },
  { name: "Coolers", url: `${BASE_URL}/componentes/coolers` },
  { name: "Notebooks", url: `${BASE_URL}/notebooks` },
  { name: "Monitores", url: `${BASE_URL}/monitores` },
  { name: "Perifericos", url: `${BASE_URL}/perifericos` },
  { name: "Audio y Video", url: `${BASE_URL}/audio-y-video` },
  { name: "Accesorios", url: `${BASE_URL}/accesorios` },
];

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
        const name = $el.find("h3.product-title a, h2.product-title a").first().text().trim();
        const href = $el.find("div.img-product-container a, h3.product-title a").first().attr("href") || "";
        const imgSrc = $el.find("img[data-src]").first().attr("data-src") || $el.find("img").first().attr("src") || "";
        const priceText = $el.find(".product-price .price, .item-price, [class*='price'] .price, .price-product").first().text().trim();
        const oldPriceText = $el.find(".old-price .price, .price-old, del .price").first().text().trim();
        const outOfStock = $el.find(".out-of-stock, .sin-stock, .agotado").length > 0;

        const price = parsePrice(priceText);
        if (name && href && price && price > 0) {
          products.push({
            name,
            price,
            originalPrice: oldPriceText ? parsePrice(oldPriceText) ?? undefined : undefined,
            url: href.startsWith("http") ? href : `${BASE_URL}${href}`,
            imageUrl: imgSrc.startsWith("http") ? imgSrc : imgSrc ? `${BASE_URL}${imgSrc}` : undefined,
            categoryName,
            inStock: !outOfStock,
          });
        }
      });

      const hasNext = $(".pagination .page-item:last-child:not(.disabled) a, .pagination a[aria-label='Siguiente']").length > 0;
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

async function getCategories(): Promise<{ name: string; url: string }[]> {
  try {
    const $ = await fetchHtml(`${BASE_URL}/catalogo`);
    const categories = new Map<string, string>();
    const seen = new Set<string>();

    $("a[href]").each((_, el) => {
      const href = $(el).attr("href") || "";
      const name = $(el).text().trim();
      if (
        href.startsWith("https://pcstore.com.uy/") &&
        name.length > 2 &&
        !href.includes("/assets/") &&
        !href.includes("?") &&
        !href.match(/\/[A-Z]/) &&
        href.split("/").length >= 4 &&
        !seen.has(href)
      ) {
        const path = href.replace("https://pcstore.com.uy/", "");
        if (path && !path.includes("/") === false || path.split("/").length === 2) {
          seen.add(href);
          categories.set(href, name);
        }
      }
    });

    const result = Array.from(categories.entries()).map(([url, name]) => ({ url, name }));
    return result.length > 3 ? result : CATEGORY_URLS;
  } catch (err) {
    logger.warn({ err }, "PCStore: failed to get categories, using defaults");
    return CATEGORY_URLS;
  }
}

export const pcstoreScraper: StoreScraper = {
  storeSlug: "pcstore",
  async scrape(): Promise<ScrapedProduct[]> {
    const categories = CATEGORY_URLS;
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
