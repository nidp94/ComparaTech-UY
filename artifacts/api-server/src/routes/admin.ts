import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { storesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router: IRouter = Router();

router.get("/admin/stores", requireAuth, async (_req, res): Promise<void> => {
  const stores = await db
    .select()
    .from(storesTable)
    .orderBy(storesTable.id);

  res.json(
    stores.map((s) => ({
      id: s.id,
      name: s.name,
      url: s.url,
      slug: s.slug,
      logoUrl: s.logoUrl ?? null,
      productCount: s.productCount,
      lastScrapedAt: s.lastScrapedAt ? s.lastScrapedAt.toISOString() : null,
      createdAt: s.createdAt.toISOString(),
    }))
  );
});

router.post("/admin/stores", requireAuth, async (req, res): Promise<void> => {
  const { name, url, slug } = req.body ?? {};

  if (typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "El nombre es requerido" });
    return;
  }
  if (typeof url !== "string" || !url.startsWith("http")) {
    res.status(400).json({ error: "La URL es requerida y debe comenzar con http" });
    return;
  }
  if (typeof slug !== "string" || !/^[a-z0-9-]+$/.test(slug)) {
    res.status(400).json({ error: "El slug es requerido (solo letras minúsculas, números y guiones)" });
    return;
  }

  try {
    const [store] = await db
      .insert(storesTable)
      .values({ name: name.trim(), url: url.trim(), slug: slug.trim() })
      .returning();

    res.status(201).json({
      id: store.id,
      name: store.name,
      url: store.url,
      slug: store.slug,
      logoUrl: store.logoUrl ?? null,
      productCount: store.productCount,
      lastScrapedAt: null,
      createdAt: store.createdAt.toISOString(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("unique") || msg.includes("duplicate")) {
      res.status(409).json({ error: "Ya existe una tienda con ese slug" });
    } else {
      res.status(500).json({ error: "Error al crear la tienda" });
    }
  }
});

router.patch("/admin/stores/:id", requireAuth, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "ID inválido" });
    return;
  }

  const updates: { name?: string; url?: string } = {};
  const { name, url } = req.body ?? {};

  if (typeof name === "string" && name.trim()) updates.name = name.trim();
  if (typeof url === "string" && url.trim()) updates.url = url.trim();

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "Sin campos para actualizar" });
    return;
  }

  const [updated] = await db
    .update(storesTable)
    .set(updates)
    .where(eq(storesTable.id, id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Tienda no encontrada" });
    return;
  }

  res.json({
    id: updated.id,
    name: updated.name,
    url: updated.url,
    slug: updated.slug,
    logoUrl: updated.logoUrl ?? null,
    productCount: updated.productCount,
    lastScrapedAt: updated.lastScrapedAt ? updated.lastScrapedAt.toISOString() : null,
    createdAt: updated.createdAt.toISOString(),
  });
});

router.delete("/admin/stores/:id", requireAuth, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "ID inválido" });
    return;
  }

  const [deleted] = await db
    .delete(storesTable)
    .where(eq(storesTable.id, id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Tienda no encontrada" });
    return;
  }

  res.status(204).send();
});

export default router;
