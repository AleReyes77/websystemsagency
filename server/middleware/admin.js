// Autenticación del panel: token Bearer comparado en tiempo constante.
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s) => createHash("sha256").update(String(s)).digest();

export function soloAdmin(config) {
  const esperado = config.adminToken ? digest(config.adminToken) : null;

  return (req, res, next) => {
    if (!esperado) {
      return res.status(503).json({
        ok: false,
        error: "admin_desactivado",
        mensaje: "El panel está desactivado: define ADMIN_TOKEN en el servidor.",
      });
    }
    const [tipo, token] = (req.get("authorization") || "").split(" ");
    if (tipo !== "Bearer" || !token || !timingSafeEqual(digest(token), esperado)) {
      res.set("WWW-Authenticate", 'Bearer realm="admin"');
      return res.status(401).json({ ok: false, error: "no_autorizado", mensaje: "Token inválido." });
    }
    next();
  };
}
