// Errores del sitio: los que ocurren en el navegador de los visitantes y los del servidor.
// Los repetidos se agrupan (misma "huella") y se cuentan, para no llenar la base de datos.
import { createHash } from "node:crypto";

const MAXIMO_GUARDADOS = 500;

const COLUMNAS = `id, origen, mensaje, detalle, pagina, navegador, veces,
  primera_vez AS primeraVez, ultima_vez AS ultimaVez`;

export function crearRepositorioErrores(db, reloj = () => new Date()) {
  const sentencias = {
    existe: db.prepare("SELECT id FROM errores WHERE huella = ?"),
    insertar: db.prepare(`
      INSERT INTO errores (huella, origen, mensaje, detalle, pagina, navegador, primera_vez, ultima_vez)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
    repetir: db.prepare("UPDATE errores SET veces = veces + 1, ultima_vez = ?, pagina = ?, navegador = ? WHERE huella = ?"),
    listar: db.prepare(`SELECT ${COLUMNAS} FROM errores ORDER BY ultima_vez DESC LIMIT ?`),
    contar: db.prepare("SELECT COUNT(*) AS n FROM errores"),
    recortar: db.prepare(`
      DELETE FROM errores WHERE id IN (
        SELECT id FROM errores ORDER BY ultima_vez DESC LIMIT -1 OFFSET ?
      )`),
    borrarTodo: db.prepare("DELETE FROM errores"),
  };

  return {
    // Devuelve { nuevo: true } la primera vez que aparece un error (para avisar solo una vez)
    registrar({ origen, mensaje, detalle = "", pagina = "", navegador = "" }) {
      const huella = createHash("sha256").update(`${origen}\n${mensaje}\n${detalle.split("\n")[0]}`).digest("hex");
      const ahora = reloj().toISOString();
      const fila = [String(mensaje).slice(0, 500), String(detalle).slice(0, 2000), String(pagina).slice(0, 200), String(navegador).slice(0, 200)];
      if (sentencias.existe.get(huella)) {
        sentencias.repetir.run(ahora, fila[2], fila[3], huella);
        return { nuevo: false };
      }
      sentencias.insertar.run(huella, origen, ...fila, ahora, ahora);
      sentencias.recortar.run(MAXIMO_GUARDADOS);
      return { nuevo: true };
    },
    listar(limite = 100) {
      return sentencias.listar.all(limite).map((e) => ({ ...e }));
    },
    contar() {
      return sentencias.contar.get().n;
    },
    borrarTodo() {
      sentencias.borrarTodo.run();
    },
  };
}
