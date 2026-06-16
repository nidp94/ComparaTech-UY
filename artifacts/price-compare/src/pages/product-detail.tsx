import { useGetProduct, getGetProductQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { formatPrice } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Store, ExternalLink, Activity, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const productId = parseInt(id, 10);

  const { data: product, isLoading } = useGetProduct(productId, {
    query: { queryKey: getGetProductQueryKey(productId), enabled: !isNaN(productId) }
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-[200px] w-full rounded-lg" />
        <Skeleton className="h-[400px] w-full rounded-lg" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="p-12 text-center text-muted-foreground border rounded-lg bg-card">
        Producto no encontrado.
      </div>
    );
  }

  // Sort listings by price
  const sortedListings = [...product.listings].sort((a, b) => a.price - b.price);

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row gap-8 items-start bg-card border rounded-lg p-6 shadow-sm">
        <div className="w-full md:w-1/3 aspect-square bg-white border rounded-md flex items-center justify-center p-4">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} className="object-contain w-full h-full mix-blend-multiply" />
          ) : (
            <div className="text-muted-foreground">Sin Imagen</div>
          )}
        </div>
        
        <div className="w-full md:w-2/3 space-y-4">
          <Badge className="font-mono">{product.categoryName}</Badge>
          <h1 className="text-3xl font-bold tracking-tight">{product.name}</h1>
          
          <div className="grid grid-cols-2 gap-4 py-4 border-y border-dashed">
            <div>
              <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider mb-1">Mejor Precio</p>
              <p className="text-3xl font-bold text-primary font-mono tracking-tight">
                {sortedListings[0] ? formatPrice(sortedListings[0].price) : 'N/A'}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider mb-1">Disponibilidad</p>
              <p className="text-lg font-medium text-foreground">
                En {product.listings.length} tiendas
              </p>
            </div>
          </div>
          
          <div className="pt-2">
            <Button variant="outline" asChild>
              <a href={`/compare?ids=${product.id}`}>
                <Activity className="mr-2 h-4 w-4" /> Comparar con otros
              </a>
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold tracking-tight border-b pb-2">Comparativa de Precios</h2>
        <div className="border rounded-md bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-[200px]">Tienda</TableHead>
                <TableHead>Precio</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedListings.map((listing, index) => (
                <TableRow key={listing.storeId} className={index === 0 ? "bg-primary/5" : ""}>
                  <TableCell className="font-medium flex items-center gap-2">
                    <Store className="h-4 w-4 text-muted-foreground" />
                    {listing.storeName}
                  </TableCell>
                  <TableCell>
                    <span className="font-mono font-bold text-lg">
                      {formatPrice(listing.price)}
                    </span>
                    {listing.originalPrice && listing.originalPrice > listing.price && (
                      <span className="ml-2 text-xs line-through text-muted-foreground font-mono">
                        {formatPrice(listing.originalPrice)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {listing.inStock ? (
                      <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> En stock
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20">
                        <XCircle className="mr-1 h-3 w-3" /> Sin stock
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="secondary" size="sm" asChild>
                      <a href={listing.url} target="_blank" rel="noopener noreferrer">
                        Ver Oferta <ExternalLink className="ml-2 h-3 w-3" />
                      </a>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
