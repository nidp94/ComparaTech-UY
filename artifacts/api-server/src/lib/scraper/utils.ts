import axios from "axios";
import * as cheerio from "cheerio";

export async function fetchHtml(url: string): Promise<cheerio.CheerioAPI> {
  const response = await axios.get(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "es-UY,es;q=0.9,en;q=0.8",
    },
    timeout: 30000,
  });
  return cheerio.load(response.data);
}

/**
 * Parses a price string that may use Spanish (dot=thousands, comma=decimal)
 * or English (comma=thousands, dot=decimal) number formatting.
 *
 * Examples:
 *   "142,00"    → 142      (comma = decimal)
 *   "1.420,00"  → 1420     (dot = thousands, comma = decimal)
 *   "1,402"     → 1402     (comma = thousands, 3 digits after)
 *   "1,420.00"  → 1420     (comma = thousands, dot = decimal)
 *   "499"       → 499
 *   "USD 499"   → 499
 */
export function parsePrice(priceStr: string): number | null {
  if (!priceStr) return null;

  const raw = priceStr.replace(/[^\d,\.]/g, "");
  if (!raw || !/\d/.test(raw)) return null;

  const hasDot = raw.includes(".");
  const hasComma = raw.includes(",");

  let normalized: string;

  if (hasDot && hasComma) {
    const lastDot = raw.lastIndexOf(".");
    const lastComma = raw.lastIndexOf(",");
    if (lastDot > lastComma) {
      // "1,420.00" — comma=thousands, dot=decimal
      normalized = raw.replace(/,/g, "");
    } else {
      // "1.420,00" — dot=thousands, comma=decimal
      normalized = raw.replace(/\./g, "").replace(",", ".");
    }
  } else if (hasComma) {
    const parts = raw.split(",");
    if (parts.length === 2 && parts[1].length === 3) {
      // "1,402" — comma is thousands separator
      normalized = raw.replace(",", "");
    } else {
      // "142,00" — comma is decimal separator
      normalized = raw.replace(",", ".");
    }
  } else if (hasDot) {
    const parts = raw.split(".");
    if (parts.length > 2) {
      // "1.234.567" — all dots are thousands separators
      normalized = parts.join("");
    } else if (parts.length === 2 && parts[1].length === 3) {
      // "1.402" — dot is thousands separator (Spanish)
      normalized = parts.join("");
    } else {
      // "142.00" or "1.5" — dot is decimal
      normalized = raw;
    }
  } else {
    normalized = raw;
  }

  const num = parseFloat(normalized);
  return isNaN(num) ? null : num;
}

export function normalizeProductName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
