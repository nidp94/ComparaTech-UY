import { useListProducts, getListProductsQueryKey, useListCategories, getListCategoriesQueryKey, useListStores, getListStoresQueryKey } from "@workspace/api-client-react";
import { ProductCard } from "@/components/product-card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useSearch } from "wouter";
import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";

export default function Products() {
  const searchString = useSearch();
  const searchParams = useMemo(() => new URLSearchParams(searchString), [searchString]);

  const initialSearch = searchParams.get("search") || undefined;

  const [search, setSearch] = useState<string | undefined>(initialSearch);
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [store, setStore] = useState<string | undefined>(undefined);
  const [sortBy, setSortBy] = useState<"minPrice" | "name" | "priceCount" | undefined>(undefined);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const limit = 20;

  const { data, isLoading } = useListProducts(
    { search, category, store, sortBy, sortOrder, page, limit },
    { query: { queryKey: getListProductsQueryKey({ search, category, store, sortBy, sortOrder, page, limit }) } }
  );

  const { data: categories } = useListCategories({
    query: { queryKey: getListCategoriesQueryKey() },
  });

  const { data: stores } = useListStores({
    query: { queryKey: getListStoresQueryKey() },
  });

  const resetPage = () => setPage(1);

  return (
    <div className="flex flex-col md:flex-row gap-6 animate-in fade-in duration-500">
      <aside className="w-full md:w-64 flex flex-col gap-6 shrink-0">
        <div className="space-y-2">
          <h3 className="font-semibold tracking-tight text-sm uppercase text-muted-foreground">Buscar</h3>
          <Input
            placeholder="Buscar..."
            value={search || ""}
            onChange={(e) => { setSearch(e.target.value || undefined); resetPage(); }}
            className="w-full font-mono text-sm"
          />
        </div>

        <div className="space-y-2">
          <h3 className="font-semibold tracking-tight text-sm uppercase text-muted-foreground">Tienda</h3>
          <Select
            value={store || "all"}
            onValueChange={(v) => { setStore(v === "all" ? undefined : v); resetPage(); }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Todas las tiendas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las tiendas</SelectItem>
              {stores?.map((s) => (
                <SelectItem key={s.slug} value={s.slug}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <h3 className="font-semibold tracking-tight text-sm uppercase text-muted-foreground">Categoría</h3>
          <Select
            value={category || "all"}
            onValueChange={(v) => { setCategory(v === "all" ? undefined : v); resetPage(); }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Todas las categorías" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las categorías</SelectItem>
              {categories?.map((c) => (
                <SelectItem key={c.slug} value={c.slug}>
                  {c.name} ({c.productCount})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <h3 className="font-semibold tracking-tight text-sm uppercase text-muted-foreground">Ordenar por</h3>
          <Select
            value={`${sortBy || "name"}-${sortOrder}`}
            onValueChange={(v) => {
              const [sb, so] = v.split("-");
              setSortBy(sb as "minPrice" | "name" | "priceCount");
              setSortOrder(so as "asc" | "desc");
              resetPage();
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Orden" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name-asc">Nombre (A-Z)</SelectItem>
              <SelectItem value="name-desc">Nombre (Z-A)</SelectItem>
              <SelectItem value="minPrice-asc">Menor Precio</SelectItem>
              <SelectItem value="minPrice-desc">Mayor Precio</SelectItem>
              <SelectItem value="priceCount-desc">Más Tiendas</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {(search || store || category) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setSearch(undefined); setStore(undefined); setCategory(undefined); resetPage(); }}
            className="text-muted-foreground"
          >
            Limpiar filtros
          </Button>
        )}
      </aside>

      <div className="flex-1 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Catálogo de Productos</h2>
          <span className="text-sm text-muted-foreground font-mono">
            {data ? `${data.total.toLocaleString("es-UY")} resultados` : "Cargando..."}
          </span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-[380px] w-full rounded-lg" />
            ))}
          </div>
        ) : data?.products.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center border rounded-lg bg-card border-dashed">
            <h3 className="text-lg font-bold mb-2">No se encontraron productos</h3>
            <p className="text-muted-foreground text-sm">Prueba ajustando los filtros o el término de búsqueda.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {data?.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {data && data.total > limit && (
          <div className="flex justify-center gap-2 mt-6">
            <Button variant="outline" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
              Anterior
            </Button>
            <span className="flex items-center px-4 font-mono text-sm">
              Página {page} de {Math.ceil(data.total / limit)}
            </span>
            <Button variant="outline" disabled={page >= Math.ceil(data.total / limit)} onClick={() => setPage((p) => p + 1)}>
              Siguiente
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
