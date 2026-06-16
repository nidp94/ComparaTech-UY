import { useListStores, getListStoresQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Store as StoreIcon, ExternalLink, Clock, Box } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Stores() {
  const { data: stores, isLoading } = useListStores({
    query: { queryKey: getListStoresQueryKey() }
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[200px] w-full rounded-lg" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Tiendas Rastreadas</h1>
        <p className="text-muted-foreground">Directorio de comercios uruguayos que monitoreamos constantemente.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {stores?.map((store) => (
          <Card key={store.id} className="flex flex-col">
            <CardHeader className="flex flex-row items-center gap-4 pb-4">
              <div className="h-12 w-12 rounded bg-muted flex items-center justify-center overflow-hidden border">
                {store.logoUrl ? (
                  <img src={store.logoUrl} alt={store.name} className="object-cover w-full h-full mix-blend-multiply" />
                ) : (
                  <StoreIcon className="h-6 w-6 text-muted-foreground" />
                )}
              </div>
              <div className="flex flex-col">
                <CardTitle className="text-lg">{store.name}</CardTitle>
                <a href={store.url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline flex items-center">
                  {new URL(store.url).hostname.replace('www.', '')}
                  <ExternalLink className="ml-1 h-3 w-3" />
                </a>
              </div>
            </CardHeader>
            <CardContent className="mt-auto space-y-4">
              <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted-foreground uppercase flex items-center gap-1">
                    <Box className="h-3 w-3" />
                    Productos
                  </span>
                  <span className="font-mono text-lg font-bold">{store.productCount}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted-foreground uppercase flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Último Scan
                  </span>
                  <span className="font-mono text-xs text-foreground mt-1">
                    {store.lastScrapedAt ? new Date(store.lastScrapedAt).toLocaleDateString() : 'Nunca'}
                  </span>
                </div>
              </div>
              <Button className="w-full" variant="outline" asChild>
                <a href={store.url} target="_blank" rel="noopener noreferrer">Visitar Tienda</a>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
