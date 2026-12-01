// Rutas del panel de administración. Todas, menos /acceso y /sesion, exigen una sesión válida.
import { randomBytes } from "node:crypto";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import express from "express";
import { filasCsv } from "../lib/csv.js";
import { ESTADOS, PLAZOS, PRESUPUESTOS, SERVICIOS } from "../lib/catalogo.js";
import { erroresPorCampo, esquemaActualizacion, esquemaFiltros, esquemaId, esquemaSesion } from "../lib/esquemas.js";
import { crearRespaldo } from "../lib/respaldos.js";
import { verificarTotp } from "../lib/totp.js";
import { panelNoDisponible, soloAdmin, tokenCorrecto } from "../middleware/admin.js";

export function rutasAdmin({ config, db, solicitudes, errores, sesiones, registro, limites }) {
  const router = express.Router();
  // Último intervalo de 30 s cuyo código ya se usó: un código robado no sirve dos veces
  let ultimoPasoUsado = -1;

  router.use(limites.accesoAdmin);
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  const invalido = (res, error) =>
    res.status(400).json({ ok: false, error: "validacion", mensaje: "Revisa los datos.", campos: erroresPorCampo(error) });

  const noAutorizado = (res, error, mensaje) => {
    res.set("WWW-Authenticate", 'Bearer realm="admin"');
    return res.status(401).json({ ok: false, error, mensaje });
  };

  // ---------- Entrar y salir ----------

  // Le dice al formulario de acceso si debe pedir el código de 6 dígitos
  router.get("/acceso", (_req, res) => {
    const bloqueo = panelNoDisponible(config);
    res.json({ disponible: !bloqueo, dosPasos: Boolean(config.totpSecreto), ...(bloqueo ? { mensaje: bloqueo.mensaje } : {}) });
  });

  router.post("/sesion", express.json({ limit: "2kb" }), (req, res) => {
    const bloqueo = panelNoDisponible(config);
    if (bloqueo) return res.status(503).json({ ok: false, ...bloqueo });

    const datos = esquemaSesion.safeParse(req.body ?? {});
    if (!datos.success || !tokenCorrecto(config, datos.data.token)) {
      registro.aviso("intento fallido de entrar al panel", { id: req.id });
      return noAutorizado(res, "no_autorizado", "Token inválido.");
    }

    if (config.totpSecreto) {
      if (!datos.data.codigo) {
        return noAutorizado(res, "falta_codigo", "Escribe el código de 6 dígitos de tu app de autenticación.");
      }
      const paso = verificarTotp(config.totpSecreto, datos.data.codigo);
      if (paso === null || paso <= ultimoPasoUsado) {
        registro.aviso("código de verificación incorrecto en el panel", { id: req.id });
        return noAutorizado(res, "codigo_invalido", "El código no es válido o ya se usó. Espera el siguiente.");
      }
      ultimoPasoUsado = paso;
    }

    const sesion = sesiones.abrir();
    registro.aviso("sesión del panel abierta", { id: req.id });
    res.json({ ok: true, sesion: sesion.llave, vence: sesion.vence });
  });

  router.use(soloAdmin(config, sesiones));

  router.delete("/sesion", (req, res) => {
    if (req.sesionAdmin) sesiones.cerrar(req.sesionAdmin);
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
    res.json({ ...solicitudes.estadisticas(), errores: errores.contar() });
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
    res.json({ datos: errores.listar(100) });
  });

  // "Marcar como revisados": se vacía la lista
  router.delete("/errores", (req, res) => {
    errores.borrarTodo();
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
