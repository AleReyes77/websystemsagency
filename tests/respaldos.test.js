import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import request from "supertest";
import { abrirBaseDeDatos } from "../server/db.js";
import { cifrar, descifrar, estaCifrado } from "../server/lib/cifrado.js";
import { comprobarRespaldo, enviarCopiaCifrada, respaldoDiario } from "../server/lib/respaldos.js";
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
    const db2 = abrirBaseDeDatos(restaurada, config.claveDatos);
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

describe("copia cifrada fuera del servidor", () => {
  const CLAVE = "una-clave-larga-para-respaldos-2026";

  it("cifra y descifra; con otra clave o si alguien cambia el archivo, falla", () => {
    const datos = Buffer.from("datos de prueba de la base");
    const paquete = cifrar(datos, CLAVE);
    assert.ok(estaCifrado(paquete));
    assert.ok(!paquete.includes(datos), "el contenido no se ve en claro");
    assert.deepEqual(descifrar(paquete, CLAVE), datos);
    assert.throws(() => descifrar(paquete, "otra-clave-cualquiera-123"), /clave/);
    const alterado = Buffer.from(paquete);
    alterado[alterado.length - 1] ^= 1;
    assert.throws(() => descifrar(alterado, CLAVE), /modificado/);
  });

  it("envía por correo el respaldo cifrado y se puede restaurar con la clave", async () => {
    const { db, config } = await sitioConDatos("cifrado", 2);
    const r = respaldoDiario({ db, carpeta: config.respaldos.carpeta });
    const enviados = [];
    const correo = { activo: true, enviarRespaldo: async (adjunto) => enviados.push(adjunto) };

    const nombre = await enviarCopiaCifrada({ resultado: r, clave: CLAVE, correo });
    assert.match(nombre, /^respaldo-\d{4}-\d{2}-\d{2}\.db\.cifrado$/);
    assert.equal(enviados.length, 1);
    assert.ok(estaCifrado(enviados[0].contenido));

    const restaurada = join(carpeta, "desde-correo.db");
    writeFileSync(restaurada, descifrar(enviados[0].contenido, CLAVE));
    assert.equal(comprobarRespaldo(restaurada).solicitudes, 2);
  });

  it("exige una clave larga y SMTP para activar la copia por correo", async () => {
    const { cargarConfig } = await import("../server/config.js");
    assert.throws(() => cargarConfig({ NODE_ENV: "test", RESPALDO_CLAVE: "corta" }), /16 caracteres/);
    assert.throws(() => cargarConfig({ NODE_ENV: "test", RESPALDO_CLAVE: CLAVE }), /SMTP_HOST/);
  });
});
