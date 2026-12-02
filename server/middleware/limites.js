// Límites de peticiones por IP para frenar abuso y ataques de fuerza bruta.
import { rateLimit } from "express-rate-limit";

const respuesta = (mensaje) => (_req, res) => res.status(429).json({ ok: false, error: "demasiadas_peticiones", mensaje });

export function limitesDeLaApi(config) {
  return {
    // Todo el sitio (páginas, imágenes y API): frena bots y ataques de saturación sencillos.
    // Una visita normal hace unas 60 peticiones; el límite por defecto es 600 por minuto.
    global: rateLimit({
      windowMs: 60_000,
      limit: config.limiteGlobal,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: (_req, res) => res.status(429).type("text").send("Demasiadas peticiones. Espera un momento."),
    }),
    // Formulario de cotización: pocas por IP en la ventana configurada (por defecto 5 cada 15 min)
    contacto: rateLimit({
      windowMs: config.limiteContacto.ventanaMs,
      limit: config.limiteContacto.maximo,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: respuesta("Ya recibimos varias solicitudes desde tu conexión. Intenta más tarde o escríbenos por WhatsApp."),
    }),
    // API pública en general
    general: rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: respuesta("Demasiadas peticiones. Espera un momento."),
    }),
    // Reportes de errores del navegador: suficientes para enterarse, no para llenar la base de datos
    errores: rateLimit({
      windowMs: 15 * 60_000,
      limit: 20,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: (_req, res) => res.status(204).end(),
    }),
    // Intentos fallidos de entrar al panel: solo cuentan los que no se autorizan
    accesoAdmin: rateLimit({
      windowMs: 15 * 60_000,
      limit: 10,
      skipSuccessfulRequests: true,
      requestWasSuccessful: (_req, res) => res.statusCode !== 401,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: respuesta("Demasiados intentos fallidos. Espera 15 minutos."),
    }),
  };
}
