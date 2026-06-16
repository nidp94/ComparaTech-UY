import { useState } from "react";
import { useLocation } from "wouter";
import { useGetStatsSummary, getGetStatsSummaryQueryKey } from "@workspace/api-client-react";
import { ProductCard } from "@/components/product-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Box, Store, Layers, Activity, Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");

  const { data: stats, isLoading } = useGetStatsSummary({
    query: { queryKey: getGetStatsSummaryQueryKey() }
  });

  const handleSearch = () => {
    const q = searchQuery.trim();
    if (q) navigate(`/products?search=${encodeURIComponent(q)}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleSearch();
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-500">

      {/* Hero search */}
      <div className="flex flex-col items-center gap-6 py-12 text-center">
        <div className="space-y-2">
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            Compará precios de tecnología
          </h1>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            Buscá en {stats?.totalStores ?? 4} tiendas de Uruguay al mismo tiempo y encontrá el mejor precio.
          </p>
        </div>

        <div className="flex w-full max-w-xl gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" />
            <Input
              data-testid="input-hero-search"
              className="pl-10 h-12 text-base"
              placeholder="Buscar procesador, placa de video, notebook..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
            />
          </div>
          <Button
            data-testid="button-hero-search"
            size="lg"
            className="h-12 px-6 text-base"
            onClick={handleSearch}
            disabled={!searchQuery.trim()}
          >
            Buscar
          </Button>
        </div>

        <div className="flex flex-wrap justify-center gap-2 text-sm text-muted-foreground">
          {["Ryzen 7", "RTX 4070", "SSD NVMe", "Notebook gaming"].map((q) => (
            <button
              key={q}
              data-testid={`button-suggestion-${q}`}
              className="px-3 py-1 rounded-full border border-border hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
              onClick={() => {
                setSearchQuery(q);
                navigate(`/products?search=${encodeURIComponent(q)}`);
              }}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Productos Rastreados</CardTitle>
            <Box className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {isLoading ? <Skeleton className="h-8 w-20" /> : (stats?.totalProducts?.toLocaleString("es-UY") ?? 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tiendas Activas</CardTitle>
            <Store className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {isLoading ? <Skeleton className="h-8 w-16" /> : (stats?.totalStores ?? 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Categorías</CardTitle>
            <Layers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {isLoading ? <Skeleton className="h-8 w-16" /> : (stats?.totalCategories ?? 0)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Último Scrape</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold font-mono truncate">
              {isLoading ? <Skeleton className="h-8 w-32" /> : (
                stats?.lastScrapeAt
                  ? new Date(stats.lastScrapeAt).toLocaleString("es-UY")
                  : "N/A"
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Best deals */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">Destacados / Mejores Ofertas</h2>
          <Button variant="outline" size="sm" onClick={() => navigate("/products")} data-testid="link-ver-todos">
            Ver todos
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-[380px] w-full rounded-lg" />
            ))
          ) : stats?.cheapestProducts && stats.cheapestProducts.length > 0 ? (
            stats.cheapestProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))
          ) : (
            <div className="col-span-full py-12 text-center text-muted-foreground">
              <p className="text-lg font-medium mb-2">Todavía no hay productos cargados</p>
              <p className="text-sm mb-4">Andá a <strong>Admin &rarr; Scrape</strong> para obtener los precios de las tiendas.</p>
              <Button variant="outline" onClick={() => navigate("/admin/scrape")} data-testid="button-ir-admin">
                Ir a Admin
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
