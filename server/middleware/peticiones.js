// Identificador por petición (cabecera X-Request-Id) y registro de cada respuesta de la API.
import { randomUUID } from "node:crypto";

export function registrarPeticiones(registro) {
  return (req, res, next) => {
    const entrante = req.get("x-request-id");
    req.id = entrante && /^[\w-]{8,64}$/.test(entrante) ? entrante : randomUUID();
    res.set("X-Request-Id", req.id);
    const inicio = process.hrtime.bigint();

    res.on("finish", () => {
      const ms = Number(process.hrtime.bigint() - inicio) / 1e6;
      const esApi = req.path.startsWith("/api/");
      const nivel = res.statusCode >= 500 ? "error" : esApi ? "info" : "debug";
      registro[nivel]("petición", {
        id: req.id,
        metodo: req.method,
        ruta: req.path, // sin query string: no registra datos personales
        estado: res.statusCode,
        ms: Math.round(ms * 10) / 10,
      });
    });
    next();
  };
}

// CORS solo para los orígenes configurados (por si el sitio se publica en otro dominio que la API)
export function cors(origenesPermitidos) {
  const permitidos = new Set(origenesPermitidos);
  return (req, res, next) => {
    const origen = req.get("origin");
    if (origen && permitidos.has(origen)) {
      res.set("Access-Control-Allow-Origin", origen);
      res.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.set("Access-Control-Max-Age", "600");
    }
    res.vary("Origin");
    if (req.method === "OPTIONS") return res.sendStatus(origen && permitidos.has(origen) ? 204 : 403);
    next();
  };
}
