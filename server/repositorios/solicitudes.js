// Acceso a datos de las solicitudes de cotización (consultas preparadas, sin SQL armado con texto del usuario).
import { randomUUID } from "node:crypto";

const COLUMNAS =
  "id, creada_en, actualizada_en, nombre, abrir(email) AS email, abrir(whatsapp) AS whatsapp, empresa, servicio, presupuesto, plazo, mensaje, origen, estado, notas";

// Convierte una fila de SQLite a un objeto con nombres de la API
function aSolicitud(fila) {
  if (!fila) return null;
  return {
    id: fila.id,
    creadaEn: fila.creada_en,
    actualizadaEn: fila.actualizada_en,
    nombre: fila.nombre,
    email: fila.email,
    whatsapp: fila.whatsapp,
    empresa: fila.empresa,
    servicio: fila.servicio,
    presupuesto: fila.presupuesto,
    plazo: fila.plazo,
    mensaje: fila.mensaje,
    origen: fila.origen,
    estado: fila.estado,
    notas: fila.notas,
  };
}

// Escapa % y _ para que la búsqueda los tome como texto normal
const patronLike = (q) => `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

export function crearRepositorioSolicitudes(db, reloj = () => new Date()) {
  const sql = {
    insertar: db.prepare(`
      INSERT INTO solicitudes (id, creada_en, actualizada_en, nombre, email, whatsapp, empresa, servicio,
                               presupuesto, plazo, mensaje, origen, estado, ip_hash, agente)
      VALUES (:id, :ahora, :ahora, :nombre, cerrar(:email), cerrar(:whatsapp), :empresa, :servicio,
              :presupuesto, :plazo, :mensaje, :origen, :estado, :ipHash, :agente)`),
    porId: db.prepare(`SELECT ${COLUMNAS} FROM solicitudes WHERE id = ?`),
    duplicada: db.prepare(`
      SELECT id FROM solicitudes
      WHERE ip_hash = ? AND mensaje = ? AND creada_en >= ?
      ORDER BY creada_en DESC LIMIT 1`),
    historial: db.prepare("SELECT fecha, accion, detalle FROM historial WHERE solicitud_id = ? ORDER BY id"),
    agregarHistorial: db.prepare("INSERT INTO historial (solicitud_id, fecha, accion, detalle) VALUES (?, ?, ?, ?)"),
    eliminar: db.prepare("DELETE FROM solicitudes WHERE id = ?"),
    porEstado: db.prepare("SELECT estado, COUNT(*) AS n FROM solicitudes GROUP BY estado"),
    porServicio: db.prepare("SELECT servicio, COUNT(*) AS n FROM solicitudes WHERE estado != 'spam' GROUP BY servicio"),
    desde: db.prepare("SELECT COUNT(*) AS n FROM solicitudes WHERE creada_en >= ? AND estado != 'spam'"),
    ultima: db.prepare("SELECT MAX(creada_en) AS fecha FROM solicitudes WHERE estado != 'spam'"),
  };

  const ahora = () => reloj().toISOString();

  function crear(datos, { ipHash = null, agente = null, estado = "nueva" } = {}) {
    const id = randomUUID();
    const momento = ahora();
    db.exec("BEGIN");
    try {
      sql.insertar.run({
        id,
        ahora: momento,
        nombre: datos.nombre,
        email: datos.email ?? null,
        whatsapp: datos.whatsapp ?? null,
        empresa: datos.empresa ?? null,
        servicio: datos.servicio,
        presupuesto: datos.presupuesto ?? null,
        plazo: datos.plazo ?? null,
        mensaje: datos.mensaje,
        origen: datos.origen ?? null,
        estado,
        ipHash,
        agente: agente ? agente.slice(0, 300) : null,
      });
      sql.agregarHistorial.run(id, momento, "creada", estado === "spam" ? "Marcada como spam automáticamente" : "");
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    return obtener(id);
  }

  function obtener(id) {
    return aSolicitud(sql.porId.get(id));
  }

  function obtenerConHistorial(id) {
    const solicitud = obtener(id);
    if (!solicitud) return null;
    return { ...solicitud, historial: sql.historial.all(id) };
  }

  function buscarDuplicada(ipHash, mensaje, ventanaMs) {
    if (!ipHash) return null;
    const desde = new Date(reloj().getTime() - ventanaMs).toISOString();
    return sql.duplicada.get(ipHash, mensaje, desde)?.id ?? null;
  }

  function listar({ estado, q, pagina = 1, porPagina = 20 } = {}) {
    const condiciones = [];
    const parametros = [];
    if (estado) {
      condiciones.push("estado = ?");
      parametros.push(estado);
    }
    if (q) {
      condiciones.push(
        "(nombre LIKE ? ESCAPE '\\' OR abrir(email) LIKE ? ESCAPE '\\' OR empresa LIKE ? ESCAPE '\\' OR mensaje LIKE ? ESCAPE '\\' OR abrir(whatsapp) LIKE ? ESCAPE '\\')"
      );
      const patron = patronLike(q);
      parametros.push(patron, patron, patron, patron, patron);
    }
    const donde = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";
    const total = db.prepare(`SELECT COUNT(*) AS n FROM solicitudes ${donde}`).get(...parametros).n;
    const filas = db
      .prepare(`SELECT ${COLUMNAS} FROM solicitudes ${donde} ORDER BY creada_en DESC LIMIT ? OFFSET ?`)
      .all(...parametros, porPagina, (pagina - 1) * porPagina);
    return {
      datos: filas.map(aSolicitud),
      pagina,
      porPagina,
      total,
      paginas: Math.max(1, Math.ceil(total / porPagina)),
    };
  }

  // Todas las que cumplen el filtro (para exportar), por lotes para no cargar todo de una vez
  function* recorrer(filtros = {}) {
    let pagina = 1;
    while (true) {
      const lote = listar({ ...filtros, pagina, porPagina: 100 });
      yield* lote.datos;
      if (pagina >= lote.paginas) return;
      pagina++;
    }
  }

  function actualizar(id, { estado, notas }) {
    const actual = obtener(id);
    if (!actual) return null;
    const momento = ahora();
    const cambios = [];
    const valores = [];
    if (estado !== undefined && estado !== actual.estado) {
      cambios.push("estado = ?");
      valores.push(estado);
    }
    if (notas !== undefined && notas !== actual.notas) {
      cambios.push("notas = ?");
      valores.push(notas);
    }
    if (!cambios.length) return obtenerConHistorial(id);

    db.exec("BEGIN");
    try {
      db.prepare(`UPDATE solicitudes SET ${cambios.join(", ")}, actualizada_en = ? WHERE id = ?`).run(...valores, momento, id);
      if (estado !== undefined && estado !== actual.estado) {
        sql.agregarHistorial.run(id, momento, "estado", `${actual.estado} → ${estado}`);
      }
      if (notas !== undefined && notas !== actual.notas) {
        sql.agregarHistorial.run(id, momento, "notas", "Notas actualizadas");
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    return obtenerConHistorial(id);
  }

  function eliminar(id) {
    return sql.eliminar.run(id).changes > 0;
  }

  function estadisticas() {
    const porEstado = Object.fromEntries(sql.porEstado.all().map((f) => [f.estado, f.n]));
    const porServicio = Object.fromEntries(sql.porServicio.all().map((f) => [f.servicio, f.n]));
    const hace30 = new Date(reloj().getTime() - 30 * 86_400_000).toISOString();
    const total = Object.entries(porEstado).reduce((s, [e, n]) => (e === "spam" ? s : s + n), 0);
    return {
      total,
      porEstado,
      porServicio,
      ultimos30Dias: sql.desde.get(hace30).n,
      ultimaSolicitud: sql.ultima.get().fecha,
    };
  }

  return { crear, obtener, obtenerConHistorial, buscarDuplicada, listar, recorrer, actualizar, eliminar, estadisticas };
}
