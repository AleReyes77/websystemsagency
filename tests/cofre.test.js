// Correos y WhatsApp cifrados: nadie los lee en una copia de la base ni en los respaldos, y el panel sigue igual.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, describe, it } from "node:test";
import request from "supertest";
import { cargarConfig } from "../server/config.js";
import { abrirBaseDeDatos } from "../server/db.js";
import { respaldoDiario } from "../server/lib/respaldos.js";
import { conToken, crearPrueba, solicitudValida } from "./ayudantes.js";

const CLAVE = randomBytes(32).toString("base64url");
const EMAIL = "cliente.privado@example.com";
const WHATSAPP = "+505 8765 4321";

const carpeta = mkdtempSync(join(tmpdir(), "wsa-cofre-"));
after(() => rmSync(carpeta, { recursive: true, force: true, maxRetries: 5 }));

// Todo lo que hay en el disco con ese nombre: la base y sus archivos auxiliares
const enDisco = (nombre, en = carpeta) =>
  Buffer.concat(readdirSync(en).filter((f) => f.startsWith(nombre)).map((f) => readFileSync(join(en, f))));

function nadaLegible(bytes) {
  assert.ok(bytes.includes("Rosa Visible"), "la prueba está leyendo la base correcta");
  for (const dato of [EMAIL, WHATSAPP, "87654321"]) assert.ok(!bytes.includes(dato), `se lee «${dato}» en el disco`);
}

async function sitio(nombre, clave = CLAVE) {
  const prueba = crearPrueba({ DB_PATH: join(carpeta, `${nombre}.db`), RESPALDOS_DIR: join(carpeta, `${nombre}-copias`), DATOS_CLAVE: clave });
  return { ...prueba, enviar: (cambios) => request(prueba.app).post("/api/contacto").send(solicitudValida({ nombre: "Rosa Visible", email: EMAIL, whatsapp: WHATSAPP, ...cambios })) };
}

describe("datos de contacto cifrados", () => {
  it("no se leen en el disco ni en el respaldo", async () => {
    const s = await sitio("disco");
    assert.equal((await s.enviar()).status, 201);
    nadaLegible(enDisco("disco.db"));
    respaldoDiario({ db: s.db, carpeta: s.config.respaldos.carpeta });
    nadaLegible(enDisco("respaldo-", s.config.respaldos.carpeta));
    s.db.close();
    nadaLegible(enDisco("disco.db"));
  });

  it("el panel los muestra, los exporta y los encuentra por una parte", async () => {
    const s = await sitio("panel");
    await s.enviar();
    await s.enviar({ nombre: "Otra", email: "otra@example.com", whatsapp: "", mensaje: "Un mensaje distinto para otra solicitud." });
    const buscar = async (q) => (await conToken(request(s.app).get("/api/admin/solicitudes").query({ q }))).body;
    for (const q of ["privado@", "CLIENTE.PRIV", "8765"]) {
      const r = await buscar(q);
      assert.equal(r.total, 1, q);
      assert.deepEqual([r.datos[0].email, r.datos[0].whatsapp?.replace(/\D/g, "")], [EMAIL, "50587654321"]);
    }
    assert.equal((await buscar("c1.")).total, 0, "el texto cifrado no aparece en la búsqueda");
    const csv = await conToken(request(s.app).get("/api/admin/exportar"));
    assert.ok(csv.text.includes(EMAIL));
    assert.equal(s.enviados[0].email, EMAIL, "el aviso por correo lleva el dato legible");
    s.db.close();
  });

  it("al poner la clave cifra lo que ya estaba guardado, sin dejar rastro", async () => {
    const antes = await sitio("migrar", "");
    await antes.enviar();
    // Como la dejaba la versión anterior del sitio
    antes.db.exec("DROP TABLE cofre; PRAGMA user_version = 2;");
    antes.db.close();
    assert.ok(enDisco("migrar.db").includes(EMAIL), "antes sí se leía");

    const s = await sitio("migrar");
    nadaLegible(enDisco("migrar.db"));
    const { datos } = (await conToken(request(s.app).get("/api/admin/solicitudes"))).body;
    assert.equal(datos[0].email, EMAIL);
    s.db.close();
  });

  it("con otra clave o sin clave no abre la base, y no daña los datos", async () => {
    const s = await sitio("clave");
    await s.enviar();
    s.db.close();
    const ruta = join(carpeta, "clave.db");
    assert.throws(() => abrirBaseDeDatos(ruta, randomBytes(32).toString("base64url")), /no es la clave/);
    assert.throws(() => abrirBaseDeDatos(ruta, ""), /DATOS_CLAVE/);
    const db = new DatabaseSync(ruta);
    assert.match(db.prepare("SELECT email FROM solicitudes").get().email, /^c1\./);
    db.close();
    const otra = await sitio("clave");
    assert.equal((await conToken(request(otra.app).get("/api/admin/solicitudes"))).body.datos[0].email, EMAIL);
    otra.db.close();
  });

  it("la configuración exige una clave buena y la lee de un archivo", () => {
    assert.throws(() => cargarConfig({ NODE_ENV: "production" }), /DATOS_CLAVE/);
    for (const DATOS_CLAVE of ["corta", "a".repeat(20)]) assert.throws(() => cargarConfig({ NODE_ENV: "test", DATOS_CLAVE }), /npm run clave/);
    writeFileSync(join(carpeta, "clave.txt"), `${CLAVE}\n`);
    assert.equal(cargarConfig({ NODE_ENV: "production", DATOS_CLAVE_FILE: join(carpeta, "clave.txt") }).claveDatos, CLAVE);
    assert.equal(cargarConfig({ NODE_ENV: "development" }).claveDatos, "");
  });
});
