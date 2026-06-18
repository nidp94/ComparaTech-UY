import { Link, useLocation } from "wouter";
import { Search, Database, Store, LayoutGrid, Activity, BarChart2 } from "lucide-react";
import { Input } from "./ui/input";
import { useState } from "react";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const [search, setSearch] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (search.trim()) {
      setLocation(`/products?search=${encodeURIComponent(search.trim())}`);
    }
  };

  const navItems = [
    { href: "/", label: "Inicio", icon: BarChart2 },
    { href: "/products", label: "Catálogo", icon: LayoutGrid },
    { href: "/compare", label: "Comparar", icon: Activity },
    { href: "/stores", label: "Tiendas", icon: Store },
    { href: "/admin/scrape", label: "Admin", icon: Database },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-14 items-center px-4 gap-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg text-primary tracking-tight">
            <Activity className="h-5 w-5" />
            ComparaTech UY
          </Link>

          <nav className="flex items-center gap-4 text-sm font-medium text-muted-foreground flex-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 hover:text-primary transition-colors ${
                  location === item.href ? "text-foreground" : ""
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            ))}
          </nav>

          <form onSubmit={handleSearch} className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Buscar productos..."
              className="w-full bg-background pl-9 md:w-[300px] lg:w-[300px]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </form>
        </div>
      </header>
      <main className="flex-1 container mx-auto p-4 md:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}
