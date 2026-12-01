// Rutas públicas: estado del servicio, opciones del formulario y envío de solicitudes de cotización.
import { createHash, randomUUID } from "node:crypto";
import express from "express";
import { PLAZOS, PRESUPUESTOS, SERVICIOS, etiqueta } from "../lib/catalogo.js";
import { erroresPorCampo, esquemaErrorCliente, esquemaSolicitud } from "../lib/esquemas.js";

const VENTANA_DUPLICADOS_MS = 10 * 60_000;
const MENSAJE_OK = "¡Listo! Recibimos tu solicitud y te responderemos pronto.";

// Mensajes con muchos enlaces casi siempre son spam: se guardan marcados para revisarlos
const pareceSpam = (texto) => (texto.match(/https?:\/\/|www\./gi) || []).length > 3;

export function rutasPublicas({ config, db, solicitudes, errores, correo, registro, limites }) {
  const router = express.Router();
  const hashIp = (ip) => (ip ? createHash("sha256").update(config.salIp + ip).digest("hex").slice(0, 32) : null);

  const enlaceWhatsapp = (s) =>
    `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(
      `Hola, soy ${s.nombre}. Acabo de enviar una solicitud de ${etiqueta(SERVICIOS, s.servicio).toLowerCase()} (ref. ${s.id.slice(0, 8)}).`
    )}`;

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

  router.get("/servicios", limites.general, (_req, res) => {
    res.set("Cache-Control", "public, max-age=3600");
    res.json({ servicios: SERVICIOS, presupuestos: PRESUPUESTOS, plazos: PLAZOS });
  });

  router.post("/contacto", limites.contacto, express.json({ limit: "16kb" }), async (req, res) => {
    if (!req.is("application/json")) {
      return res.status(415).json({ ok: false, error: "tipo_no_soportado", mensaje: "Envía los datos como JSON." });
    }

    const resultado = esquemaSolicitud.safeParse(req.body ?? {});
    if (!resultado.success) {
      return res.status(400).json({
        ok: false,
        error: "validacion",
        mensaje: "Revisa los campos marcados.",
        campos: erroresPorCampo(resultado.error),
      });
    }
    const datos = resultado.data;

    // Bots: se les responde como si todo saliera bien, pero no se guarda nada
    const demasiadoRapido = datos.abiertoEn && Date.now() - datos.abiertoEn < 3000;
    if (datos.sitio_web || demasiadoRapido) {
      registro.aviso("solicitud descartada por antispam", { id: req.id, motivo: datos.sitio_web ? "trampa" : "rapidez" });
      return res.status(201).json({ ok: true, id: randomUUID(), mensaje: MENSAJE_OK });
    }

    const ipHash = hashIp(req.ip);
    const duplicada = solicitudes.buscarDuplicada(ipHash, datos.mensaje, VENTANA_DUPLICADOS_MS);
    if (duplicada) {
      const s = solicitudes.obtener(duplicada);
      return res.status(200).json({ ok: true, id: s.id, duplicada: true, mensaje: MENSAJE_OK, whatsapp: enlaceWhatsapp(s) });
    }

    const estado = pareceSpam(datos.mensaje) ? "spam" : "nueva";
    const solicitud = solicitudes.crear(datos, { ipHash, agente: req.get("user-agent"), estado });
    registro.info("solicitud creada", { id: req.id, solicitud: solicitud.id, servicio: solicitud.servicio, estado });

    // El aviso por correo no hace esperar a la persona; si falla, queda registrado
    if (estado === "nueva") {
      correo.notificarSolicitud(solicitud).catch((error) =>
        registro.error("no se pudo enviar el aviso por correo", { solicitud: solicitud.id, error })
      );
    }

    res.status(201).json({ ok: true, id: solicitud.id, mensaje: MENSAJE_OK, whatsapp: enlaceWhatsapp(solicitud) });
  });

  // Errores de JavaScript en el navegador de los visitantes (los envía js/vigia.js).
  // Siempre responde 204: quien reporta no necesita saber nada más.
  router.post("/errores", limites.errores, express.json({ limit: "4kb", type: ["application/json", "text/plain"] }), (req, res) => {
    const datos = esquemaErrorCliente.safeParse(req.body ?? {});
    if (datos.success) {
      const d = datos.data;
      const { nuevo } = errores.registrar({
        origen: "navegador",
        mensaje: d.mensaje,
        detalle: [d.fuente ? `${d.fuente}:${d.linea ?? 0}:${d.columna ?? 0}` : "", d.pila || ""].filter(Boolean).join("\n"),
        pagina: d.pagina || "",
        navegador: req.get("user-agent") || "",
      });
      if (nuevo) {
        registro.aviso("error nuevo en el navegador", { id: req.id, mensaje: d.mensaje.slice(0, 120) });
        correo.notificarError?.({ origen: "navegador", mensaje: d.mensaje, pagina: d.pagina }).catch(() => {});
      }
    }
    res.status(204).end();
  });

  return router;
}
