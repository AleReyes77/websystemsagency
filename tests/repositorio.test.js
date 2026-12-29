// Revisiones del repositorio que evitan errores comunes antes de publicar:
// secretos subidos por error, imágenes pesadas, enlaces rotos y documento.html desactualizado.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize } from "node:path";
import { describe, it } from "node:test";
import { generarDocumento } from "../scripts/generar-documento.mjs";

function archivosDelRepositorio() {
  try {
    return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
      .split("\0")
      .filter(Boolean);
  } catch {
    return null; // sin git (por ejemplo dentro de Docker) se omite esta revisión
  }
}

function* archivos(carpeta) {
  for (const nombre of readdirSync(carpeta)) {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) yield* archivos(ruta);
    else yield ruta;
  }
}

const PATRONES_DE_SECRETOS = [
  ["llave privada", /-----BEGIN (RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/],
  ["token de GitHub", /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{50,}/],
  ["llave de AWS", /\bAKIA[0-9A-Z]{16}\b/],
  ["llave de Google", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["llave de Stripe", /\b(sk|rk)_live_[0-9A-Za-z]{20,}/],
  ["token de Slack", /\bxox[baprs]-[0-9A-Za-z-]{10,}/],
  ["llave de API de IA", /\bsk-(proj-|ant-)?[A-Za-z0-9_-]{32,}/],
  ["contraseña en una URL", /\b[a-z]+:\/\/[^\s:@/]+:[^\s:@/]{6,}@/i],
  ["valor real en una variable secreta", /^[ \t]*(ADMIN_TOKEN|ADMIN_TOKEN_HASH|ADMIN_TOTP_SECRET|IP_SALT|SMTP_PASS|RESPALDO_CLAVE|DATOS_CLAVE)[ \t]*=[ \t]*(?![$<])\S{8,}/m],
  ["hash del token del panel", /\bscrypt:\d+:\d+:\d+:[A-Za-z0-9_-]{16,}:[A-Za-z0-9_-]{40,}/],
];

describe("repositorio", () => {
  const lista = archivosDelRepositorio();

  it("no contiene archivos de secretos, bases de datos ni respaldos", { skip: !lista }, () => {
    const peligrosos = lista.filter((f) => /(^|\/)\.env(\.|$)(?!example)|\.(db|sqlite|pem|key|p12|pfx|bak|sql|log)$|(^|\/)data\//i.test(f));
    assert.deepEqual(peligrosos, []);
  });

  it("no contiene contraseñas, tokens ni llaves de API", { skip: !lista }, () => {
    const hallazgos = [];
    for (const archivo of lista) {
      if (!existsSync(archivo) || /\.(webp|png|jpe?g|gif|ico|woff2?|ttf|lock)$|package-lock\.json$/i.test(archivo)) continue;
      const texto = readFileSync(archivo, "utf8");
      for (const [nombre, patron] of PATRONES_DE_SECRETOS) {
        if (patron.test(texto)) hallazgos.push(`${archivo}: ${nombre}`);
      }
    }
    assert.deepEqual(hallazgos, []);
  });
});

describe("imágenes", () => {
  it("todas están en .webp (o .svg) y pesan menos de 150 KB", () => {
    const problemas = [];
    for (const f of archivos("public/assets/img")) {
      const ext = extname(f).toLowerCase();
      const kb = statSync(f).size / 1024;
      if (![".webp", ".svg"].includes(ext)) problemas.push(`${f}: formato ${ext}`);
      if (kb > 150) problemas.push(`${f}: ${Math.round(kb)} KB`);
    }
    assert.deepEqual(problemas, []);
  });
});

describe("enlaces internos", () => {
  // Rutas locales en src="…" y href="…" (las que tienen data-fallback pueden faltar si existe la alternativa)
  function rutasLocales(html, base) {
    const rutas = [];
    for (const m of html.matchAll(/<[^>]+\s(?:src|href)="([^"#?]+)"[^>]*>/g)) {
      const url = m[1];
      if (/^(https?:|mailto:|tel:|data:|\/\/)/.test(url) || url.startsWith("/")) continue;
      const alternativa = m[0].match(/data-fallback="([^"]+)"/)?.[1];
      rutas.push({ ruta: normalize(join(base, url)), alternativa: alternativa && normalize(join(base, alternativa)) });
    }
    return rutas;
  }

  for (const pagina of ["public/index.html", "public/404.html", "public/admin/index.html"]) {
    it(`no hay enlaces rotos en ${pagina}`, () => {
      const rotos = rutasLocales(readFileSync(pagina, "utf8"), dirname(pagina))
        .filter(({ ruta, alternativa }) => !existsSync(ruta) && !(alternativa && existsSync(alternativa)))
        .map(({ ruta }) => ruta);
      assert.deepEqual(rotos, []);
    });
  }

  it("existen todas las imágenes de contenido.js y de la hoja de estilos", () => {
    const ventana = {};
    new Function("window", readFileSync("public/js/contenido.js", "utf8"))(ventana);
    const C = ventana.WSA_CONTENT;
    const rutas = [
      ...C.proyectos.flatMap((p) => [p.pagina, p.escritorio]),
      ...C.dondeSea.sitios.map((s) => s.img),
    ].map((r) => join("public", r));
    const faltan = rutas.filter((r) => !existsSync(r));

    // En la hoja de estilos, una línea con varias url() (imagen + alternativa) necesita al menos una
    for (const linea of readFileSync("public/css/styles.css", "utf8").split("\n")) {
      const urls = [...linea.matchAll(/url\("?(\.\.\/[^")]+)"?\)/g)].map((m) => normalize(join("public/css", m[1])));
      if (urls.length && !urls.some((u) => existsSync(u))) faltan.push(...urls);
    }
    assert.deepEqual(faltan, []);
  });

  it("cada proyecto tiene enlace o está marcado como privado", () => {
    const ventana = {};
    new Function("window", readFileSync("public/js/contenido.js", "utf8"))(ventana);
    const sinEnlace = ventana.WSA_CONTENT.proyectos.filter((p) => !p.url && !p.privado).map((p) => p.nombre);
    assert.deepEqual(sinEnlace, []);
  });

  it("cada imagen de la galería infinita corresponde a un proyecto", () => {
    const ventana = {};
    new Function("window", readFileSync("public/js/contenido.js", "utf8"))(ventana);
    // Misma regla que js/galeria.js: proyectos/<nombre>-escritorio.webp → galeria/<nombre>.webp
    const esperadas = new Set(ventana.WSA_CONTENT.proyectos.map((p) => p.escritorio.replace("/proyectos/", "/galeria/").replace("-escritorio.webp", ".webp")));
    const sobrantes = readdirSync("public/assets/img/galeria")
      .map((f) => `assets/img/galeria/${f}`)
      .filter((f) => !esperadas.has(f));
    assert.deepEqual(sobrantes, []);
  });

  it("documento.html está al día con el sitio (npm run documento)", () => {
    assert.equal(readFileSync("public/documento.html", "utf8"), generarDocumento());
  });
});
