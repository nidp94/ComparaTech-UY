import { useState, useEffect } from "react";
import { useGetProduct, getGetProductQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { formatPrice } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Store, ExternalLink, Activity, CheckCircle2, XCircle, TrendingDown, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface PriceHistoryEntry {
  storeId: number;
  storeName: string;
  storeSlug: string;
  price: number;
  inStock: boolean;
  scrapedAt: string;
}

interface PriceHistoryResponse {
  history: PriceHistoryEntry[];
  allTimeMin: number | null;
}

// Palette for store lines
const LINE_COLORS = [
  "hsl(221, 83%, 53%)",
  "hsl(142, 71%, 45%)",
  "hsl(38, 92%, 50%)",
  "hsl(291, 64%, 42%)",
  "hsl(348, 83%, 47%)",
];

// Format date for x-axis
function fmtDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("es-UY", { day: "2-digit", month: "2-digit" });
}

// Custom tooltip
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-lg shadow-lg p-3 text-sm min-w-[160px]">
      <p className="font-medium text-muted-foreground mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex justify-between gap-4">
          <span style={{ color: p.color }} className="font-medium">{p.name}</span>
          <span className="font-mono font-bold">{formatPrice(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

function PriceHistoryChart({ productId, currentMin }: { productId: number; currentMin: number | null }) {
  const [data, setData] = useState<PriceHistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/products/${productId}/price-history`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [productId]);

  if (loading) {
    return <Skeleton className="h-[280px] w-full rounded-lg" />;
  }

  if (!data || data.history.length === 0) {
    return (
      <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm border rounded-lg bg-card">
        Todavía no hay historial de precios. Se irá acumulando con cada scrape.
      </div>
    );
  }

  // Check if current price equals the all-time minimum
  const isAllTimeLow =
    currentMin !== null &&
    data.allTimeMin !== null &&
    Math.abs(currentMin - data.allTimeMin) < 0.01;

  // Build chart data: one row per scrape date, columns per store
  const stores = Array.from(new Set(data.history.map((h) => h.storeName)));
  const dateMap: Record<string, Record<string, number>> = {};

  for (const entry of data.history) {
    const key = fmtDate(entry.scrapedAt);
    if (!dateMap[key]) dateMap[key] = {};
    // Keep the lowest price seen that day for this store
    if (dateMap[key][entry.storeName] === undefined || entry.price < dateMap[key][entry.storeName]) {
      dateMap[key][entry.storeName] = entry.price;
    }
  }

  const chartData = Object.entries(dateMap).map(([date, storeValues]) => ({
    date,
    ...storeValues,
  }));

  return (
    <div className="space-y-4">
      {/* Best price banner */}
      {isAllTimeLow && (
        <div className="flex items-start gap-3 p-4 rounded-lg border border-emerald-500/30 bg-emerald-500/8">
          <div className="mt-0.5 shrink-0 h-8 w-8 rounded-full bg-emerald-500/15 flex items-center justify-center">
            <Trophy className="h-4 w-4 text-emerald-500" />
          </div>
          <div>
            <p className="font-semibold text-emerald-600 dark:text-emerald-400">
              Mejor precio histórico
            </p>
            <p className="text-sm text-muted-foreground mt-0.5">
              El precio actual de <span className="font-mono font-semibold">{formatPrice(currentMin!)}</span> es el más bajo que registramos. Buen momento para comprarlo.
            </p>
          </div>
        </div>
      )}

      {/* All-time low info (not at low) */}
      {!isAllTimeLow && data.allTimeMin !== null && currentMin !== null && (
        <div className="flex items-center gap-3 p-3 rounded-lg border bg-card text-sm text-muted-foreground">
          <TrendingDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span>
            Precio mínimo histórico:{" "}
            <span className="font-mono font-semibold text-foreground">{formatPrice(data.allTimeMin)}</span>
            {" "}— el precio actual está{" "}
            <span className="font-semibold text-destructive">
              {(((currentMin - data.allTimeMin) / data.allTimeMin) * 100).toFixed(1)}% por encima
            </span>.
          </span>
        </div>
      )}

      {/* Chart */}
      <div className="bg-card border rounded-lg p-4">
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatPrice(v)}
              tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
              tickLine={false}
              axisLine={false}
              width={90}
            />
            <Tooltip content={<ChartTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
              iconType="circle"
              iconSize={8}
            />
            {stores.map((store, i) => (
              <Line
                key={store}
                type="monotone"
                dataKey={store}
                name={store}
                stroke={LINE_COLORS[i % LINE_COLORS.length]}
                strokeWidth={2}
                dot={{ r: 3, strokeWidth: 0 }}
                activeDot={{ r: 5, strokeWidth: 0 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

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

  const sortedListings = [...product.listings].sort((a, b) => a.price - b.price);
  const currentMin = sortedListings[0]?.price ?? null;

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      {/* Header */}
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

      {/* Price history chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Historial de Precios</CardTitle>
        </CardHeader>
        <CardContent>
          <PriceHistoryChart productId={productId} currentMin={currentMin} />
        </CardContent>
      </Card>

      {/* Price comparison table */}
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
