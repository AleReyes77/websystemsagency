// Construye dist/: el sitio listo para publicar. El JavaScript y el CSS salen minificados (sin comentarios
// y con nombres internos acortados), el HTML sin comentarios y nunca se generan mapas de código fuente (.map).
// Uso: npm run build            (o: node scripts/construir.mjs --salida otra-carpeta)
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { transform } from "esbuild";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ORIGEN = join(raiz, "public");
// documento.html es solo para abrir el diseño con doble clic; no se publica
const EXCLUIR = new Set(["documento.html"]);

function* archivos(carpeta) {
  for (const nombre of readdirSync(carpeta)) {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) yield* archivos(ruta);
    else yield ruta;
  }
}

// Quita los comentarios y la sangría. El sitio no usa <pre> ni texto con espacios significativos.
export function minificarHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .split("\n")
    .map((linea) => linea.trim())
    .filter(Boolean)
    .join("\n");
}

export async function construir({ salida = join(raiz, "dist") } = {}) {
  rmSync(salida, { recursive: true, force: true });
  mkdirSync(salida, { recursive: true });
  cpSync(ORIGEN, salida, { recursive: true, filter: (ruta) => !EXCLUIR.has(relative(ORIGEN, ruta)) });

  const totales = { antes: 0, despues: 0, archivos: 0 };
  for (const ruta of archivos(salida)) {
    const ext = extname(ruta).toLowerCase();
    if (![".js", ".css", ".html"].includes(ext)) continue;
    const original = readFileSync(ruta, "utf8");
    let resultado;
    if (ext === ".html") {
      resultado = minificarHtml(original);
    } else {
      const { code } = await transform(original, {
        loader: ext.slice(1),
        minify: true,
        legalComments: "none",
        charset: "utf8",
        sourcemap: false,
      });
      resultado = code;
    }
    writeFileSync(ruta, resultado);
    totales.antes += Buffer.byteLength(original);
    totales.despues += Buffer.byteLength(resultado);
    totales.archivos++;
  }
  return { salida, ...totales };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf("--salida");
  const salida = i > 0 ? resolve(process.argv[i + 1]) : undefined;
  const r = await construir({ salida });
  const kb = (n) => `${Math.round(n / 1024)} KB`;
  console.log(`dist listo en ${relative(raiz, r.salida) || r.salida}: ${r.archivos} archivos de código, ${kb(r.antes)} -> ${kb(r.despues)}`);
}
