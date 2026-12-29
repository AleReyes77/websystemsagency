// Base de datos SQLite (módulo node:sqlite incluido en Node 22.13+) con migraciones versionadas.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { instalarCofre } from "./lib/cofre.js";

// Cada migración se aplica una sola vez, en orden. Nunca edites una ya publicada: agrega otra.
const MIGRACIONES = [
  `
  CREATE TABLE solicitudes (
    id             TEXT PRIMARY KEY,
    creada_en      TEXT NOT NULL,
    actualizada_en TEXT NOT NULL,
    nombre         TEXT NOT NULL,
    email          TEXT,
    whatsapp       TEXT,
    empresa        TEXT,
    servicio       TEXT NOT NULL,
    presupuesto    TEXT,
    plazo          TEXT,
    mensaje        TEXT NOT NULL,
    origen         TEXT,
    estado         TEXT NOT NULL DEFAULT 'nueva',
    notas          TEXT NOT NULL DEFAULT '',
    ip_hash        TEXT,
    agente         TEXT
  );
  CREATE INDEX idx_solicitudes_estado ON solicitudes (estado, creada_en DESC);
  CREATE INDEX idx_solicitudes_creada ON solicitudes (creada_en DESC);
  CREATE INDEX idx_solicitudes_ip ON solicitudes (ip_hash, creada_en DESC);

  CREATE TABLE historial (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    solicitud_id  TEXT NOT NULL REFERENCES solicitudes (id) ON DELETE CASCADE,
    fecha         TEXT NOT NULL,
    accion        TEXT NOT NULL,
    detalle       TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX idx_historial_solicitud ON historial (solicitud_id, fecha);
  `,
  // 2: errores del sitio (navegador de los visitantes y servidor), agrupados por "huella"
  `
  CREATE TABLE errores (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    huella       TEXT NOT NULL UNIQUE,
    origen       TEXT NOT NULL CHECK (origen IN ('navegador', 'servidor')),
    mensaje      TEXT NOT NULL,
    detalle      TEXT NOT NULL DEFAULT '',
    pagina       TEXT NOT NULL DEFAULT '',
    navegador    TEXT NOT NULL DEFAULT '',
    veces        INTEGER NOT NULL DEFAULT 1,
    primera_vez  TEXT NOT NULL,
    ultima_vez   TEXT NOT NULL
  );
  CREATE INDEX idx_errores_ultima ON errores (ultima_vez DESC);
  `,
  // 3: comprobación de la clave que cifra email y whatsapp (ver lib/cofre.js)
  `
  CREATE TABLE cofre (
    id      INTEGER PRIMARY KEY CHECK (id = 1),
    prueba  TEXT NOT NULL,
    limpio  INTEGER NOT NULL DEFAULT 0
  );
  `,
];

// `clave` es DATOS_CLAVE: solicitudes.email y .whatsapp se escriben con cerrar() y se leen con abrir()
export function abrirBaseDeDatos(ruta, clave) {
  if (ruta !== ":memory:") mkdirSync(dirname(ruta), { recursive: true });
  const db = new DatabaseSync(ruta);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");
  if (ruta !== ":memory:") db.exec("PRAGMA journal_mode = WAL;");
  try {
    migrar(db);
    instalarCofre(db, clave);
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

function migrar(db) {
  const { user_version: actual } = db.prepare("PRAGMA user_version").get();
  for (let i = actual; i < MIGRACIONES.length; i++) {
    db.exec("BEGIN");
    try {
      db.exec(MIGRACIONES[i]);
      db.exec(`PRAGMA user_version = ${i + 1}`);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw new Error(`Falló la migración ${i + 1}: ${error.message}`);
    }
  }
}
