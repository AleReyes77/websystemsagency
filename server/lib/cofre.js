// Cifra los correos y WhatsApp de los clientes antes de guardarlos (AES-256-GCM). La clave (DATOS_CLAVE) vive fuera
// de la base: quien consiga una copia del archivo o un respaldo no puede leerlos. En el SQL se usan dos funciones:
// cerrar(texto) cifra y abrir(texto) descifra. Solo node:crypto, sin librerías.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const MARCA = "c1.";
const PRUEBA = "cofre";
const CAMPOS = [
  ["solicitudes", "email"],
  ["solicitudes", "whatsapp"],
];

// 32 bytes al azar en base64 (npm run clave, o bien openssl rand -base64 32)
export const claveValida = (clave) => /^[A-Za-z0-9+/_-]{43}=?$/.test(clave);

function crearCofre(clave) {
  if (!claveValida(clave)) throw new Error("DATOS_CLAVE no es válida: genera una con npm run clave");
  const llave = Buffer.from(hkdfSync("sha256", Buffer.from(clave, "base64"), "", "websystemsagency/datos", 32));
  return {
    cerrar(texto) {
      const iv = randomBytes(12);
      const c = createCipheriv("aes-256-gcm", llave, iv);
      const cuerpo = Buffer.concat([c.update(texto, "utf8"), c.final()]);
      return MARCA + Buffer.concat([iv, c.getAuthTag(), cuerpo]).toString("base64url");
    },
    abrir(guardado) {
      const b = Buffer.from(guardado.slice(MARCA.length), "base64url");
      const d = createDecipheriv("aes-256-gcm", llave, b.subarray(0, 12), { authTagLength: 16 });
      d.setAuthTag(b.subarray(12, 28));
      return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
    },
  };
}

// Prepara la base y cifra lo que ya estaba guardado. Sin clave (solo en desarrollo) se guarda texto normal.
export function instalarCofre(db, clave) {
  const cofre = clave ? crearCofre(clave) : null;
  const usar = (nombre, tarea) =>
    db.function(nombre, { directOnly: true }, (v) => (v === null || v === "" ? v : tarea(String(v))));
  usar("cerrar", (t) => (cofre ? cofre.cerrar(t) : t));
  usar("abrir", (t) => (cofre && t.startsWith(MARCA) ? cofre.abrir(t) : t));

  let limpiar = false;
  db.exec("BEGIN IMMEDIATE");
  try {
    const previo = db.prepare("SELECT prueba, limpio FROM cofre").get();
    if (previo && !cofre) throw new Error("Esta base tiene datos cifrados: falta DATOS_CLAVE, la clave con la que se cifraron.");
    if (previo && !sirve(cofre, previo.prueba)) throw new Error("DATOS_CLAVE no es la clave con la que se cifraron los datos de esta base.");
    if (cofre) {
      if (!previo) db.prepare("INSERT INTO cofre (id, prueba) VALUES (1, ?)").run(cofre.cerrar(PRUEBA));
      // La primera vez no hay nada cifrado; después solo falta lo que no tenga la marca
      const sinMarca = (columna) => (previo ? ` AND substr(${columna}, 1, ${MARCA.length}) <> '${MARCA}'` : "");
      let cambios = 0;
      for (const [tabla, columna] of CAMPOS) {
        cambios += Number(db.prepare(`UPDATE ${tabla} SET ${columna} = cerrar(${columna}) WHERE ${columna} <> ''${sinMarca(columna)}`).run().changes);
      }
      limpiar = cambios > 0 || !previo?.limpio;
      if (limpiar) db.exec("UPDATE cofre SET limpio = 0");
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  if (!limpiar) return;
  // SQLite deja el texto anterior en espacio libre del archivo: se reescribe entero para que no quede.
  // La copia de trabajo va en memoria porque en producción el contenedor es de solo lectura.
  db.exec("PRAGMA temp_store = MEMORY; VACUUM;");
  const { busy } = db.prepare("PRAGMA wal_checkpoint(TRUNCATE)").get();
  if (!busy) db.exec("UPDATE cofre SET limpio = 1");
}

function sirve(cofre, prueba) {
  try {
    return cofre.abrir(prueba) === PRUEBA;
  } catch {
    return false; // se cifró con otra clave
  }
}
