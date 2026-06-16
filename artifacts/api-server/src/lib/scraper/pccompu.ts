import { fetchHtml, parsePrice, delay } from "./utils.js";
import type { ScrapedProduct, StoreScraper } from "./types.js";
import { logger } from "../logger.js";

const BASE_URL = "https://www.pccompu.com.uy";

const CATEGORY_URLS = [
  { name: "Procesadores AMD", url: `${BASE_URL}/catalogo/componentes/procesadores-amd/` },
  { name: "Procesadores Intel", url: `${BASE_URL}/catalogo/componentes/procesadores-intel/` },
  { name: "Memorias RAM PC", url: `${BASE_URL}/catalogo/componentes/memoria-ram/memorias-ram-para-pc/` },
  { name: "Memorias RAM Notebook", url: `${BASE_URL}/catalogo/componentes/memoria-ram/memoria-ram-para-notebooks/` },
  { name: "Discos Solidos SSD", url: `${BASE_URL}/catalogo/componentes/almacenamiento/discos-solidos-ssd-y-m2/` },
  { name: "Discos HDD", url: `${BASE_URL}/catalogo/componentes/almacenamiento/discos-duros-hdd/` },
  { name: "Placas de Video", url: `${BASE_URL}/catalogo/componentes/tarjetas-de-video/` },
  { name: "Motherboard AMD", url: `${BASE_URL}/catalogo/componentes/motherboard/motherboard-para-amd/` },
  { name: "Motherboard Intel", url: `${BASE_URL}/catalogo/componentes/motherboard/motherboard-para-intel/` },
  { name: "Fuentes PC", url: `${BASE_URL}/catalogo/componentes/fuentes-ups-y-reguladores/fuentes-para-pc/` },
  { name: "Gabinetes", url: `${BASE_URL}/catalogo/componentes/gabinetes/` },
  { name: "Coolers CPU", url: `${BASE_URL}/catalogo/componentes/refrigeracion-y-coolers/coolers-para-cpu/` },
  { name: "Computadoras", url: `${BASE_URL}/catalogo/computadoras/` },
  { name: "Notebooks Nuevas", url: `${BASE_URL}/catalogo/notebooks/notebooks-nuevas/` },
  { name: "Monitores", url: `${BASE_URL}/catalogo/monitores/` },
  { name: "Accesorios", url: `${BASE_URL}/catalogo/accesorios/` },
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

      const productEls = $("div.producto, article.producto, div[class*='producto-item'], div.item-producto");
      
      if (productEls.length === 0) {
        const allLinks = $("a[href*='/catalogo/'][href*='-']");
        if (allLinks.length > 0) {
          allLinks.each((_, el) => {
            const href = $(el).attr("href") || "";
            if (href.split("/").length > 5) {
              const name = $(el).text().trim() || $(el).find("img").attr("alt") || "";
              const imgSrc = $(el).find("img").first().attr("src") || "";
              if (name && href) {
                products.push({
                  name,
                  price: 0,
                  url: href.startsWith("http") ? href : `${BASE_URL}${href}`,
                  imageUrl: imgSrc ? (imgSrc.startsWith("http") ? imgSrc : `${BASE_URL}${imgSrc}`) : undefined,
                  categoryName,
                  inStock: true,
                });
              }
            }
          });
        }
        hasMore = false;
        break;
      }

      productEls.each((_, el) => {
        const $el = $(el);
        const name = $el.find("h2, h3, .nombre, .titulo, .pad15").first().text().trim()
          || $el.find("img").first().attr("alt") || "";
        const href = $el.find("a[href*='/catalogo/']").first().attr("href")
          || $el.closest("a[href*='/catalogo/']").attr("href") || "";
        const imgSrc = $el.find("img").first().attr("src") || "";
        const priceText = $el.find(".precio, .price, [class*='precio']").first().text().trim();
        const outOfStock = $el.find(".agotado, .sin-stock, .no-disponible").length > 0;

        const price = priceText ? parsePrice(priceText) : null;
        if (name && href) {
          products.push({
            name,
            price: price && price > 0 ? price : 0,
            url: href.startsWith("http") ? href : `${BASE_URL}${href}`,
            imageUrl: imgSrc ? (imgSrc.startsWith("http") ? imgSrc : `${BASE_URL}${imgSrc}`) : undefined,
            categoryName,
            inStock: !outOfStock,
          });
        }
      });

      const hasNext = $("a[href*='pag='], .siguiente, a.next").length > 0;
      hasMore = hasNext;
      page++;
      await delay(600);
    } catch (err) {
      logger.warn({ err, categoryUrl, page }, "PCCompu: error scraping page");
      hasMore = false;
    }
  }

  return products.filter((p) => p.name.length > 0);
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
          if (p.price > 0) all.push(p);
        }
      }
      await delay(800);
    }

    logger.info({ count: all.length }, "PCCompu: total products scraped");
    return all;
  },
};
