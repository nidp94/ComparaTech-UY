import "express-session";
import { Router, type IRouter } from "express";

declare module "express-session" {
  interface SessionData {
    userId: string;
    username: string;
  }
}

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const { username, password } = req.body ?? {};

  if (typeof username !== "string" || !username || typeof password !== "string" || !password) {
    res.status(400).json({ error: "Usuario y contraseña son requeridos" });
    return;
  }

  const adminUser = process.env["ADMIN_USERNAME"] ?? "admin";
  const adminPass = process.env["ADMIN_PASSWORD"] ?? "";

  if (!adminPass) {
    res.status(500).json({ error: "Contraseña de admin no configurada. Establecé la variable ADMIN_PASSWORD." });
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

export default router;
