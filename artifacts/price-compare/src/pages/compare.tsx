import { useCompareProducts, getCompareProductsQueryKey, useListStores, getListStoresQueryKey } from "@workspace/api-client-react";
import { useSearch, Link } from "wouter";
import { useMemo } from "react";
import { formatPrice } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Activity, PlusCircle, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function Compare() {
  const searchString = useSearch();
  const searchParams = useMemo(() => new URLSearchParams(searchString), [searchString]);
  const ids = searchParams.get("ids") || "";

  const { data: products, isLoading } = useCompareProducts(
    { ids },
    { query: { queryKey: getCompareProductsQueryKey({ ids }), enabled: !!ids } }
  );

  const { data: stores } = useListStores({
    query: { queryKey: getListStoresQueryKey() }
  });

  if (!ids) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center border rounded-lg bg-card border-dashed">
        <Activity className="h-12 w-12 text-muted-foreground mb-4" />
        <h2 className="text-xl font-bold mb-2">No hay productos seleccionados</h2>
        <p className="text-muted-foreground mb-4">Selecciona productos desde el catálogo para compararlos lado a lado.</p>
        <Button asChild>
          <Link href="/products">Ir al Catálogo</Link>
        </Button>
      </div>
    );
  }

  if (isLoading || !stores) {
    return <Skeleton className="h-[500px] w-full rounded-lg" />;
  }

  if (!products || products.length === 0) {
    return <Alert><AlertTitle>Error</AlertTitle><AlertDescription>No se pudieron cargar los productos a comparar.</AlertDescription></Alert>;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Comparativa de Productos</h1>
        <Button variant="outline" asChild>
          <Link href="/products">
            <PlusCircle className="mr-2 h-4 w-4" /> Añadir producto
          </Link>
        </Button>
      </div>

      <div className="overflow-x-auto border rounded-lg bg-card">
        <Table className="w-full min-w-[800px]">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[200px] bg-muted/50 border-r">Característica</TableHead>
              {products.map(p => (
                <TableHead key={p.id} className="min-w-[250px] align-top p-4 border-r last:border-r-0">
                  <div className="flex flex-col items-center text-center gap-3">
                    <div className="h-32 w-32 bg-white rounded flex items-center justify-center p-2 border">
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt={p.name} className="max-h-full object-contain mix-blend-multiply" />
                      ) : (
                        <span className="text-xs text-muted-foreground">Sin Imagen</span>
                      )}
                    </div>
                    <Link href={`/product/${p.id}`} className="font-bold text-primary hover:underline line-clamp-2">
                      {p.name}
                    </Link>
                    <Badge variant="secondary" className="font-mono text-xs">{p.categoryName}</Badge>
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className="font-medium bg-muted/50 border-r uppercase text-xs tracking-wider">Mejor Precio</TableCell>
              {products.map(p => {
                const minPrice = p.listings.length > 0 ? Math.min(...p.listings.map(l => l.price)) : null;
                return (
                  <TableCell key={p.id} className="text-center font-mono font-bold text-lg border-r last:border-r-0">
                    {formatPrice(minPrice)}
                  </TableCell>
                );
              })}
            </TableRow>
            
            {/* Store rows */}
            {stores.map(store => {
              // Check if any product has this store
              const hasStore = products.some(p => p.listings.some(l => l.storeId === store.id));
              if (!hasStore) return null;

              return (
                <TableRow key={store.id}>
                  <TableCell className="font-medium bg-muted/50 border-r text-sm">
                    {store.name}
                  </TableCell>
                  {products.map(p => {
                    const listing = p.listings.find(l => l.storeId === store.id);
                    return (
                      <TableCell key={p.id} className="text-center border-r last:border-r-0">
                        {listing ? (
                          <div className="flex flex-col items-center gap-1">
                            <span className="font-mono font-bold">{formatPrice(listing.price)}</span>
                            {listing.inStock ? (
                              <Badge variant="outline" className="text-[10px] h-4 px-1 border-emerald-500/20 text-emerald-500">Stock</Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] h-4 px-1 border-destructive/20 text-destructive">Agotado</Badge>
                            )}
                            <a href={listing.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline mt-1">
                              Ver en tienda
                            </a>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
