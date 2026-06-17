import { fetchHtml, parsePrice, delay } from "./utils.js";
import type { ScrapedProduct, StoreScraper } from "./types.js";
import { logger } from "../logger.js";

const BASE_URL = "https://www.pccompu.com.uy";

const CATEGORY_URLS = [
  { name: "Procesadores", url: `${BASE_URL}/catalogo/componentes/procesadores/` },
  { name: "Placas de Video", url: `${BASE_URL}/catalogo/componentes/tarjetas-de-video/` },
  { name: "Memorias RAM", url: `${BASE_URL}/catalogo/componentes/memoria-ram/` },
  { name: "Almacenamiento", url: `${BASE_URL}/catalogo/componentes/almacenamiento/` },
  { name: "Motherboards", url: `${BASE_URL}/catalogo/componentes/motherboard/` },
  { name: "Fuentes", url: `${BASE_URL}/catalogo/componentes/fuentes-ups-y-reguladores/` },
  { name: "Gabinetes", url: `${BASE_URL}/catalogo/componentes/gabinetes/` },
  { name: "Coolers", url: `${BASE_URL}/catalogo/componentes/refrigeracion-y-coolers/` },
  { name: "Computadoras", url: `${BASE_URL}/catalogo/computadoras/` },
  { name: "Monitores", url: `${BASE_URL}/catalogo/monitores/` },
  { name: "Perifericos", url: `${BASE_URL}/catalogo/perifericos/` },
  { name: "Accesorios", url: `${BASE_URL}/catalogo/accesorios/` },
  { name: "Conectividad", url: `${BASE_URL}/catalogo/conectividad/` },
  { name: "Impresion", url: `${BASE_URL}/catalogo/impresion/` },
  { name: "Sillas", url: `${BASE_URL}/catalogo/sillas-y-mobiliario/` },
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
      const url = page === 1 ? categoryUrl : `${categoryUrl}?pag=${page}`;
      const $ = await fetchHtml(url);

      const productEls = $("article.prod_item");
      if (productEls.length === 0) {
        hasMore = false;
        break;
      }

      productEls.each((_, el) => {
        const $el = $(el);

        const name = $el.find("span[itemprop='name']").first().text().trim();
        const href = $el.find("div.foto a[href*='/catalogo/']").first().attr("href") || "";
        const imgSrc =
          $el.find("div.foto img[itemprop='image']").first().attr("src") ||
          $el.find("div.foto img").first().attr("src") ||
          "";

        // Price is stored as a clean integer in the `content` attribute
        const priceContent = $el.find("span.pprecio[itemprop='price']").first().attr("content");
        const priceText = priceContent || $el.find("span.pprecio").first().text().trim();
        const price = parsePrice(priceText);

        const outOfStock = $el.find(".especiales .enstock").length === 0;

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

      // Stop if fewer products than a full page (no next page)
      if (productEls.length < 20) {
        hasMore = false;
      } else {
        page++;
        await delay(600);
      }
    } catch (err) {
      logger.warn({ err, categoryUrl, page }, "PCCompu: error scraping page");
      hasMore = false;
    }
  }

  return products;
}

export const pccompuScraper: StoreScraper = {
  storeSlug: "pccompu",
  async scrape(): Promise<ScrapedProduct[]> {
    const all: ScrapedProduct[] = [];
    const seen = new Set<string>();

    for (const cat of CATEGORY_URLS) {
      logger.info({ category: cat.name, url: cat.url }, "PCCompu: scraping category");
      const products = await scrapeCategory(cat.url, cat.name);
      for (const p of products) {
        if (!seen.has(p.url)) {
          seen.add(p.url);
          all.push(p);
        }
      }
      await delay(800);
    }

    logger.info({ count: all.length }, "PCCompu: total products scraped");
    return all;
  },
};
