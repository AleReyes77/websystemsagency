// Rutas del panel de administración (requieren el token de ADMIN_TOKEN).
import express from "express";
import { filasCsv } from "../lib/csv.js";
import { ESTADOS, PLAZOS, PRESUPUESTOS, SERVICIOS } from "../lib/catalogo.js";
import { erroresPorCampo, esquemaActualizacion, esquemaFiltros, esquemaId } from "../lib/esquemas.js";
import { soloAdmin } from "../middleware/admin.js";

export function rutasAdmin({ config, solicitudes, registro, limites }) {
  const router = express.Router();

  router.use(limites.accesoAdmin, soloAdmin(config));
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  const invalido = (res, error) =>
    res.status(400).json({ ok: false, error: "validacion", mensaje: "Revisa los datos.", campos: erroresPorCampo(error) });

  // Valida el :id antes de tocar la base de datos
  router.param("id", (req, res, next, id) => {
    if (!esquemaId.safeParse(id).success) return res.status(404).json({ ok: false, error: "no_encontrada" });
    next();
  });

  router.get("/catalogo", (_req, res) => {
    res.json({ estados: ESTADOS, servicios: SERVICIOS, presupuestos: PRESUPUESTOS, plazos: PLAZOS });
  });

  router.get("/estadisticas", (_req, res) => {
    res.json(solicitudes.estadisticas());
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

  return router;
}
