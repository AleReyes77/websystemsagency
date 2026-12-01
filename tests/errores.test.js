import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";
import { conToken, crearPrueba, solicitudValida } from "./ayudantes.js";

const errorDelNavegador = (cambios = {}) => ({
  mensaje: "TypeError: x is undefined",
  fuente: "https://websystemsagency.com/js/hero.js?v=2&correo=ana@example.com",
  linea: 12,
  columna: 4,
  pila: "TypeError: x is undefined\n    at hero.js:12:4",
  pagina: "/?utm=algo",
  ...cambios,
});

describe("monitoreo de errores", () => {
  it("guarda los errores del navegador sin parámetros de la URL y agrupa los repetidos", async () => {
    const { app } = crearPrueba();
    for (let i = 0; i < 3; i++) {
      const r = await request(app).post("/api/errores").send(errorDelNavegador());
      assert.equal(r.status, 204);
    }
    const { body } = await conToken(request(app).get("/api/admin/errores"));
    assert.equal(body.datos.length, 1);
    const [e] = body.datos;
    assert.equal(e.origen, "navegador");
    assert.equal(e.veces, 3);
    assert.equal(e.pagina, "/");
    assert.ok(!e.detalle.includes("correo="), "no guarda los parámetros de la URL");
    assert.match(e.detalle, /hero\.js:12:4/);
  });

  it("ignora reportes inválidos sin dar pistas", async () => {
    const { app } = crearPrueba();
    assert.equal((await request(app).post("/api/errores").send({ nada: true })).status, 204);
    assert.equal((await request(app).post("/api/errores").send(errorDelNavegador({ mensaje: "x".repeat(600) }))).status, 204);
    const { body } = await conToken(request(app).get("/api/admin/errores"));
    assert.equal(body.datos.length, 0);
  });

  it("limita cuántos reportes acepta por IP", async () => {
    const { app } = crearPrueba();
    for (let i = 0; i < 25; i++) await request(app).post("/api/errores").send(errorDelNavegador({ mensaje: `Error ${i}` }));
    const { body } = await conToken(request(app).get("/api/admin/errores"));
    assert.equal(body.datos.length, 20);
  });

  it("registra los errores del servidor y responde sin revelar detalles", async () => {
    const { app, db } = crearPrueba();
    db.exec("DROP TABLE historial"); // provoca una falla al guardar una solicitud
    const r = await request(app).post("/api/contacto").send(solicitudValida());
    assert.equal(r.status, 500);
    assert.equal(r.body.error, "error_interno");
    assert.ok(!JSON.stringify(r.body).includes("historial"), "la respuesta no expone el error interno");

    const { body } = await conToken(request(app).get("/api/admin/errores"));
    assert.equal(body.datos[0].origen, "servidor");
    assert.match(body.datos[0].mensaje, /historial/);
    assert.equal(body.datos[0].pagina, "POST /api/contacto");
  });

  it("muestra el total en las estadísticas y se puede marcar como revisado", async () => {
    const { app } = crearPrueba();
    await request(app).post("/api/errores").send(errorDelNavegador());
    assert.equal((await conToken(request(app).get("/api/admin/estadisticas"))).body.errores, 1);
    assert.equal((await conToken(request(app).delete("/api/admin/errores"))).status, 204);
    assert.equal((await conToken(request(app).get("/api/admin/estadisticas"))).body.errores, 0);
  });

  it("la lista de errores es solo para el panel", async () => {
    const { app } = crearPrueba();
    assert.equal((await request(app).get("/api/admin/errores")).status, 401);
    assert.equal((await request(app).delete("/api/admin/errores")).status, 401);
  });
});
