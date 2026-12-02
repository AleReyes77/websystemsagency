// Rutas del panel de administración: solo traducen HTTP; las reglas viven en servicios/ y repositorios/.
// Todas, menos /acceso y /sesion, exigen una sesión válida.
import { randomBytes } from "node:crypto";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import express from "express";
import { filasCsv } from "../lib/csv.js";
import { ESTADOS, PLAZOS, PRESUPUESTOS, SERVICIOS } from "../lib/catalogo.js";
import { erroresPorCampo, esquemaActualizacion, esquemaFiltros, esquemaId, esquemaSesion } from "../lib/esquemas.js";
import { crearRespaldo } from "../lib/respaldos.js";
import { opcionesCookie, soloAdmin, vieneDelMismoSitio } from "../middleware/admin.js";

export function rutasAdmin({ config, db, solicitudes, acceso, monitoreo, registro, limites }) {
  const router = express.Router();

  router.use(limites.accesoAdmin);
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  const invalido = (res, error) =>
    res.status(400).json({ ok: false, error: "validacion", mensaje: "Revisa los datos.", campos: erroresPorCampo(error) });

  // ---------- Entrar y salir ----------

  // Le dice al formulario de acceso si debe pedir el código de 6 dígitos
  router.get("/acceso", (_req, res) => {
    const bloqueo = acceso.noDisponible();
    res.json({ disponible: !bloqueo, dosPasos: acceso.usaDosPasos(), ...(bloqueo ? { mensaje: bloqueo.mensaje } : {}) });
  });

  router.post("/sesion", express.json({ limit: "2kb" }), (req, res) => {
    if (!vieneDelMismoSitio(req, config)) {
      return res.status(403).json({ ok: false, error: "origen_no_permitido", mensaje: "Solo se puede entrar desde el panel." });
    }
    const datos = esquemaSesion.safeParse(req.body ?? {});
    const r = acceso.iniciarSesion(datos.success ? datos.data : {}, { idPeticion: req.id });
    if (!r.ok) {
      if (r.estado === 401) res.set("WWW-Authenticate", 'Bearer realm="admin"');
      return res.status(r.estado).json({ ok: false, error: r.error, mensaje: r.mensaje });
    }
    // La llave nunca viaja en el cuerpo: solo en la cookie, que JavaScript no puede leer
    res.cookie(config.sesion.cookie, r.sesion.llave, opcionesCookie(config, r.sesion.maxAgeMs));
    res.json({ ok: true, vence: r.sesion.vence });
  });

  router.use(soloAdmin(config, acceso));

  router.delete("/sesion", (req, res) => {
    if (req.sesionAdmin) acceso.cerrarSesion(req.sesionAdmin);
    res.clearCookie(config.sesion.cookie, opcionesCookie(config));
    res.status(204).end();
  });

  // Valida el :id antes de tocar la base de datos
  router.param("id", (req, res, next, id) => {
    if (!esquemaId.safeParse(id).success) return res.status(404).json({ ok: false, error: "no_encontrada" });
    next();
  });

  // ---------- Solicitudes ----------

  router.get("/catalogo", (_req, res) => {
    res.json({ estados: ESTADOS, servicios: SERVICIOS, presupuestos: PRESUPUESTOS, plazos: PLAZOS });
  });

  router.get("/estadisticas", (_req, res) => {
    res.json({ ...solicitudes.estadisticas(), errores: monitoreo.contar() });
  });

  router.get("/solicitudes", (req, res) => {
    const filtros = esquemaFiltros.safeParse(req.query);
    if (!filtros.success) return invalido(res, filtros.error);
    res.json(solicitudes.listar(filtros.data));
  });

  router.get("/exportar", (req, res) => {
    const filtros = esquemaFiltros.safeParse(req.query);
    if (!filtros.success) return invalido(res, filtros.error);
    const fecha = new Date().toISOString().slice(0, 10);
    res.set("Content-Type", "text/csv; charset=utf-8");
    res.set("Content-Disposition", `attachment; filename="solicitudes-${fecha}.csv"`);
    for (const fila of filasCsv(solicitudes.recorrer(filtros.data))) res.write(fila);
    res.end();
    registro.info("exportación CSV", { id: req.id });
  });

  router.get("/solicitudes/:id", (req, res) => {
    const solicitud = solicitudes.obtenerConHistorial(req.params.id);
    if (!solicitud) return res.status(404).json({ ok: false, error: "no_encontrada" });
    res.json(solicitud);
  });

  router.patch("/solicitudes/:id", express.json({ limit: "16kb" }), (req, res) => {
    const cambios = esquemaActualizacion.safeParse(req.body ?? {});
    if (!cambios.success) return invalido(res, cambios.error);
    const solicitud = solicitudes.actualizar(req.params.id, cambios.data);
    if (!solicitud) return res.status(404).json({ ok: false, error: "no_encontrada" });
    registro.info("solicitud actualizada", { id: req.id, solicitud: solicitud.id, estado: solicitud.estado });
    res.json(solicitud);
  });

  // Borrado definitivo (por ejemplo, si un cliente pide que se eliminen sus datos)
  router.delete("/solicitudes/:id", (req, res) => {
    if (!solicitudes.eliminar(req.params.id)) return res.status(404).json({ ok: false, error: "no_encontrada" });
    registro.aviso("solicitud eliminada", { id: req.id, solicitud: req.params.id });
    res.status(204).end();
  });

  // ---------- Errores del sitio ----------

  router.get("/errores", (_req, res) => {
    res.json({ datos: monitoreo.listar(100) });
  });

  // "Marcar como revisados": se vacía la lista
  router.delete("/errores", (req, res) => {
    monitoreo.marcarRevisados();
    registro.info("errores marcados como revisados", { id: req.id });
    res.status(204).end();
  });

  // ---------- Respaldo para guardar fuera del servidor ----------

  router.get("/respaldo", (req, res, next) => {
    try {
      mkdirSync(config.respaldos.carpeta, { recursive: true });
      const temporal = join(config.respaldos.carpeta, `descarga-${randomBytes(8).toString("hex")}.db`);
      crearRespaldo(db, temporal);
      const fecha = new Date().toISOString().slice(0, 10);
      registro.aviso("respaldo descargado desde el panel", { id: req.id });
      res.download(temporal, `websystemsagency-${fecha}.db`, () => rmSync(temporal, { force: true }));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
