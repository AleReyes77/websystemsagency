import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";
import { crearPrueba, solicitudValida } from "./ayudantes.js";

const contar = (db) => db.prepare("SELECT COUNT(*) AS n FROM solicitudes").get().n;

describe("POST /api/contacto", () => {
  it("guarda una solicitud válida, avisa por correo y devuelve el enlace de WhatsApp", async () => {
    const { app, db, enviados } = crearPrueba();
    const r = await request(app).post("/api/contacto").send(solicitudValida());
    assert.equal(r.status, 201);
    assert.equal(r.body.ok, true);
    assert.match(r.body.id, /^[0-9a-f-]{36}$/);
    assert.match(r.body.whatsapp, /^https:\/\/wa\.me\/50576287760\?text=/);
    assert.equal(contar(db), 1);
    const fila = db.prepare("SELECT *, abrir(email) AS email FROM solicitudes").get();
    assert.equal(fila.estado, "nueva");
    assert.equal(fila.email, "ana@example.com");
    assert.equal(fila.whatsapp, null, "un campo vacío se guarda como NULL");
    assert.notEqual(fila.ip_hash, null);
    assert.doesNotMatch(fila.ip_hash, /127\.0\.0\.1|::/, "la IP no se guarda en claro");
    await new Promise((r) => setImmediate(r));
    assert.equal(enviados.length, 1);
  });

  it("acepta solo WhatsApp como medio de contacto", async () => {
    const { app } = crearPrueba();
    const r = await request(app)
      .post("/api/contacto")
      .send(solicitudValida({ email: "", whatsapp: "+505 7628 7760" }));
    assert.equal(r.status, 201);
  });

  it("explica cada campo con error", async () => {
    const { app, db } = crearPrueba();
    const r = await request(app)
      .post("/api/contacto")
      .send({ nombre: "A", servicio: "nave-espacial", mensaje: "hola", acepta: false });
    assert.equal(r.status, 400);
    assert.equal(r.body.error, "validacion");
    assert.ok(r.body.campos.nombre);
    assert.ok(r.body.campos.servicio);
    assert.ok(r.body.campos.mensaje);
    assert.ok(r.body.campos.acepta);
    assert.equal(contar(db), 0);
  });

  it("pide al menos un correo o un WhatsApp", async () => {
    const { app } = crearPrueba();
    const r = await request(app).post("/api/contacto").send(solicitudValida({ email: "", whatsapp: "" }));
    assert.equal(r.status, 400);
    assert.match(r.body.campos.email, /correo o un WhatsApp/);
  });

  it("rechaza un correo inválido", async () => {
    const { app } = crearPrueba();
    const r = await request(app).post("/api/contacto").send(solicitudValida({ email: "no-es-correo" }));
    assert.equal(r.status, 400);
    assert.ok(r.body.campos.email);
  });

  it("descarta en silencio a los bots que llenan el campo trampa", async () => {
    const { app, db, enviados } = crearPrueba();
    const r = await request(app).post("/api/contacto").send(solicitudValida({ sitio_web: "http://spam.example" }));
    assert.equal(r.status, 201, "el bot cree que funcionó");
    assert.equal(contar(db), 0);
    assert.equal(enviados.length, 0);
  });

  it("descarta envíos hechos en menos de 3 segundos", async () => {
    const { app, db } = crearPrueba();
    const r = await request(app).post("/api/contacto").send(solicitudValida({ abiertoEn: Date.now() - 500 }));
    assert.equal(r.status, 201);
    assert.equal(contar(db), 0);
  });

  it("no duplica la misma solicitud enviada dos veces", async () => {
    const { app, db } = crearPrueba();
    const a = await request(app).post("/api/contacto").send(solicitudValida());
    const b = await request(app).post("/api/contacto").send(solicitudValida());
    assert.equal(b.status, 200);
    assert.equal(b.body.duplicada, true);
    assert.equal(b.body.id, a.body.id);
    assert.equal(contar(db), 1);
  });

  it("marca como spam los mensajes llenos de enlaces y no avisa por correo", async () => {
    const { app, db, enviados } = crearPrueba();
    const mensaje = "Compra ya http://a.example http://b.example http://c.example http://d.example";
    const r = await request(app).post("/api/contacto").send(solicitudValida({ mensaje }));
    assert.equal(r.status, 201);
    assert.equal(db.prepare("SELECT estado FROM solicitudes").get().estado, "spam");
    await new Promise((r) => setImmediate(r));
    assert.equal(enviados.length, 0);
  });

  it("exige JSON", async () => {
    const { app } = crearPrueba();
    const r = await request(app).post("/api/contacto").type("form").send("nombre=Ana");
    assert.equal(r.status, 415);
  });

  it("responde 400 a un JSON roto", async () => {
    const { app } = crearPrueba();
    const r = await request(app).post("/api/contacto").set("Content-Type", "application/json").send('{"nombre":');
    assert.equal(r.status, 400);
    assert.equal(r.body.error, "json_invalido");
  });

  it("limita las solicitudes por IP", async () => {
    const { app } = crearPrueba({ LIMITE_CONTACTO_MAXIMO: "3" });
    for (let i = 0; i < 3; i++) {
      const r = await request(app)
        .post("/api/contacto")
        .send(solicitudValida({ mensaje: `Mensaje número ${i} con suficiente texto` }));
      assert.equal(r.status, 201);
    }
    const bloqueada = await request(app).post("/api/contacto").send(solicitudValida({ mensaje: "Otro mensaje más largo" }));
    assert.equal(bloqueada.status, 429);
    assert.equal(bloqueada.body.error, "demasiadas_peticiones");
  });

  it("guarda el texto tal cual, sin interpretarlo como HTML ni SQL", async () => {
    const { app, db } = crearPrueba();
    const mensaje = `<script>alert(1)</script> '); DROP TABLE solicitudes; --`;
    const r = await request(app).post("/api/contacto").send(solicitudValida({ mensaje }));
    assert.equal(r.status, 201);
    assert.equal(db.prepare("SELECT mensaje FROM solicitudes").get().mensaje, mensaje);
  });
});
