import { useEffect, useState, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useGetScrapeStatus, getGetScrapeStatusQueryKey, useTriggerScrape } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Play, RotateCcw, AlertTriangle, CheckCircle2, Clock, LogOut, Plus, Pencil, Trash2, X, Check, Loader2, ExternalLink } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

interface AdminStore {
  id: number;
  name: string;
  url: string;
  slug: string;
  productCount: number;
  lastScrapedAt: string | null;
  createdAt: string;
}

function useAdminStores() {
  const [stores, setStores] = useState<AdminStore[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch_ = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/stores", { credentials: "include" });
      if (res.ok) setStores(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetch_(); }, [fetch_]);

  return { stores, loading, refetch: fetch_ };
}

function ScrapePanel() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: status, isLoading } = useGetScrapeStatus({
    query: {
      queryKey: getGetScrapeStatusQueryKey(),
      refetchInterval: (query) =>
        query.state.data?.status === "running" ? 2000 : false,
    },
  });

  const triggerScrape = useTriggerScrape();

  const handleTrigger = () => {
    triggerScrape.mutate(
      {},
      {
        onSuccess: () => {
          toast({ title: "Scrape iniciado", description: "El proceso de recolección de precios ha comenzado." });
          queryClient.invalidateQueries({ queryKey: getGetScrapeStatusQueryKey() });
        },
        onError: () => {
          toast({ title: "Error", description: "No se pudo iniciar el scrape.", variant: "destructive" });
        },
      }
    );
  };

  const isRunning = status?.status === "running" || status?.status === "pending";

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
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
                  <Badge variant={status.status === "completed" ? "default" : status.status === "failed" ? "destructive" : "secondary"} className="uppercase">
                    {status.status}
                  </Badge>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Inicio</p>
                  <p className="font-mono text-sm">{new Date(status.startedAt).toLocaleString("es-UY")}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground">Fin</p>
                  <p className="font-mono text-sm">{status.completedAt ? new Date(status.completedAt).toLocaleString("es-UY") : "-"}</p>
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
                      <TableHead className="text-right">Productos</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {status.storeResults?.length > 0 ? (
                      status.storeResults.map((result) => (
                        <TableRow key={result.storeId}>
                          <TableCell className="font-medium">{result.storeName}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {result.status === "completed" && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                              {result.status === "failed" && <AlertTriangle className="h-4 w-4 text-destructive" />}
                              {(result.status === "running" || result.status === "pending") && <Clock className="h-4 w-4 text-muted-foreground animate-pulse" />}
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

function StoresPanel() {
  const { toast } = useToast();
  const { stores, loading, refetch } = useAdminStores();
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [addForm, setAddForm] = useState({ name: "", url: "", slug: "" });
  const [editForm, setEditForm] = useState({ name: "", url: "" });

  const autoSlug = (name: string) =>
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(addForm),
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: "Tienda agregada", description: `${data.name} fue agregada correctamente.` });
        setAddForm({ name: "", url: "", slug: "" });
        setShowAddForm(false);
        refetch();
      } else {
        toast({ title: "Error", description: data.error ?? "No se pudo agregar la tienda.", variant: "destructive" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (store: AdminStore) => {
    setEditingId(store.id);
    setEditForm({ name: store.name, url: store.url });
  };

  const handleEdit = async (id: number) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/stores/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (res.ok) {
        toast({ title: "Tienda actualizada" });
        setEditingId(null);
        refetch();
      } else {
        toast({ title: "Error", description: data.error ?? "No se pudo actualizar.", variant: "destructive" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (store: AdminStore) => {
    if (!confirm(`¿Eliminar "${store.name}"? Esta acción no se puede deshacer.`)) return;
    const res = await fetch(`/api/admin/stores/${store.id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) {
      toast({ title: "Tienda eliminada" });
      refetch();
    } else {
      toast({ title: "Error", description: "No se pudo eliminar la tienda.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={() => setShowAddForm((v) => !v)} variant={showAddForm ? "outline" : "default"}>
          {showAddForm ? <><X className="mr-2 h-4 w-4" /> Cancelar</> : <><Plus className="mr-2 h-4 w-4" /> Agregar Tienda</>}
        </Button>
      </div>

      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Nueva Tienda</CardTitle>
            <CardDescription>
              Después de agregar la tienda, un desarrollador debe crear el scraper correspondiente para activar la recolección de precios.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <Label htmlFor="add-name">Nombre</Label>
                <Input
                  id="add-name"
                  value={addForm.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setAddForm((f) => ({ ...f, name, slug: autoSlug(name) }));
                  }}
                  placeholder="Mi Tienda Tech"
                  required
                  disabled={submitting}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="add-url">URL</Label>
                <Input
                  id="add-url"
                  type="url"
                  value={addForm.url}
                  onChange={(e) => setAddForm((f) => ({ ...f, url: e.target.value }))}
                  placeholder="https://mitienda.com.uy"
                  required
                  disabled={submitting}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="add-slug">Slug (ID único)</Label>
                <Input
                  id="add-slug"
                  value={addForm.slug}
                  onChange={(e) => setAddForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))}
                  placeholder="mi-tienda-tech"
                  required
                  disabled={submitting}
                  pattern="[a-z0-9-]+"
                />
              </div>
              <div className="md:col-span-3 flex justify-end">
                <Button type="submit" disabled={submitting}>
                  {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Guardando...</> : "Guardar Tienda"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Tiendas Registradas</CardTitle>
          <CardDescription>Todas las tiendas configuradas en el sistema</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Nombre</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead className="text-right">Productos</TableHead>
                  <TableHead>Último Scrape</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stores.map((store) => (
                  <TableRow key={store.id}>
                    <TableCell>
                      {editingId === store.id ? (
                        <Input
                          value={editForm.name}
                          onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                          className="h-8 text-sm"
                          disabled={submitting}
                        />
                      ) : (
                        <div>
                          <p className="font-medium">{store.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">{store.slug}</p>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {editingId === store.id ? (
                        <Input
                          type="url"
                          value={editForm.url}
                          onChange={(e) => setEditForm((f) => ({ ...f, url: e.target.value }))}
                          className="h-8 text-sm"
                          disabled={submitting}
                        />
                      ) : (
                        <a href={store.url} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline flex items-center gap-1 max-w-[200px] truncate">
                          {store.url} <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono">{store.productCount.toLocaleString("es-UY")}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {store.lastScrapedAt ? new Date(store.lastScrapedAt).toLocaleString("es-UY") : "Nunca"}
                    </TableCell>
                    <TableCell className="text-right">
                      {editingId === store.id ? (
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600" onClick={() => handleEdit(store.id)} disabled={submitting}>
                            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                          </Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditingId(null)} disabled={submitting}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => startEdit(store)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDelete(store)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function Admin() {
  const [, navigate] = useLocation();
  const { user, isLoading: authLoading, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate("/admin/login");
    }
  }, [authLoading, isAuthenticated, navigate]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Panel de Administración</h1>
          <p className="text-muted-foreground text-sm">Logueado como <span className="font-medium text-foreground">{user?.username}</span></p>
        </div>
        <Button variant="outline" onClick={() => { logout(); navigate("/"); }}>
          <LogOut className="mr-2 h-4 w-4" /> Cerrar sesión
        </Button>
      </div>

      <Tabs defaultValue="scrape">
        <TabsList className="grid w-full grid-cols-2 max-w-xs">
          <TabsTrigger value="scrape">Scrape</TabsTrigger>
          <TabsTrigger value="stores">Tiendas</TabsTrigger>
        </TabsList>

        <TabsContent value="scrape" className="mt-6">
          <ScrapePanel />
        </TabsContent>

        <TabsContent value="stores" className="mt-6">
          <StoresPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
