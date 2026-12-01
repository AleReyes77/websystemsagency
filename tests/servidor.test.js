import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import request from "supertest";
import { PLAZOS, PRESUPUESTOS, SERVICIOS } from "../server/lib/catalogo.js";
import { cargarConfig } from "../server/config.js";
import { hashesScriptsEnLinea } from "../server/middleware/seguridad.js";
import { crearPrueba } from "./ayudantes.js";

describe("servidor", () => {
  it("informa su estado en /api/salud", async () => {
    const { app } = crearPrueba();
    const r = await request(app).get("/api/salud");
    assert.equal(r.status, 200);
    assert.equal(r.body.estado, "ok");
    assert.equal(r.body.baseDeDatos, "ok");
    assert.equal(r.headers["cache-control"], "no-store");
  });

  it("sirve el sitio con cabeceras de seguridad y una CSP que autoriza el import map", async () => {
    const { app } = crearPrueba();
    const r = await request(app).get("/");
    assert.equal(r.status, 200);
    assert.match(r.text, /We create the systems of the future/);
    const csp = r.headers["content-security-policy"];
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /script-src-attr 'none'/);
    const [hashImportMap] = hashesScriptsEnLinea(readFileSync("public/index.html", "utf8"));
    assert.ok(csp.includes(hashImportMap), "el import map de index.html está autorizado por hash");
    assert.equal(r.headers["x-content-type-options"], "nosniff");
    assert.ok(r.headers["permissions-policy"]);
    assert.equal(r.headers["x-powered-by"], undefined);
    assert.ok(r.headers["x-request-id"]);
  });

  it("no expone archivos fuera de public/", async () => {
    const { app } = crearPrueba();
    for (const ruta of ["/package.json", "/server/config.js", "/.env", "/../package.json", "/data/websystemsagency.db", "/%2e%2e/package.json"]) {
      const r = await request(app).get(ruta);
      assert.equal(r.status, 404, `${ruta} no debe estar disponible`);
    }
  });

  it("cachea las imágenes y revalida el HTML", async () => {
    const { app } = crearPrueba();
    const img = await request(app).get("/assets/img/intro/avion-ventana.webp");
    assert.equal(img.status, 200);
    assert.match(img.headers["cache-control"], /max-age=2592000/);
    const html = await request(app).get("/index.html");
    assert.equal(html.headers["cache-control"], "no-cache");
  });

  it("responde JSON a rutas de API inexistentes y una página 404 al resto", async () => {
    const { app } = crearPrueba();
    const api = await request(app).get("/api/no-existe");
    assert.equal(api.status, 404);
    assert.equal(api.body.error, "ruta_no_encontrada");
    const pagina = await request(app).get("/no-existe").set("Accept", "text/html");
    assert.equal(pagina.status, 404);
    assert.match(pagina.text, /no existe/);
  });

  it("permite CORS solo a los orígenes configurados", async () => {
    const { app } = crearPrueba({ CORS_ORIGINS: "https://websystemsagency.com" });
    const permitido = await request(app).options("/api/contacto").set("Origin", "https://websystemsagency.com");
    assert.equal(permitido.status, 204);
    assert.equal(permitido.headers["access-control-allow-origin"], "https://websystemsagency.com");
    const ajeno = await request(app).options("/api/contacto").set("Origin", "https://otro.example");
    assert.equal(ajeno.status, 403);
    assert.equal(ajeno.headers["access-control-allow-origin"], undefined);
  });

  it("valida la configuración al arrancar", () => {
    assert.throws(() => cargarConfig({ ADMIN_TOKEN: "corto" }), /ADMIN_TOKEN/);
    assert.throws(() => cargarConfig({ SMTP_HOST: "smtp.example.com" }), /CORREO_DESTINO/);
    assert.throws(() => cargarConfig({ PORT: "abc" }), /PORT/);
  });

  it("el formulario del sitio usa las mismas opciones que la API", () => {
    const html = readFileSync("public/index.html", "utf8");
    const opciones = (nombre) => {
      const select = html.match(new RegExp(`<select[^>]*name="${nombre}"[\\s\\S]*?</select>`))[0];
      return [...select.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
    };
    assert.deepEqual(opciones("servicio"), Object.keys(SERVICIOS));
    assert.deepEqual(opciones("presupuesto"), Object.keys(PRESUPUESTOS));
    assert.deepEqual(opciones("plazo"), Object.keys(PLAZOS));
  });
});
