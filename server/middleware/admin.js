// Autenticación del panel. Se entra con POST /api/admin/sesion (token + código de verificación en dos pasos)
// y después cada petición lleva la llave de sesión como "Authorization: Bearer <llave>".
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s) => createHash("sha256").update(String(s)).digest();

// Compara el token en tiempo constante (no delata cuántos caracteres acertó)
export function tokenCorrecto(config, token) {
  if (!config.adminToken || typeof token !== "string" || !token) return false;
  return timingSafeEqual(digest(token), digest(config.adminToken));
}

// Motivo por el que el panel no se puede usar, o null si está disponible
export function panelNoDisponible(config) {
  if (!config.adminToken) {
    return { error: "admin_desactivado", mensaje: "El panel está desactivado: define ADMIN_TOKEN en el servidor." };
  }
  if (config.exige2fa && !config.totpSecreto) {
    return {
      error: "falta_2fa",
      mensaje: "Por seguridad, el panel exige verificación en dos pasos: define ADMIN_TOTP_SECRET (npm run 2fa).",
    };
  }
  return null;
}

export function soloAdmin(config, sesiones) {
  return (req, res, next) => {
    const bloqueo = panelNoDisponible(config);
    if (bloqueo) return res.status(503).json({ ok: false, ...bloqueo });

    const [tipo, llave] = (req.get("authorization") || "").split(" ");
    if (tipo === "Bearer" && llave) {
      if (sesiones.valida(llave)) {
        req.sesionAdmin = llave;
        return next();
      }
      // Sin verificación en dos pasos (solo fuera de producción) también vale el token directo
      if (!config.totpSecreto && tokenCorrecto(config, llave)) return next();
    }
    res.set("WWW-Authenticate", 'Bearer realm="admin"');
    return res.status(401).json({ ok: false, error: "no_autorizado", mensaje: "Token inválido o sesión vencida." });
  };
}
