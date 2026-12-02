import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";
import { cargarConfig } from "../server/config.js";
import { base32Codificar, base32Decodificar, codigoTotp, pasoActual, verificarTotp } from "../server/lib/totp.js";
import { TOKEN, crearPrueba } from "./ayudantes.js";

// Clave de los vectores de prueba del RFC 6238 ("12345678901234567890" en ASCII)
const SECRETO_RFC = Buffer.from("12345678901234567890");
const SECRETO_B32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

const codigoDeAhora = () => codigoTotp(base32Decodificar(SECRETO_B32), pasoActual());

describe("códigos de verificación (TOTP)", () => {
  it("coinciden con los vectores oficiales del RFC 6238", () => {
    assert.equal(codigoTotp(SECRETO_RFC, Math.floor(59 / 30)), "287082");
    assert.equal(codigoTotp(SECRETO_RFC, Math.floor(1111111109 / 30)), "081804");
    assert.equal(codigoTotp(SECRETO_RFC, Math.floor(1234567890 / 30)), "005924");
    assert.equal(codigoTotp(SECRETO_RFC, Math.floor(2000000000 / 30)), "279037");
  });

  it("codifica y decodifica la clave en base32", () => {
    assert.equal(base32Codificar(SECRETO_RFC), SECRETO_B32);
    assert.deepEqual(base32Decodificar(SECRETO_B32.toLowerCase()), SECRETO_RFC);
    assert.throws(() => base32Decodificar("no-es-base32-1!"));
  });

  it("acepta el código del intervalo vecino y rechaza los demás", () => {
    const ahora = 1_700_000_000_000;
    const paso = pasoActual(ahora);
    assert.equal(verificarTotp(SECRETO_RFC, codigoTotp(SECRETO_RFC, paso - 1), ahora), paso - 1);
    assert.equal(verificarTotp(SECRETO_RFC, codigoTotp(SECRETO_RFC, paso - 3), ahora), null);
    assert.equal(verificarTotp(SECRETO_RFC, "12345", ahora), null);
    assert.equal(verificarTotp(SECRETO_RFC, "abcdef", ahora), null);
  });
});

describe("entrada al panel con verificación en dos pasos", () => {
  const conDosPasos = () => crearPrueba({ ADMIN_TOTP_SECRET: SECRETO_B32 });

  it("avisa al formulario que debe pedir el código", async () => {
    const { app } = conDosPasos();
    const r = await request(app).get("/api/admin/acceso");
    assert.deepEqual(r.body, { disponible: true, dosPasos: true });
  });

  it("ya no acepta el token solo: hace falta abrir sesión con el código", async () => {
    const { app } = conDosPasos();
    const directo = await request(app).get("/api/admin/estadisticas").set("Authorization", `Bearer ${TOKEN}`);
    assert.equal(directo.status, 401);

    const sinCodigo = await request(app).post("/api/admin/sesion").send({ token: TOKEN });
    assert.equal(sinCodigo.status, 401);
    assert.equal(sinCodigo.body.error, "falta_codigo");

    const malo = await request(app).post("/api/admin/sesion").send({ token: TOKEN, codigo: "000000" === codigoDeAhora() ? "111111" : "000000" });
    assert.equal(malo.status, 401);
    assert.equal(malo.body.error, "codigo_invalido");
  });

  it("con token y código correctos entrega una sesión en cookie que funciona hasta cerrarla", async () => {
    const { app } = conDosPasos();
    const navegador = request.agent(app);
    const r = await navegador.post("/api/admin/sesion").send({ token: TOKEN, codigo: codigoDeAhora() });
    assert.equal(r.status, 200);
    assert.equal(r.body.sesion, undefined, "la llave no viaja en el cuerpo (JavaScript no la puede leer)");

    assert.equal((await navegador.get("/api/admin/estadisticas")).status, 200);
    assert.equal((await navegador.delete("/api/admin/sesion")).status, 204);
    assert.equal((await navegador.get("/api/admin/estadisticas")).status, 401);
  });

  it("no acepta dos veces el mismo código (un código robado no sirve)", async () => {
    const { app } = conDosPasos();
    const codigo = codigoDeAhora();
    assert.equal((await request(app).post("/api/admin/sesion").send({ token: TOKEN, codigo })).status, 200);
    const repetido = await request(app).post("/api/admin/sesion").send({ token: TOKEN, codigo });
    assert.equal(repetido.status, 401);
  });

  it("con un token incorrecto no llega a revisar el código", async () => {
    const { app } = conDosPasos();
    const r = await request(app).post("/api/admin/sesion").send({ token: "otro-token-equivocado-123456", codigo: codigoDeAhora() });
    assert.equal(r.status, 401);
    assert.equal(r.body.error, "no_autorizado");
  });

  it("en producción el panel queda bloqueado si no hay verificación en dos pasos", async () => {
    const { app } = crearPrueba({ NODE_ENV: "production" });
    const acceso = await request(app).get("/api/admin/acceso");
    assert.equal(acceso.body.disponible, false);
    const r = await request(app).post("/api/admin/sesion").send({ token: TOKEN });
    assert.equal(r.status, 503);
    assert.equal(r.body.error, "falta_2fa");
    const directo = await request(app).get("/api/admin/estadisticas").set("Authorization", `Bearer ${TOKEN}`);
    assert.equal(directo.status, 503);
  });

  it("sin verificación en dos pasos (desarrollo) también se abre sesión con el token", async () => {
    const { app } = crearPrueba();
    const navegador = request.agent(app);
    assert.equal((await navegador.post("/api/admin/sesion").send({ token: TOKEN })).status, 200);
    assert.equal((await navegador.get("/api/admin/estadisticas")).status, 200);
  });
});

describe("cookie de sesión y CSRF", () => {
  it("en producción la cookie es __Host-, HttpOnly, Secure y SameSite=Strict", async () => {
    const { app } = crearPrueba({ NODE_ENV: "production", ADMIN_TOTP_SECRET: SECRETO_B32 });
    const r = await request(app).post("/api/admin/sesion").send({ token: TOKEN, codigo: codigoDeAhora() });
    assert.equal(r.status, 200);
    const cookie = r.headers["set-cookie"][0];
    assert.match(cookie, /^__Host-wsa_admin=/);
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /Secure/i);
    assert.match(cookie, /SameSite=Strict/i);
    assert.match(cookie, /Path=\//);
  });

  it("otro sitio no puede usar la sesión para cambiar datos (CSRF)", async () => {
    const { app } = crearPrueba();
    const navegador = request.agent(app);
    await navegador.post("/api/admin/sesion").send({ token: TOKEN });
    const ajeno = await navegador.delete("/api/admin/errores").set("Sec-Fetch-Site", "cross-site");
    assert.equal(ajeno.status, 403);
    const conOrigenAjeno = await navegador.delete("/api/admin/errores").set("Origin", "https://sitio-malicioso.example");
    assert.equal(conOrigenAjeno.status, 403);
    const propio = await navegador.delete("/api/admin/errores").set("Sec-Fetch-Site", "same-origin");
    assert.equal(propio.status, 204);
  });

  it("no deja iniciar sesión desde otro sitio", async () => {
    const { app } = crearPrueba();
    const r = await request(app).post("/api/admin/sesion").set("Sec-Fetch-Site", "cross-site").send({ token: TOKEN });
    assert.equal(r.status, 403);
  });

  it("la sesión vence tras el tiempo sin uso", async () => {
    const { crearSesiones } = await import("../server/lib/sesiones.js");
    let t = 1_000_000;
    const sesiones = crearSesiones({ inactividadMs: 60_000, duracionMs: 3_600_000, ahora: () => t });
    const { llave } = sesiones.abrir();
    t += 30_000;
    assert.equal(sesiones.valida(llave), true, "con uso reciente sigue válida");
    t += 59_000;
    assert.equal(sesiones.valida(llave), true, "cada uso renueva la inactividad");
    t += 61_000;
    assert.equal(sesiones.valida(llave), false, "tras un minuto sin uso vence");
  });
});

describe("token guardado como hash", () => {
  it("con ADMIN_TOKEN_HASH se entra con el token, y el token no está en la configuración", async () => {
    const { hashToken } = await import("../server/lib/credenciales.js");
    const hash = hashToken(TOKEN);
    assert.match(hash, /^scrypt:32768:8:1:/);
    const { app, config } = crearPrueba({ ADMIN_TOKEN: "", ADMIN_TOKEN_HASH: hash });
    assert.ok(!JSON.stringify(config).includes(TOKEN));
    assert.equal((await request(app).post("/api/admin/sesion").send({ token: TOKEN })).status, 200);
    assert.equal((await request(app).post("/api/admin/sesion").send({ token: TOKEN + "x" })).status, 401);
  });

  it("rechaza hashes con formato inválido o parámetros débiles", () => {
    assert.throws(() => cargarConfig({ NODE_ENV: "test", ADMIN_TOKEN_HASH: "md5:abc" }), /ADMIN_TOKEN_HASH/);
    assert.throws(() => cargarConfig({ NODE_ENV: "test", ADMIN_TOKEN_HASH: "scrypt:1024:8:1:YWJjZGVmZ2hpamtsbW5vcA:YQ" }), /débiles/);
  });

  it("lee los secretos desde archivos (Docker Secrets)", async () => {
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const carpeta = mkdtempSync(join(tmpdir(), "wsa-secretos-"));
    writeFileSync(join(carpeta, "totp"), SECRETO_B32 + "\n");
    const config = cargarConfig({ NODE_ENV: "test", ADMIN_TOKEN: TOKEN, ADMIN_TOTP_SECRET_FILE: join(carpeta, "totp") });
    assert.deepEqual(config.totpSecreto, SECRETO_RFC);
    assert.throws(() => cargarConfig({ NODE_ENV: "test", IP_SALT_FILE: join(carpeta, "no-existe") }), /IP_SALT_FILE/);
  });
});

describe("configuración de seguridad del panel", () => {
  const base = { NODE_ENV: "test", ADMIN_TOKEN: TOKEN };

  it("rechaza claves de verificación inválidas o cortas", () => {
    assert.throws(() => cargarConfig({ ...base, ADMIN_TOTP_SECRET: "esto no es base32!" }), /ADMIN_TOTP_SECRET/);
    assert.throws(() => cargarConfig({ ...base, ADMIN_TOTP_SECRET: "GEZDGNBV" }), /muy corto/);
  });

  it("rechaza tokens predecibles aunque sean largos", () => {
    assert.throws(() => cargarConfig({ NODE_ENV: "test", ADMIN_TOKEN: "a".repeat(40) }), /predecible/);
  });
});
