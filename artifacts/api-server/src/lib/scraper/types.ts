export interface ScrapedProduct {
  name: string;
  price: number;
  originalPrice?: number;
  url: string;
  imageUrl?: string;
  categoryName: string;
  inStock: boolean;
}

export interface StoreScraper {
  storeSlug: string;
  scrape(): Promise<ScrapedProduct[]>;
}
