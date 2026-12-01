import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import request from "supertest";
import { hashesScriptsEnLinea } from "../server/middleware/seguridad.js";
import { construir } from "../scripts/construir.mjs";
import { crearPrueba } from "./ayudantes.js";

function* archivos(carpeta) {
  for (const nombre of readdirSync(carpeta)) {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) yield* archivos(ruta);
    else yield ruta;
  }
}

describe("archivos que nunca se sirven", () => {
  const prohibidas = [
    "/.env",
    "/.git/config",
    "/.gitignore",
    "/js/hero.js.map",
    "/css/styles.css.map",
    "/data/websystemsagency.db",
    "/websystemsagency.db",
    "/respaldo.sql",
    "/index.html.bak",
    "/servidor.log",
    "/sitio.zip",
    "/server/config.js",
    "/package.json",
    "/node_modules/express/package.json",
    "/../.env",
  ];

  for (const ruta of prohibidas) {
    it(`404 para ${ruta}`, async () => {
      const { app } = crearPrueba();
      const r = await request(app).get(ruta);
      assert.equal(r.status, 404);
      assert.ok(!r.text.includes("ADMIN_TOKEN"));
    });
  }

  it("el sitio público no incluye mapas de código fuente", () => {
    const mapas = [...archivos("public")].filter((f) => f.endsWith(".map"));
    assert.deepEqual(mapas, []);
  });
});

describe("CORS estricto", () => {
  it("un sitio ajeno no puede usar la API desde el navegador", async () => {
    const { app } = crearPrueba();
    const previa = await request(app)
      .options("/api/contacto")
      .set("Origin", "https://copia-del-sitio.example")
      .set("Access-Control-Request-Method", "POST");
    assert.equal(previa.status, 403);
    assert.equal(previa.headers["access-control-allow-origin"], undefined);

    const r = await request(app).get("/api/servicios").set("Origin", "https://copia-del-sitio.example");
    assert.equal(r.headers["access-control-allow-origin"], undefined);
  });

  it("solo los dominios configurados en CORS_ORIGINS pueden usarla", async () => {
    const { app } = crearPrueba({ CORS_ORIGINS: "https://websystemsagency.com" });
    const r = await request(app)
      .options("/api/contacto")
      .set("Origin", "https://websystemsagency.com")
      .set("Access-Control-Request-Method", "POST");
    assert.equal(r.status, 204);
    assert.equal(r.headers["access-control-allow-origin"], "https://websystemsagency.com");
  });

  it("no acepta envíos del formulario que no sean JSON (evitan la revisión CORS del navegador)", async () => {
    const { app } = crearPrueba();
    const r = await request(app).post("/api/contacto").type("form").send("nombre=Ana&mensaje=hola");
    assert.equal(r.status, 415);
  });
});

describe("límite global de peticiones", () => {
  it("frena a una IP que hace demasiadas peticiones, también a páginas e imágenes", async () => {
    const { app } = crearPrueba({ LIMITE_GLOBAL_POR_MINUTO: "5" });
    for (let i = 0; i < 5; i++) assert.equal((await request(app).get("/robots.txt")).status, 200);
    const r = await request(app).get("/");
    assert.equal(r.status, 429);
  });
});

describe("SEO", () => {
  it("robots.txt bloquea el panel y la API y apunta al sitemap con el dominio real", async () => {
    const { app } = crearPrueba({ SITIO_URL: "https://websystemsagency.com" });
    const r = await request(app).get("/robots.txt");
    assert.match(r.text, /Disallow: \/admin\//);
    assert.match(r.text, /Disallow: \/api\//);
    assert.match(r.text, /Sitemap: https:\/\/websystemsagency\.com\/sitemap\.xml/);
  });

  it("sitemap.xml lista la página principal", async () => {
    const { app } = crearPrueba({ SITIO_URL: "https://websystemsagency.com" });
    const r = await request(app).get("/sitemap.xml");
    assert.match(r.headers["content-type"], /xml/);
    assert.match(r.text, /<loc>https:\/\/websystemsagency\.com\/<\/loc>/);
  });

  it("no usa un dominio inventado en la cabecera Host", async () => {
    const { app } = crearPrueba();
    const r = await request(app).get("/robots.txt").set("Host", "malo.example/<script>");
    assert.ok(!r.text.includes("<script>"));
  });

  it("la página tiene título, descripción, datos estructurados y un solo h1", () => {
    const html = readFileSync("public/index.html", "utf8");
    assert.match(html, /<html lang="es">/);
    assert.match(html, /<meta name="description" content="[^"]{50,}">/);
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(ld["@type"], "ProfessionalService");
    assert.ok(ld.sameAs.length >= 5);
  });
});

describe("accesibilidad básica", () => {
  for (const pagina of ["public/index.html", "public/admin/index.html", "public/404.html"]) {
    it(`${pagina}: imágenes con alt y campos con etiqueta`, () => {
      const html = readFileSync(pagina, "utf8");
      const sinAlt = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((img) => !/\balt="/.test(img));
      assert.deepEqual(sinAlt, []);
      const campos = [...html.matchAll(/<(input|select|textarea)\b[^>]*>/g)]
        .map((m) => m[0])
        .filter((c) => !/type="hidden"/.test(c));
      const sinEtiqueta = campos.filter((c) => {
        const id = c.match(/\bid="([^"]+)"/)?.[1];
        return !id || !html.includes(`for="${id}"`);
      });
      assert.deepEqual(sinEtiqueta, []);
    });
  }
});

describe("sitio construido para publicar (npm run build)", () => {
  let salida;
  before(async () => {
    salida = mkdtempSync(join(tmpdir(), "wsa-dist-"));
    await construir({ salida });
  });
  after(() => rmSync(salida, { recursive: true, force: true }));

  it("no publica mapas de código fuente ni documento.html", () => {
    const todos = [...archivos(salida)];
    assert.ok(todos.length > 20);
    assert.deepEqual(todos.filter((f) => f.endsWith(".map")), []);
    assert.equal(existsSync(join(salida, "documento.html")), false);
  });

  it("el código sale minificado y sin comentarios", () => {
    const vigia = readFileSync(join(salida, "js/vigia.js"), "utf8");
    assert.ok(!vigia.includes("Vigía de errores"), "sin comentarios");
    assert.ok(vigia.length < readFileSync("public/js/vigia.js", "utf8").length * 0.7, "más liviano");

    const css = readFileSync(join(salida, "css/styles.css"), "utf8");
    assert.ok(!css.includes("/*"), "CSS sin comentarios");

    const html = readFileSync(join(salida, "index.html"), "utf8");
    assert.ok(!html.includes("<!--"), "HTML sin comentarios");
    assert.match(html, /We create the systems of the future/);
    assert.match(html, /<script type="importmap">/);
  });

  it("el servidor lo sirve con la CSP correcta", async () => {
    const { app } = crearPrueba({ CARPETA_PUBLICA: salida });
    const r = await request(app).get("/");
    assert.equal(r.status, 200);
    const [hash] = hashesScriptsEnLinea(readFileSync(join(salida, "index.html"), "utf8"));
    assert.ok(r.headers["content-security-policy"].includes(hash));
    const js = await request(app).get("/js/nucleo.js");
    assert.equal(js.status, 200);
  });
});
