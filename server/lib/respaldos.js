// Respaldos de la base de datos: copia consistente con VACUUM INTO (funciona con el servidor encendido)
// y comprobación de que la copia se puede abrir, está íntegra y tiene los datos.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { cifrar } from "./cifrado.js";

const PREFIJO = "respaldo-";
const entreComillas = (ruta) => `'${String(ruta).replaceAll("'", "''")}'`;

export function comprobarRespaldo(ruta) {
  const copia = new DatabaseSync(ruta, { readOnly: true });
  try {
    const { integrity_check: estado } = copia.prepare("PRAGMA integrity_check").get();
    if (estado !== "ok") throw new Error(`el respaldo está dañado (${estado})`);
    const { n } = copia.prepare("SELECT COUNT(*) AS n FROM solicitudes").get();
    return { ruta, solicitudes: n, bytes: statSync(ruta).size };
  } finally {
    copia.close();
  }
}

export function crearRespaldo(db, ruta) {
  if (existsSync(ruta)) rmSync(ruta);
  db.exec(`VACUUM INTO ${entreComillas(ruta)}`);
  return comprobarRespaldo(ruta);
}

// Un respaldo por día (respaldo-AAAA-MM-DD.db); se conservan los últimos `conservar`
export function respaldoDiario({ db, carpeta, conservar = 14, fecha = new Date() }) {
  mkdirSync(carpeta, { recursive: true });
  const resultado = crearRespaldo(db, join(carpeta, `${PREFIJO}${fecha.toISOString().slice(0, 10)}.db`));
  const archivos = readdirSync(carpeta)
    .filter((f) => f.startsWith(PREFIJO) && f.endsWith(".db"))
    .sort();
  for (const viejo of archivos.slice(0, Math.max(0, archivos.length - conservar))) rmSync(join(carpeta, viejo));
  return resultado;
}

// Al arrancar y después cada 24 horas
// Con RESPALDO_CLAVE y SMTP, además se envía por correo una copia cifrada (queda fuera del servidor)
export async function enviarCopiaCifrada({ resultado, clave, correo }) {
  const nombre = `${basename(resultado.ruta)}.cifrado`;
  const contenido = cifrar(readFileSync(resultado.ruta), clave);
  await correo.enviarRespaldo({ nombre, contenido, solicitudes: resultado.solicitudes });
  return nombre;
}

export function programarRespaldos({ db, config, registro, correo }) {
  const correr = async () => {
    try {
      const r = respaldoDiario({ db, carpeta: config.respaldos.carpeta, conservar: config.respaldos.conservar });
      registro.info("respaldo creado", { archivo: r.ruta, solicitudes: r.solicitudes, bytes: r.bytes });
      if (config.respaldos.clave && correo?.activo) await enviarCopiaCifrada({ resultado: r, clave: config.respaldos.clave, correo });
    } catch (error) {
      registro.error("falló el respaldo de la base de datos", { error });
    }
  };
  correr();
  const temporizador = setInterval(correr, 24 * 3_600_000);
  temporizador.unref();
  return () => clearInterval(temporizador);
}
