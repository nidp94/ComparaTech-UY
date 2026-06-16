import { Product } from "@workspace/api-client-react";
import { Link } from "wouter";
import { formatPrice } from "@/lib/format";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Store, TrendingDown } from "lucide-react";

export function ProductCard({ product }: { product: Product }) {
  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm hover:shadow-md transition-all">
      <Link href={`/product/${product.id}`} className="block flex-1 p-4">
        <div className="aspect-square relative mb-4 overflow-hidden rounded-md bg-muted flex items-center justify-center">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="object-contain w-full h-full mix-blend-multiply group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <span className="text-muted-foreground text-sm font-medium">Sin imagen</span>
          )}
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Badge variant="secondary" className="text-xs font-mono">
              {product.categoryName}
            </Badge>
            <span className="text-xs text-muted-foreground font-mono">
              {product.listingCount} tienda{product.listingCount !== 1 ? 's' : ''}
            </span>
          </div>
          <h3 className="font-semibold leading-tight line-clamp-2 mt-2 group-hover:text-primary transition-colors">
            {product.name}
          </h3>
        </div>
      </Link>
      
      <div className="p-4 pt-0 mt-auto flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground font-medium flex items-center gap-1">
              <TrendingDown className="h-3 w-3" />
              Mejor precio
            </p>
            <p className="text-lg font-bold text-foreground font-mono tracking-tight">
              {formatPrice(product.minPrice)}
            </p>
          </div>
          {product.bestStoreName && (
            <div className="text-right">
              <p className="text-xs text-muted-foreground font-medium flex items-center justify-end gap-1">
                <Store className="h-3 w-3" />
                En
              </p>
              <p className="text-sm font-medium text-foreground truncate max-w-[120px]">
                {product.bestStoreName}
              </p>
            </div>
          )}
        </div>
        
        <div className="flex gap-2">
          <Link href={`/product/${product.id}`} className="flex-1">
            <Button variant="outline" className="w-full text-xs h-8">
              Ver detalle
            </Button>
          </Link>
          <Link href={`/compare?ids=${product.id}`} className="flex-1">
            <Button variant="secondary" className="w-full text-xs h-8">
              Comparar
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
