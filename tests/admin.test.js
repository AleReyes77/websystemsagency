import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";
import { celda } from "../server/lib/csv.js";
import { conToken, crearPrueba, solicitudValida } from "./ayudantes.js";

async function conSolicitudes(n = 3, env) {
  const prueba = crearPrueba(env);
  const ids = [];
  for (let i = 0; i < n; i++) {
    const r = await request(prueba.app)
      .post("/api/contacto")
      .send(solicitudValida({ nombre: `Cliente ${i}`, mensaje: `Mensaje de prueba número ${i}` }));
    ids.push(r.body.id);
  }
  return { ...prueba, ids };
}

describe("API de administración", () => {
  it("rechaza peticiones sin token o con un token incorrecto", async () => {
    const { app } = crearPrueba();
    assert.equal((await request(app).get("/api/admin/solicitudes")).status, 401);
    const r = await request(app).get("/api/admin/solicitudes").set("Authorization", "Bearer otro-token-que-no-es");
    assert.equal(r.status, 401);
    assert.match(r.headers["www-authenticate"], /Bearer/);
  });

  it("queda desactivada si no hay ADMIN_TOKEN", async () => {
    const { app } = crearPrueba({ ADMIN_TOKEN: "" });
    const r = await request(app).get("/api/admin/solicitudes").set("Authorization", "Bearer cualquiera");
    assert.equal(r.status, 503);
    assert.equal(r.body.error, "admin_desactivado");
  });

  it("bloquea después de 10 intentos fallidos", async () => {
    const { app } = crearPrueba();
    for (let i = 0; i < 10; i++) {
      await request(app).get("/api/admin/estadisticas").set("Authorization", "Bearer malo");
    }
    const r = await conToken(request(app).get("/api/admin/estadisticas"));
    assert.equal(r.status, 429, "incluso con el token correcto, hasta que pase la ventana");
  });

  it("lista con paginación, filtro por estado y búsqueda", async () => {
    const { app } = await conSolicitudes(3);
    const todas = await conToken(request(app).get("/api/admin/solicitudes?porPagina=2"));
    assert.equal(todas.status, 200);
    assert.equal(todas.body.total, 3);
    assert.equal(todas.body.datos.length, 2);
    assert.equal(todas.body.paginas, 2);
    assert.equal(todas.headers["cache-control"], "no-store");

    const busqueda = await conToken(request(app).get("/api/admin/solicitudes?q=Cliente 1"));
    assert.equal(busqueda.body.total, 1);

    const comodin = await conToken(request(app).get("/api/admin/solicitudes?q=%25"));
    assert.equal(comodin.body.total, 0, "el % se busca como texto, no como comodín");

    const ganadas = await conToken(request(app).get("/api/admin/solicitudes?estado=ganada"));
    assert.equal(ganadas.body.total, 0);

    const malo = await conToken(request(app).get("/api/admin/solicitudes?estado=inventado"));
    assert.equal(malo.status, 400);
  });

  it("muestra el detalle con su historial y registra los cambios de estado", async () => {
    const { app, ids } = await conSolicitudes(1);
    const id = ids[0];
    const cambio = await conToken(request(app).patch(`/api/admin/solicitudes/${id}`)).send({
      estado: "contactada",
      notas: "Llamar el lunes",
    });
    assert.equal(cambio.status, 200);
    assert.equal(cambio.body.estado, "contactada");
    assert.equal(cambio.body.notas, "Llamar el lunes");

    const detalle = await conToken(request(app).get(`/api/admin/solicitudes/${id}`));
    const acciones = detalle.body.historial.map((h) => h.accion);
    assert.deepEqual(acciones, ["creada", "estado", "notas"]);
    assert.equal(detalle.body.historial[1].detalle, "nueva → contactada");
  });

  it("valida los cambios y responde 404 a ids inexistentes", async () => {
    const { app, ids } = await conSolicitudes(1);
    const vacio = await conToken(request(app).patch(`/api/admin/solicitudes/${ids[0]}`)).send({});
    assert.equal(vacio.status, 400);
    const estadoMalo = await conToken(request(app).patch(`/api/admin/solicitudes/${ids[0]}`)).send({ estado: "x" });
    assert.equal(estadoMalo.status, 400);
    const noExiste = await conToken(request(app).get("/api/admin/solicitudes/00000000-0000-4000-8000-000000000000"));
    assert.equal(noExiste.status, 404);
    const idRaro = await conToken(request(app).get("/api/admin/solicitudes/1%20OR%201=1"));
    assert.equal(idRaro.status, 404);
  });

  it("elimina definitivamente una solicitud y su historial", async () => {
    const { app, db, ids } = await conSolicitudes(1);
    const r = await conToken(request(app).delete(`/api/admin/solicitudes/${ids[0]}`));
    assert.equal(r.status, 204);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM historial").get().n, 0);
    assert.equal((await conToken(request(app).delete(`/api/admin/solicitudes/${ids[0]}`))).status, 404);
  });

  it("calcula estadísticas sin contar el spam", async () => {
    const { app, ids } = await conSolicitudes(3);
    await conToken(request(app).patch(`/api/admin/solicitudes/${ids[0]}`)).send({ estado: "spam" });
    await conToken(request(app).patch(`/api/admin/solicitudes/${ids[1]}`)).send({ estado: "ganada" });
    const r = await conToken(request(app).get("/api/admin/estadisticas"));
    assert.equal(r.body.total, 2);
    assert.equal(r.body.porEstado.ganada, 1);
    assert.equal(r.body.porEstado.spam, 1);
    assert.equal(r.body.ultimos30Dias, 2);
  });

  it("exporta CSV para Excel", async () => {
    const { app } = await conSolicitudes(2);
    // Se leen los bytes crudos: al decodificar como texto se perdería la marca BOM
    const r = await conToken(request(app).get("/api/admin/exportar"))
      .buffer(true)
      .parse((res, listo) => {
        const partes = [];
        res.on("data", (c) => partes.push(c));
        res.on("end", () => listo(null, Buffer.concat(partes)));
      });
    assert.equal(r.status, 200);
    assert.match(r.headers["content-type"], /text\/csv/);
    assert.match(r.headers["content-disposition"], /attachment; filename="solicitudes-\d{4}-\d{2}-\d{2}\.csv"/);
    assert.deepEqual([...r.body.subarray(0, 3)], [0xef, 0xbb, 0xbf], "empieza con BOM para que Excel lea bien las tildes");
    const lineas = r.body.toString("utf8").slice(1).trim().split("\r\n");
    assert.equal(lineas.length, 3);
    assert.ok(lineas[0].startsWith("Fecha,Estado,Nombre"));
  });

  it("neutraliza fórmulas en el CSV", () => {
    assert.equal(celda("=HYPERLINK(\"http://x\")"), `"'=HYPERLINK(""http://x"")"`);
    assert.equal(celda("+50576287760"), "'+50576287760");
    assert.equal(celda("hola, mundo"), '"hola, mundo"');
    assert.equal(celda(null), "");
  });
});
