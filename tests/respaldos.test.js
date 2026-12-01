import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import request from "supertest";
import { abrirBaseDeDatos } from "../server/db.js";
import { comprobarRespaldo, respaldoDiario } from "../server/lib/respaldos.js";
import { conToken, crearPrueba, solicitudValida } from "./ayudantes.js";

const carpeta = mkdtempSync(join(tmpdir(), "wsa-pruebas-"));
after(() => {
  try {
    rmSync(carpeta, { recursive: true, force: true });
  } catch {
    // En Windows las bases de datos abiertas no se pueden borrar: quedan en la carpeta temporal
  }
});

async function sitioConDatos(nombre, n = 2) {
  const prueba = crearPrueba({ DB_PATH: join(carpeta, `${nombre}.db`), RESPALDOS_DIR: join(carpeta, `${nombre}-respaldos`) });
  for (let i = 0; i < n; i++) {
    await request(prueba.app).post("/api/contacto").send(solicitudValida({ nombre: `Cliente ${i}`, mensaje: `Mensaje de respaldo ${i}` }));
  }
  return prueba;
}

describe("respaldos de la base de datos", () => {
  it("crea un respaldo íntegro con todos los datos y se puede restaurar", async () => {
    const { db, config } = await sitioConDatos("restaurar", 3);
    const r = respaldoDiario({ db, carpeta: config.respaldos.carpeta });
    assert.equal(r.solicitudes, 3);

    // Restaurar: copiar el respaldo como base de datos nueva y abrirla con el servidor
    const restaurada = join(carpeta, "restaurada.db");
    copyFileSync(r.ruta, restaurada);
    const db2 = abrirBaseDeDatos(restaurada);
    const nombres = db2.prepare("SELECT nombre FROM solicitudes ORDER BY nombre").all().map((f) => f.nombre);
    db2.close();
    assert.deepEqual(nombres, ["Cliente 0", "Cliente 1", "Cliente 2"]);
  });

  it("conserva solo los últimos respaldos", async () => {
    const { db, config } = await sitioConDatos("conservar", 1);
    for (let dia = 1; dia <= 5; dia++) {
      respaldoDiario({ db, carpeta: config.respaldos.carpeta, conservar: 3, fecha: new Date(`2026-01-0${dia}T12:00:00Z`) });
    }
    assert.deepEqual(readdirSync(config.respaldos.carpeta).sort(), [
      "respaldo-2026-01-03.db",
      "respaldo-2026-01-04.db",
      "respaldo-2026-01-05.db",
    ]);
  });

  it("detecta un archivo que no es un respaldo válido", () => {
    const falso = join(carpeta, "falso.db");
    copyFileSync(new URL(import.meta.url), falso);
    assert.throws(() => comprobarRespaldo(falso));
  });

  it("el panel descarga un respaldo, y solo con sesión", async () => {
    const { app } = await sitioConDatos("descarga", 1);
    assert.equal((await request(app).get("/api/admin/respaldo")).status, 401);
    const r = await conToken(request(app).get("/api/admin/respaldo")).buffer(true).parse((res, fin) => {
      const partes = [];
      res.on("data", (c) => partes.push(c));
      res.on("end", () => fin(null, Buffer.concat(partes)));
    });
    assert.equal(r.status, 200);
    assert.match(r.headers["content-disposition"], /websystemsagency-\d{4}-\d{2}-\d{2}\.db/);
    assert.equal(r.body.subarray(0, 15).toString(), "SQLite format 3");
  });
});
