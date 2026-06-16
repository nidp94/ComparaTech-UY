import { useGetScrapeStatus, getGetScrapeStatusQueryKey, useTriggerScrape } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Play, RotateCcw, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function Admin() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: status, isLoading } = useGetScrapeStatus({
    query: { 
      queryKey: getGetScrapeStatusQueryKey(),
      refetchInterval: (query) => {
        // Automatically poll if status is running
        return query.state.data?.status === 'running' ? 2000 : false;
      }
    }
  });

  const triggerScrape = useTriggerScrape();

  const handleTrigger = () => {
    triggerScrape.mutate({}, {
      onSuccess: () => {
        toast({
          title: "Scrape iniciado",
          description: "El proceso de recolección de precios ha comenzado.",
        });
        queryClient.invalidateQueries({ queryKey: getGetScrapeStatusQueryKey() });
      },
      onError: (error) => {
        toast({
          title: "Error",
          description: "No se pudo iniciar el scrape.",
          variant: "destructive",
        });
      }
    });
  };

  const isRunning = status?.status === 'running' || status?.status === 'pending';

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin: Control de Scrape</h1>
          <p className="text-muted-foreground">Ejecuta y monitorea la actualización de precios.</p>
        </div>
        <Button onClick={handleTrigger} disabled={isRunning || triggerScrape.isPending} size="lg">
          {isRunning || triggerScrape.isPending ? (
            <><RotateCcw className="mr-2 h-4 w-4 animate-spin" /> Procesando...</>
          ) : (
            <><Play className="mr-2 h-4 w-4" /> Iniciar Scrape Total</>
          )}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Estado Actual</CardTitle>
          <CardDescription>Resumen de la última ejecución del scraper</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="h-24 flex items-center justify-center text-muted-foreground">Cargando estado...</div>
          ) : !status ? (
            <div className="h-24 flex items-center justify-center text-muted-foreground">No hay información disponible.</div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Estado</p>
                  <Badge variant={status.status === 'completed' ? 'default' : status.status === 'failed' ? 'destructive' : 'secondary'} className="uppercase">
                    {status.status}
                  </Badge>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Inicio</p>
                  <p className="font-mono text-sm">{new Date(status.startedAt).toLocaleString()}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Fin</p>
                  <p className="font-mono text-sm">{status.completedAt ? new Date(status.completedAt).toLocaleString() : '-'}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Total Productos</p>
                  <p className="font-mono font-bold text-lg">{status.totalProducts || 0}</p>
                </div>
              </div>

              {status.errors && (
                <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-md text-destructive flex gap-3">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  <p className="text-sm whitespace-pre-wrap">{status.errors}</p>
                </div>
              )}

              <div className="border rounded-md">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>Tienda</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Productos Encontrados</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {status.storeResults?.length > 0 ? (
                      status.storeResults.map((result) => (
                        <TableRow key={result.storeId}>
                          <TableCell className="font-medium">{result.storeName}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {result.status === 'completed' && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                              {result.status === 'failed' && <AlertTriangle className="h-4 w-4 text-destructive" />}
                              {(result.status === 'running' || result.status === 'pending') && <Clock className="h-4 w-4 text-muted-foreground animate-pulse" />}
                              <span className="text-sm capitalize">{result.status}</span>
                            </div>
                            {result.error && <p className="text-xs text-destructive mt-1 max-w-md truncate">{result.error}</p>}
                          </TableCell>
                          <TableCell className="text-right font-mono">{result.productsFound || 0}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-6 text-muted-foreground">
                          No hay resultados de tiendas.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
