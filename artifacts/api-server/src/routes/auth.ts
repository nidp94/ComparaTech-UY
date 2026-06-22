import "express-session";
import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { adminUsersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { createHash } from "crypto";

declare module "express-session" {
  interface SessionData {
    userId: string;
    username: string;
  }
}

// Simple SHA-256 hash — no bcrypt dep needed for this project
function hashPassword(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const { username, password } = req.body ?? {};

  if (typeof username !== "string" || !username || typeof password !== "string" || !password) {
    res.status(400).json({ error: "Usuario y contraseña son requeridos" });
    return;
  }

  // 1. Try DB users first
  const dbUser = await db.query.adminUsersTable.findFirst({
    where: eq(adminUsersTable.username, username),
  });

  if (dbUser) {
    if (!dbUser.isActive) {
      res.status(401).json({ error: "Usuario inactivo" });
      return;
    }
    if (dbUser.passwordHash !== hashPassword(password)) {
      res.status(401).json({ error: "Usuario o contraseña incorrectos" });
      return;
    }
    req.session.userId = String(dbUser.id);
    req.session.username = dbUser.username;
    res.json({ user: { username: dbUser.username } });
    return;
  }

  // 2. Fall back to env-var admin (legacy)
  const adminUser = process.env["ADMIN_USERNAME"] ?? "admin";
  const adminPass = process.env["ADMIN_PASSWORD"] ?? "";

  if (!adminPass) {
    res.status(401).json({ error: "Usuario o contraseña incorrectos" });
    return;
  }

  if (username !== adminUser || password !== adminPass) {
    res.status(401).json({ error: "Usuario o contraseña incorrectos" });
    return;
  }

  req.session.userId = username;
  req.session.username = username;
  res.json({ user: { username } });
});

router.post("/auth/logout", (req, res): void => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ ok: true });
  });
});

router.get("/auth/me", (req, res): void => {
  if (req.session?.userId) {
    res.json({ username: req.session.username });
    return;
  }
  res.status(401).json({ error: "Not authenticated" });
});

export { hashPassword };
export default router;
