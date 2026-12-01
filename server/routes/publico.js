// Rutas públicas: estado del servicio, opciones del formulario, envío de solicitudes de cotización
// y reportes de errores del navegador. Solo traducen HTTP; las reglas viven en servicios/.
import express from "express";
import { PLAZOS, PRESUPUESTOS, SERVICIOS } from "../lib/catalogo.js";
import { erroresPorCampo, esquemaErrorCliente, esquemaSolicitud } from "../lib/esquemas.js";

const MENSAJE_OK = "¡Listo! Recibimos tu solicitud y te responderemos pronto.";

export function rutasPublicas({ config, db, servicioSolicitudes, monitoreo, correo, registro, limites }) {
  const router = express.Router();

  router.get("/salud", (_req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      db.prepare("SELECT 1").get();
      res.json({
        estado: "ok",
        version: config.version,
        entorno: config.entorno,
        tiempoActivo: Math.round(process.uptime()),
        baseDeDatos: "ok",
        correo: correo.activo ? "activo" : "desactivado",
      });
    } catch (error) {
      registro.error("salud: base de datos no responde", { error });
      res.status(503).json({ estado: "error", baseDeDatos: "error" });
    }
  });

  router.get("/servicios", (_req, res) => {
    res.set("Cache-Control", "public, max-age=3600");
    res.json({ servicios: SERVICIOS, presupuestos: PRESUPUESTOS, plazos: PLAZOS });
  });

  router.post("/contacto", limites.contacto, express.json({ limit: "16kb" }), (req, res) => {
    if (!req.is("application/json")) {
      return res.status(415).json({ ok: false, error: "tipo_no_soportado", mensaje: "Envía los datos como JSON." });
    }
    const validacion = esquemaSolicitud.safeParse(req.body ?? {});
    if (!validacion.success) {
      return res.status(400).json({
        ok: false,
        error: "validacion",
        mensaje: "Revisa los campos marcados.",
        campos: erroresPorCampo(validacion.error),
      });
    }

    const r = servicioSolicitudes.recibir(validacion.data, { ip: req.ip, agente: req.get("user-agent"), idPeticion: req.id });
    if (r.resultado === "descartada") return res.status(201).json({ ok: true, id: r.id, mensaje: MENSAJE_OK });
    if (r.resultado === "duplicada") return res.status(200).json({ ok: true, id: r.id, duplicada: true, mensaje: MENSAJE_OK, whatsapp: r.whatsapp });
    res.status(201).json({ ok: true, id: r.id, mensaje: MENSAJE_OK, whatsapp: r.whatsapp });
  });

  // Errores de JavaScript en el navegador de los visitantes (los envía js/vigia.js).
  // Siempre responde 204: quien reporta no necesita saber nada más.
  router.post("/errores", limites.errores, express.json({ limit: "4kb", type: ["application/json", "text/plain"] }), (req, res) => {
    const datos = esquemaErrorCliente.safeParse(req.body ?? {});
    if (datos.success) {
      const d = datos.data;
      monitoreo.reportar(
        {
          origen: "navegador",
          mensaje: d.mensaje,
          detalle: [d.fuente ? `${d.fuente}:${d.linea ?? 0}:${d.columna ?? 0}` : "", d.pila || ""].filter(Boolean).join("\n"),
          pagina: d.pagina || "",
          navegador: req.get("user-agent") || "",
        },
        { idPeticion: req.id }
      );
    }
    res.status(204).end();
  });

  return router;
}
