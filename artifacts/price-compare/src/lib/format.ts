export function formatPrice(price: number | null | undefined): string {
  if (price == null) return "N/A";
  return `$ ${Math.round(price).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}
